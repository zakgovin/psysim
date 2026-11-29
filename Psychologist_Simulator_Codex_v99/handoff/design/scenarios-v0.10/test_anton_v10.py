import json,pathlib,random,copy
import runtime as R
p=pathlib.Path(__file__).parent;s=json.loads((p/'scenario_v09.json').read_text());b=json.loads((p/'anton_v10.json').read_text())
s['nodes']=[n for n in s['nodes'] if not n['id'].startswith(('A1-','A2-','A3-'))]+b['nodes'];s['state_defaults_by_meeting'].update(b['defaults']);s['conditional_effects']=[x for x in s['conditional_effects'] if not x['node'].startswith(('A1-','A2-','A3-'))]+b['conditional_effects'];R.bind(s)
results=[]
for z in b['training_benefits']:
 m=z['meeting'];hist={}
 for old in ['A1','A2']:
  if old>=m:break
  hist[old]=R.walk(old,history=hist)[0]
 for app in z['good_choices']+z['bad_choices']:
  for review in ['clarify','continue']:
   picks={z['method_node']:z['method_choice'],z['application_node']:app,z['bonus_node']:'prepare',z['review_node']:review}
   st,events,notes=R.walk(m,picks,history=hist,skills=['skill_'+z['course']]);by={e['node']:e for e in events};rr=by[z['review_node']]
   assert rr['choices']==['clarify','continue'];bad=app in z['bad_choices'];assert rr['state']['course_unresolved']==bad
   post=by[m+('-Q-' if review=='clarify' else '-K-')+z['course']]['state']
   assert post['course_unresolved']==(bad and review=='continue');assert post['course_repaired']==(bad and review=='clarify');assert post['course_misstep']==bad
   if bad:
    assert not st[z['unique_flag']];assert z['bonus_node'] not in by
    assert post['strain']==rr['state']['strain'];assert st['course_misstep']
   else:
    assert st[z['unique_flag']];assert z['bonus_node'] in by
    opt=z['late_options'][0];assert opt['choice'] in by[opt['node']]['choices']
   results.append(z['id']+'/'+app+'/'+review)
 st,ev,notes=R.walk(m,history=hist,skills=['skill_'+z['course']]);assert not st[z['unique_flag']]
 for good in z['good_choices']:
  st,events,notes=R.walk(m,{z['method_node']:z['method_choice'],z['application_node']:good,z['bonus_node']:'leave'},history=hist,skills=['skill_'+z['course']]);opt=z['late_options'][0];assert opt['choice'] not in next(e['choices'] for e in events if e['node']==opt['node'])
# Intake pace measured through previous decision dialogue, not raw node arrays.
for focus in ['time','conditions']:
 st,events,notes=R.walk('A1',{'A1-00I':focus});by={e['node']:e for e in events};assert len(by['A1-00I']['lines'])==5
 assert len(by['A1-00I']['dialogue'])+len(by['A1-01']['lines'])==6
 assert len(by['A1-01']['choices'])==3
success=0
for seed in range(1500):
 rng=random.Random(seed);hist={};skills=[c['flag'] for c in s['training_catalog'] if rng.choice([True,False])]
 for m in ['A1','A2','A3']:
  hist[m],ev,notes=R.walk(m,history=hist,skills=skills,rng=rng)
  declared=R.initial(m,hist,skills)
  for e in ev:
   for k in e['state']:assert k in declared, (m,k)
 success+=R.score(hist)['anton']
for n in b['nodes']:
 for c in n['choices']:assert c['notebook'] or c.get('notebook_omission_reason'),(n['id'],c['id'])
hist={}
for m in ['A1','A2','A3']:hist[m],ev,notes=R.walk(m,history=hist)
assert R.score(hist)['anton'],'default base route succeeds'
assert all(c in next(e['choices'] for e in ev if e['node']=='A3-04T') for c in ['ground','action','cue'])
report={'application_review_paths':results,'random_campaigns':1500,'random_successes':success,'ownership_no_bonus':6,'leave_no_late_option':12,'intake_segments':[5,6],'all_choices_notebook_audited':True,'base_success':True}
(p/'anton_v10_tests.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));print(json.dumps(report,ensure_ascii=False))
