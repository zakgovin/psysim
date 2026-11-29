"""Independent A3 recovery and baseline alternative review on actual histories."""
import pathlib,json,random,copy
import runtime as rt
R=pathlib.Path(__file__).parent
D=json.loads((R/'scenario_v09.json').read_text());B=json.loads((R/'anton_v10.json').read_text())
D['nodes']=[n for n in D['nodes'] if not n['id'].startswith(('A1-','A2-','A3-'))]+B['nodes']
D['state_defaults_by_meeting'].update(B['defaults'])
D['conditional_effects']=[e for e in D['conditional_effects'] if not e['node'].startswith(('A1-','A2-','A3-'))]+B['conditional_effects']
rt.bind(D);N=rt.N
history={}
for m in ['A1','A2']:history[m]=rt.walk(m,history=history)[0]
# Locate a real history preserving authority and guarantee issues.
problem=None
for seed in range(500):
    rng=random.Random(4900+seed);h={}
    for m in ['A1','A2']:h[m]=rt.walk(m,history=h,rng=rng)[0]
    initial=rt.initial('A3',h);s,*_=rt.entry('A3-00',initial)
    if s['ethics_open'] and s['guarantee_open']:problem=h;break
assert problem is not None
target=[]
benefits=[b for b in B['training_benefits'] if b['meeting']=='A3']
for histname,hist in [('baseline',history),('unresolved_ethics',problem)]:
    for b in benefits:
        menu=None
        for app in b['good_choices']+b['bad_choices']:
            for review in ['clarify','continue']:
                p={b['method_node']:b['method_choice'],b['application_node']:app,b['bonus_node']:'prepare',b['review_node']:review}
                if histname=='unresolved_ethics':p.update({'A3-01':'leave','A3-02':'retain','A3-02B':'insist','A3-04R':'retain'})
                state,ev,notes=rt.walk('A3',p,history=hist,skills=['skill_'+b['course']]);by={e['node']:e for e in ev}
                before=by[b['review_node']]['state'];post=by['A3-04']['state'];bad=app in b['bad_choices']
                choices=by[b['review_node']]['choices'];menu=menu or choices;assert choices==menu==['clarify','continue']
                assert before['course_unresolved']==bad
                assert post['course_unresolved']==(bad and review=='continue')
                assert post['course_repaired']==(bad and review=='clarify')
                assert post['course_misstep']==bad
                assert post['strain']==before['strain']
                for flag in ['pressure_open','guarantee_open','ethics_open']:
                    assert post[flag]==before[flag],(histname,b['course'],flag)
                if histname=='unresolved_ethics':assert all(post[f] for f in ['pressure_open','guarantee_open','ethics_open'])
                assert (b['bonus_node'] in by)==(not bad)
                assert state[b['unique_flag']]==(not bad)
                if bad:assert not any(o['choice'] in by[o['node']]['choices'] for o in b['late_options'])
                for macroflag in ['pressure_open','guarantee_open','ethics_open','support_ready']:
                    fresh=post.copy()
                    for rule in D['state_macros']['anton_status']['rules']:
                        if rt.ok(rule.get('when',{}),fresh):fresh.update(rule.get('set',{}))
                    assert fresh[macroflag]==post[macroflag]
                target.append({'history':histname,'course':b['course'],'application':app,'review':review,'misstep':post['course_misstep'],'unresolved':post['course_unresolved'],'repaired':post['course_repaired']})
free=[]
for choice in ['ground','action','cue']:
    st,ev,notes=rt.walk('A3',{'A3-04T':choice},history=history)
    by={e['node']:e for e in ev}
    assert all(c in by['A3-04T']['choices'] for c in ['ground','action','cue'])
    assert st['departure_cue']==(choice=='cue')
    if choice=='cue':
        assert any('часы' in l for l in by['A3-06']['lines'])
        assert any('сигнал' in n for n in notes)
    # New base alternative does not grant any exclusive course preparation.
    assert not any(st.get(b['unique_flag']) for b in benefits)
    free.append(choice)
nodes=set();chosen=set();success=0
for seed in range(900):
    rng=random.Random(33000+seed);h={}
    for m in ['A1','A2','A3']:
        owned=[] if m=='A1' else [c['flag'] for c in D['training_catalog'] if rng.random()<.5]
        st,ev,_=rt.walk(m,history=h,skills=owned,rng=rng);h[m]=st
    nodes.update(e['node'] for e in ev);chosen.update((e['node'],e['choice']) for e in ev if 'choice'in e)
    success+=rt.score(h)['anton']
assert rt.score({**history,'A3':rt.walk('A3',history=history)[0]})['anton']
for n in B['nodes']:
    if n['id'].startswith('A3'):
        for c in n['choices']:assert c['notebook'] or c.get('notebook_omission_reason')
report={'targeted_cases':len(target),'cases':target,'actual_random_histories':900,'sample_successes':success,'covered_A3_nodes':len(nodes),'covered_A3_choices':len(chosen),'free_alternatives':free,'neutral_review_menus':True,'repair_preserves_other_ethics_and_history':True,'macro_recalculation_at_A3_04':True}
(R/'review_A3_v10_tests.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps({k:v for k,v in report.items() if k!='cases'},ensure_ascii=False))
