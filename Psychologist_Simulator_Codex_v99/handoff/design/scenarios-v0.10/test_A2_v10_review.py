"""Independent A2 recovery review on real A1 histories and all method continuations."""
import json,pathlib,random,copy
import runtime as rt
P=pathlib.Path(__file__).parent
B=json.loads((P/'scenario_v09.json').read_text());A=json.loads((P/'anton_v10.json').read_text())
D=copy.deepcopy(B);D['nodes']=[n for n in D['nodes'] if not n['id'].startswith(('A1-','A2-','A3-'))]+A['nodes']
D['state_defaults_by_meeting'].update(A['defaults']);D['conditional_effects']=[e for e in D['conditional_effects'] if not e['node'].startswith(('A1-','A2-','A3-'))]+A['conditional_effects'];rt.bind(D)
ben={x['course']:x for x in A['training_benefits'] if x['meeting']=='A2'}
recover=[x for x in A['method_recoveries'] if x['meeting']=='A2'];assert len(recover)==3
histories={
 'ordinary':({},{}),
 'unresolved_ethics':({'A1-05':'support','A1-05R':'double','A1-11':'promise','A1-12':'leave'}, {'A2-01E':'retain','A2-01G':'keep'})}
cases=[]
for name,(p1,p2) in histories.items():
 h={'A1':rt.walk('A1',p1)[0]}
 for r in recover:
  b=ben[r['course']];menus=[]
  for application in r['good_choices']+[r['bad_choice']]:
   bad=application==r['bad_choice']
   for bonus in (['prepare','leave'] if not bad else [None]):
    for closing in ['clarify','continue']:
     picks={**p2,b['method_node']:b['method_choice'],r['application_node']:application,r['review_node']:closing}
     if bonus:picks[b['bonus_node']]=bonus
     end,events,notes=rt.walk('A2',picks,h,['skill_'+r['course']]);by={e['node']:e for e in events};q=by[r['review_node']]
     assert q['choices']==['clarify','continue'];menus.append(q['choices']);assert q['state']['course_unresolved']==bad
     post=by['A2-'+('Q' if closing=='clarify' else 'K')+'-'+r['course']]
     assert post['state']['course_misstep']==bad
     assert post['state']['course_unresolved']==(bad and closing=='continue')
     assert post['state']['course_repaired']==(bad and closing=='clarify')
     assert post['state']['method_misapplied']==(bad and closing=='continue')
     allowed={'course_unresolved','course_repaired','method_misapplied','method_review_choice'}
     assert all(v==post['state'][k] for k,v in q['state'].items() if k not in allowed),'unrelated state changed by review'
     if name=='unresolved_ethics':assert q['state']['unresolved'] and post['state']['unresolved']
     assert end[b['unique_flag']]==(not bad)
     assert (b['bonus_node'] in by)==(not bad)
     opt=b['late_options'][0];assert (opt['choice'] in by[opt['node']]['choices'])==(bonus=='prepare')
     assert len(q['dialogue'])==2 and post['notes'],'missing conditional disclosure'
     if closing=='clarify':assert any(q['dialogue'][-1] in note for note in post['notes'])
     if bad and closing=='clarify':assert end['course_misstep'] and not end['course_unresolved']
     cases.append({'history':name,'method':r['course'],'application':application,'bonus':bonus,'review':closing})
  assert all(x==menus[0] for x in menus)
  end,_,_=rt.walk('A2',p2,h,['skill_'+r['course']]);assert not end[b['unique_flag']], 'ownership creates benefit'
# Random actual histories for combinations, without pretending exhaustive coverage.
coverage=set();choicecoverage=set()
for seed in range(1000):
 rng=random.Random(71000+seed);h={'A1':rt.walk('A1',rng=rng)[0]}
 skills=[c['flag'] for c in D['training_catalog'] if rng.random()<.5]
 end,events,notes=rt.walk('A2',history=h,skills=skills,rng=rng)
 for e in events:
  coverage.add(e['node'])
  if 'choice'in e:choicecoverage.add((e['node'],e['choice']))
  assert len(e['choices'])!=1
  if e['node'].startswith('A2-R-'):assert e['choices']==['clarify','continue']
expected={n['id'] for n in A['nodes'] if n['id'].startswith('A2-')}
assert coverage==expected,expected-coverage
expectedchoices={(n['id'],c['id']) for n in A['nodes'] if n['id'].startswith('A2-') for c in n['choices']}
assert expectedchoices==choicecoverage,expectedchoices-choicecoverage
for n in A['nodes']:
 if n['id'].startswith('A2-'):
  for c in n['choices']:assert c['notebook'] or c.get('notebook_omission_reason')
h={}
for m in ['A1','A2','A3']:h[m]=rt.walk(m,history=h)[0]
assert rt.score(h)['anton']
out={'targeted_paths':len(cases),'paths':cases,'random_actual_history_routes':1000,'covered_A2_nodes':len(coverage),'covered_A2_choices':len(choicecoverage),'ownership_no_bonus':True,'baseline_success':True,'scope':'A2 only; actual A1 histories and all three methods. Not exhaustive state enumeration.'}
(P/'review_A2_v10_tests.json').write_text(json.dumps(out,ensure_ascii=False,indent=2));print(json.dumps({k:v for k,v in out.items() if k!='paths'},ensure_ascii=False))
