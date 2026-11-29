"""Independent A1 checks against assembled author bundle, without scenario mutation."""
import json, copy, random
from pathlib import Path
import runtime as rt
R=Path(__file__).parent
def run():
    d=json.loads((R/'scenario_v09.json').read_text())
    b=json.loads((R/'anton_v10.json').read_text())
    d['nodes']=[n for n in d['nodes'] if not n['id'].startswith('A1-')]+[n for n in b['nodes'] if n['id'].startswith('A1-')]
    d['state_defaults_by_meeting']['A1']=b['defaults']['A1']
    d['conditional_effects']=[e for e in d['conditional_effects'] if not e['node'].startswith('A1-')]+[e for e in b['conditional_effects'] if e['node'].startswith('A1-')]
    rt.bind(d)
    ns={n['id']:n for n in d['nodes'] if n['id'].startswith('A1-')}
    empty=[(n['id'],c['id']) for n in ns.values() for c in n['choices'] if not c.get('notebook') and not c.get('notebook_omission_reason')]
    assert not empty,empty
    covered=set(); nodes=set(); menus={}; intake=[]
    rng=random.Random(1010)
    for i in range(1200):
        s,ev,notes=rt.walk('A1',rng=rng)
        assert s['session_complete'] and s['next_session_agreed']
        ids=[e['node'] for e in ev];assert len(ids)==len(set(ids))
        for e in ev:
            nodes.add(e['node'])
            if 'choice' in e:covered.add((e['node'],e['choice']))
            menus.setdefault(e['node'],set()).add(tuple(e['choices']))
        # The opener is a pacing fix; count visible screens after Start, up to first real choice.
        count=0
        for e in ev[1:]:
            count+=len(e['lines'])
            if len(e['choices'])>=2:break
            count+=len(e.get('dialogue',[]))
        intake.append(count)
        # Scheduling is a spoken common agreement, not merely END notebook state.
        assert 'A1-13' in ids
        closing=next(e for e in ev if e['node']=='A1-13')
        assert any('Да, давайте' in t for t in closing['lines'])
        if any(e.get('choice')=='push' and e['node']=='A1-10' and e['state']['task']=='none' for e in ev):
            push=next(e for e in ev if e['node']=='A1-10')
            assert any('Сегодня писать всё-таки не буду' in t for t in push['dialogue'])
        for e in ev:
            if e['node']=='A1-05R' and e.get('choice')=='correct':
                after=ev[ev.index(e)+1]['state'];assert after['strain'] and after['overreach_repaired']
            if e['node']=='A1-12R' and e.get('choice')=='retain':assert s['authority_weapon']
            if e['node']=='A1-12R' and e.get('choice')=='withdraw':assert not s['authority_weapon'] and s['late_repair'] and s['strain']
    expected={(n['id'],c['id']) for n in ns.values() for c in n['choices']}
    assert covered==expected,sorted(expected-covered)
    assert nodes==set(ns),set(ns)-nodes
    assert max(intake)<=6,('opener pacing',max(intake))
    out={'sampled_A1_histories':1200,'nodes':len(nodes),'choices':len(covered),'unexplained_empty_notebook':empty,'first_decision_screens':{'min':min(intake),'max':max(intake)},'historical_regressions':['next meeting spoken on every path','none+push does not invent sending','correction retains strain','withdraw and retain distinct']}
    (R/'review_A1_v10_tests.json').write_text(json.dumps(out,ensure_ascii=False,indent=2));return out
if __name__=='__main__': print(json.dumps(run(),ensure_ascii=False,indent=2))
