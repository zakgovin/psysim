import copy,json,random
from pathlib import Path
import runtime as rt
R=Path(__file__).parent;B=json.loads((R/'scenario_v09.json').read_text());P=json.loads((R/'marina_v10.json').read_text());D=copy.deepcopy(B)
D['nodes']=[n for n in D['nodes'] if not n['id'].startswith(('M1-','M2-','M3-'))]+P['nodes']
D['state_defaults_by_meeting'].update(P['defaults']);D['conditional_effects']=[e for e in D['conditional_effects'] if not e['node'].startswith('M')]+P['conditional_effects'];D['ending_contract']['clients']['marina']=P['ending_rule'];rt.bind(D)
skills=[c['flag'] for c in D['training_catalog']]
def campaign(picks=None,owned=(),rng=None):
 h={};ev={};nb={}
 for m in ['M1','M2','M3']:h[m],ev[m],nb[m]=rt.walk(m,(picks or {}).get(m),h,owned,rng)
 return h,ev,nb
report={};targets=[]
for b in P['training_benefits']:
 m=b['meeting'];mm=b['method_node'];mc=b['method_choice'];app=b['application_node'];rn=b['review_node']
 for ac in b['good_choices']+b['bad_choices']:
  for rev in ['check','continue']:
   h,ev,nb=campaign({m:{mm:mc,app:ac,rn:rev}},skills)
   es=ev[m];assert rn in [x['node'] for x in es]
   state=h[m];bad=ac in b['bad_choices']
   assert state['course_misstep']==bad
   assert state['course_unresolved']==(bad and rev=='continue')
   assert state['course_repaired']==(bad and rev=='check')
   assert state['method_mismatch']==(bad and rev=='continue')
   assert state[b['unique_flag']]==(not bad)
   if m=='M2':
    entry=next(e for e in ev['M3'] if e['node']=='M3-00A')
    if bad and rev=='continue':assert any('осталось без ответа' in l for l in entry['lines'])
    if bad and rev=='check':assert any('смогли уточнить' in l for l in entry['lines'])
   targets.append({'method':b['id'],'application':ac,'review':rev,'unresolved':state['course_unresolved'],'repaired':state['course_repaired'],'unique':state[b['unique_flag']]})
report['method_paths']=targets
# Skill-specific feedback cannot pay to clear earlier pressure, including either choice.
ps=[]
for p in ['work','home','none']:
 for f in ['pause','phrase']:
  for late in ['keep','open']:
   picks={'M2':{'M2-06':p},'M3':{'M3-01':'relieve','M3-01R':'keep','M3-02':'observe','M3-T-observe':'apply','M3-R-observation':'check','M3-04':'feedback','M3-R-feedback':f,'M3-05P':late}}
   h,ev,nb=campaign(picks,skills);s=h['M3'];feedback=next(e for e in ev['M3'] if e['node']=='M3-R-feedback');after=next(e for e in ev['M3'] if e['node']=='M3-X4')
   assert feedback['state']['pressure_pending'] and after['state']['pressure_pending']
   assert s['pressure_pending']==(late=='keep') and s['pressure_repaired']==(late=='open') and s['strain']
   ps.append([p,f,late,s['pressure_pending']])
 # Exactly the same explicit repair without any courses.
 h,ev,nb=campaign({'M2':{'M2-06':p},'M3':{'M3-01':'relieve','M3-01R':'keep','M3-05P':'open'}})
 assert not h['M3']['pressure_pending'] and h['M3']['pressure_repaired'] and h['M3']['strain']
report['pressure_paths']=ps
# Common early-review exists after every new base approach and trained rehearsal.
for c in ['continue','agreement','relieve']:
 h,ev,nb=campaign({'M3':{'M3-01':c,'M3-01R':'withdraw'}});assert 'M3-01R' in [e['node'] for e in ev['M3']]
h,ev,nb=campaign({'M2':{'M2-04':'scale','M2-T-scale':'apply','M2-06':'return'},'M3':{'M3-01':'prepared_return'}},skills)
assert {'M3-R-return','M3-01R'}<={e['node'] for e in ev['M3']}
# No course needed for success; sample actual 3-meeting histories and count shown endings.
rng=random.Random(1012);success=0;maxending=0;seen=set()
for i in range(1600):
 h,ev,nb=campaign(owned=skills if i%2 else (),rng=rng)
 if not i%2:success+=rt.score(h)['marina']
 for m,ee in ev.items():
  for e in ee:
   seen.add(e['node']);assert len(e['choices'])!=1 or e['node']=='M1-00',(e['node'],'singlechoice')
  if m=='M3':maxending=max(maxending,len(next(e for e in ee if e['node']=='M3-06')['lines']))
assert success>0 and maxending==3
report['sampled_histories']=1600;report['baseline_successes']=success;report['max_M3_06_screens']=maxending
# All new metadata/no unjustified empty notebook, correct minimal menus.
assert all(c['notebook'] or c.get('notebook_omission_reason') for n in P['nodes'] for c in n['choices'])
for h in [campaign()[0]]:
 e=next(e for e in campaign()[1]['M3'] if e['node']=='M3-01');assert {'continue','agreement','relieve'}<=set(e['choices'])
report['new_nodes_seen']=sorted(x for x in seen if x not in {n['id'] for n in B['nodes']})
(R/'marina_v10_tests.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));print(json.dumps({k:v for k,v in report.items() if k not in ['method_paths','pressure_paths']},ensure_ascii=False,indent=2))
