import json,copy,random
from pathlib import Path
import runtime as rt
R=Path(__file__).parent
b=json.loads((R/'scenario_v09.json').read_text());p=json.loads((R/'vera_v10.json').read_text())
b['nodes']=[n for n in b['nodes'] if not n['id'].startswith(('V1-','V2-','V3-'))]+p['nodes'];b['conditional_effects']=[e for e in b['conditional_effects'] if not e['node'].startswith(('V1-','V2-','V3-'))]+p['conditional_effects'];b['state_defaults_by_meeting'].update(p['defaults']);b['ending_contract']['clients']['vera']=p['ending_rule'];rt.bind(b)
result={'targeted':[],'baseline_routes':1200,'all_skills_routes':1200}
for n in p['nodes']:
 for c in n['choices']:
  assert c['notebook'] or c.get('notebook_omission_reason'),(n['id'],c['id'],'unexplained notebook')
  assert c['to'] in rt.N
for z in p['training_benefits']:
 r=next(r for r in p['method_recoveries'] if r['application_node']==z['application_node'])
 for apply in z['good_choices']+z['bad_choices']:
  for review in ['check','continue']:
   h={}
   for m in ['V1','V2','V3']:
    picks={z['method_node']:z['method_choice'],z['application_node']:apply,r['review_node']:review}
    if apply in z['good_choices']:picks.update({v['node']:v['choice'] for v in z['late_options']})
    # Generic closing discussion must never silently clear a misapplication.
    picks[{'V2':'V2-07','V3':'V3-06'}.get(m,'nonexistent')]='working_fit'
    s,e,nb=rt.walk(m,picks,h,['skill_'+z['course']]);h[m]=s
    if m==z['meeting']:
     bad=apply in z['bad_choices'];repaired=bad and review=='check'
     assert r['review_node'] in [x['node'] for x in e]
     assert s['course_misstep']==bad and s['course_unresolved']==(bad and not repaired) and s['course_repaired']==repaired,(z,apply,review,s)
     assert s['method_repaired']==repaired
     assert bool(s['method_problem'])==(bad and not repaired)
     if bad:assert s['strain']
     assert s[z['unique_flag']]==(not bad)
     rev=next(x for x in e if x['node']==r['review_node']);assert rev['choices']==['check','continue']
     assert len(rev['dialogue'])==2
     if bad and review=='check':assert 'снимаю' in rev['dialogue'][0]
     result['targeted'].append(dict(method=z['id'],application=apply,review=review,repaired=repaired,unresolved=s['course_unresolved']))
 successes={False:0,True:0}
for kind in ['none','all']:
 sc=[c['flag'] for c in b['training_catalog']] if kind=='all' else []
 for i in range(1200):
  h={};rng=random.Random(i+900)
  for m in ['V1','V2','V3']:
   s,e,nb=rt.walk(m,history=h,skills=sc,rng=rng);h[m]=s
   assert s['session_complete']
   for event in e:
    assert len(event['choices'])!=1 or event['node']=='V1-00',(event['node'],'single decision')
   if m=='V2':
    tail=[x for x in e if x['node'] in ['V2-08','V2-09']]
    assert sum(len(x['lines']) for x in tail)<=4
   if m=='V3':
    menu=next(x['choices'] for x in e if x['node']=='V3-04A');assert {'day','status','authority'}<=set(menu)
  if kind=='none':successes[rt.score(h)['vera']]+=1
assert successes[True]>0
result['baseline_successes']=successes[True];result['V2_tail_max_screens']=4
(R/'vera_v10_tests.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
print('PASS',len(result['targeted']),'application/review pairs;',successes,'baseline endings; 2400 campaigns')
