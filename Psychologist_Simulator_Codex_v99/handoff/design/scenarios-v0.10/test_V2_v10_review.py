"""Independent V2 recovery, chronology, Notebook and pacing checks."""
import json,random,copy,pathlib
import runtime as rt
R=pathlib.Path(__file__).parent
base=json.loads((R/'scenario_v09.json').read_text());p=json.loads((R/'vera_v10.json').read_text())
d=copy.deepcopy(base)
d['nodes']=[n for n in d['nodes'] if not n['id'].startswith('V')]+p['nodes']
d['conditional_effects']=[e for e in d['conditional_effects'] if not e['node'].startswith('V')]+p['conditional_effects']
d['state_defaults_by_meeting'].update(p['defaults']);d['ending_contract']['clients']['vera']=p['ending_rule'];rt.bind(d)
results=[];menus={};seen=set();sampled=1200;max_tail=0
for prior in ['plain','strained']:
    picks1={} if prior=='plain' else {'V1-07':'discipline'}
    h1,_,_=rt.walk('V1',picks1)
    for r in [x for x in p['method_recoveries'] if x['meeting']=='V2']:
        b=next(x for x in p['training_benefits'] if x['meeting']=='V2' and x['course']==r['course'])
        for application in r['good_choices']+[r['bad_choice']]:
            for action in [r['repair_choice'],r['continue_choice']]:
                picks={b['method_node']:b['method_choice'],r['application_node']:application,r['review_node']:action,'V2-07':'working_fit'}
                s,ev,notes=rt.walk('V2',picks,{'V1':h1},['skill_'+r['course']])
                rev=next(x for x in ev if x['node']==r['review_node']);fix=next(x for x in ev if x['node']==r['review_node']+'-D')
                before=rev['state'];after=fix['state'];bad=application==r['bad_choice'];repaired=bad and action==r['repair_choice']
                assert before['course_unresolved']==bad and before['course_misstep']==bad
                assert after['course_misstep']==bad
                assert after['course_unresolved']==(bad and not repaired)
                assert after['course_repaired']==repaired
                assert after['method_repaired']==repaired
                assert bool(after['method_problem'])==(bad and not repaired)
                for k in ['strain','expectation_open','unfounded_blame','blame_retained','m1_understanding']:
                    if k in before:assert before[k]==after[k],(r,k)
                assert after[b['unique_flag']]==(not bad)
                assert (b['bonus_node'] in [x['node'] for x in ev])==(not bad)
                assert s['course_unresolved']==after['course_unresolved'],'working_fit clears prior method error'
                assert s['course_misstep']==bad and s['next_agreed']
                assert len(rev['dialogue'])==2
                if repaired:assert 'снимаю предложение' in rev['dialogue'][0]
                menus.setdefault(r['course'],rev['choices']);assert menus[r['course']]==rev['choices']==['check','continue']
                assert not any('Вернуться к смыслу' in c['label'] for c in rt.N[r['review_node']]['choices'])
                results.append({'prior':prior,'course':r['course'],'application':application,'review':action,'repaired':repaired,'unresolved':s['course_unresolved']})
# A retained accusation and repaired method must remain distinguishable in closing text.
for r in [x for x in p['method_recoveries'] if x['meeting']=='V2']:
    b=next(x for x in p['training_benefits'] if x['meeting']=='V2' and x['course']==r['course'])
    one,_,_=rt.walk('V1')
    picks={'V2-03':'interpret','V2-07':'retain',b['method_node']:b['method_choice'],r['application_node']:r['bad_choice'],r['review_node']:r['repair_choice']}
    st,ev,nb=rt.walk('V2',picks,{'V1':one},['skill_'+r['course']])
    assert st['blame_retained'] and st['course_repaired']
    ending=next(x for x in ev if x['node']=='V2-08')
    assert any('руководительнице' in x for x in ending['lines'])
    assert not any('сняли тот вывод' in x for x in ending['lines']), 'ambiguous withdrawal after retained accusation'
for i in range(sampled):
    rng=random.Random(10200+i);h={}
    first=rng.choice([None]+[c['flag'] for c in d['training_catalog']])
    skills=[] if first is None else [first]
    s1,_,_=rt.walk('V1',skills=skills,rng=rng);h['V1']=s1
    # V2 earned budget5000 before purchases; retained first course and additions.
    owned=set(skills)
    for c in rng.sample(d['training_catalog'],len(d['training_catalog'])):
        cost=sum(x['price'] for x in d['training_catalog'] if x['flag'] in owned)
        if c['flag'] not in owned and cost+c['price']<=5000 and rng.random()<.5:owned.add(c['flag'])
    s,ev,notes=rt.walk('V2',history=h,skills=owned,rng=rng)
    assert s['session_complete'] and s['next_agreed']
    for e in ev:
        if 'choice'in e:seen.add((e['node'],e['choice']))
        assert len(e['choices'])!=1
    ix=next(i for i,x in enumerate(ev) if x['node']=='V2-07')
    tail=len(ev[ix]['dialogue'])+sum(len(x['lines'])+len(x.get('dialogue',[])) for x in ev[ix+1:] if x['node']!='V2-END')
    max_tail=max(max_tail,tail);assert tail<=6,(tail,[x['node'] for x in ev[ix:]])
    ending=next(x for x in ev if x['node']=='V2-09')
    assert len(ending['lines'])==2
    assert ending['lines'][0].endswith('Хотите продолжить работу после этой встречи?')
    assert ending['lines'][1].startswith('Да,')
    if s['plan']=='none':assert 'пока не обещаю' in ending['lines'][1]
for n in p['nodes']:
    if not n['id'].startswith('V2-'):continue
    for c in n['choices']:
        assert c['notebook'] or c.get('notebook_omission_reason'),(n['id'],c['id'])
        assert (n['id'],c['id']) in seen,('uncovered choice',n['id'],c['id'])
for l in rt.N['V2-08']['lines']:
    assert {'when':l['when'],'text':'Вера: «'+l['text']+'»'} in rt.N['V2-08']['conditional_notebook']
assert 'next_agreed' not in rt.N['V2-09']['effects']
assert rt.N['V2-09']['after_effects']['next_agreed']
out={'targeted_cases':len(results),'random_actual_histories':sampled,'covered_V2_choices':len(seen),'max_closing_stretch_excluding_interface_END_including_previous_reply':max_tail,'methods':menus,'cases':results,'limitations':'Targeted and sampled actual V1→V2 histories, not exhaustive state enumeration or clinical content validation.'}
(R/'review_V2_v10_tests.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
print(json.dumps({k:v for k,v in out.items() if k!='cases'},ensure_ascii=False,indent=2))
