"""Independent M3 review: actual histories, recovery scope, neutral availability, closure."""
import json,copy,pathlib,random
import runtime as rt
R=pathlib.Path(__file__).parent
B=json.loads((R/'scenario_v09.json').read_text());P=json.loads((R/'marina_v10.json').read_text())
D=copy.deepcopy(B);D['nodes']=[n for n in D['nodes'] if not n['id'].startswith(('M1-','M2-','M3-'))]+P['nodes'];D['state_defaults_by_meeting'].update(P['defaults']);D['conditional_effects']=[e for e in D['conditional_effects'] if not e['node'].startswith('M')]+P['conditional_effects'];D['ending_contract']['clients']['marina']=P['ending_rule'];rt.bind(D)
N=rt.N;checks=0
def check(test,why):
 global checks
 assert test,why
 checks+=1
def run(picks=None,skills=(),rng=None):
 h={};e={};notes={}
 for m in ['M1','M2','M3']:
  h[m],e[m],notes[m]=rt.walk(m,(picks or {}).get(m),h,skills if m!='M1' else (),rng)
 return h,e,notes
def event(es,node):return next(x for x in es if x['node']==node)
def next_event(es,node):return es[next(i for i,x in enumerate(es) if x['node']==node)+1]
method_cases=[]
for r in [r for r in P['method_recoveries'] if r['meeting']=='M3']:
 b=next(b for b in P['training_benefits'] if b['meeting']=='M3' and b['course']==r['course'])
 for plan in ['work','home','none']:
  menus=[]
  for application in r['good_choices']+[r['bad_choice']]:
   for review in [r['repair_choice'],r['continue_choice']]:
    picks={'M2':{'M2-06':plan},'M3':{b['method_node']:b['method_choice'],r['application_node']:application,r['review_node']:review,'M3-01':'relieve','M3-01R':'keep','M3-05P':'keep'}}
    h,es,notes=run(picks,['skill_'+r['course']]);ee=es['M3'];v=event(ee,r['review_node']);post=next_event(ee,r['review_node']);bad=application==r['bad_choice'];fixed=bad and review==r['repair_choice'];menus.append(v['choices'])
    check(v['state']['pressure_pending'] and post['state']['pressure_pending'],'method repair erased unrelated pressure')
    check(v['state']['strain'] and post['state']['strain'],'strain erased')
    check(post['state']['course_misstep']==bad,'history lost or invented')
    check(post['state']['course_unresolved']==(bad and not fixed),'wrong unresolved state')
    check(post['state']['course_repaired']==fixed,'repair without mistake or missing repair')
    check(post['state']['method_mismatch']==(bad and not fixed),'legacy flag not synchronized')
    check(post['state'][b['unique_flag']]==(not bad),'repair awarded exclusive disclosure')
    check(h['M3']['pressure_pending'],'later path auto repaired pressure')
    check(len(event(ee,'M3-06')['lines'])==3,'closing length')
    check('Пока мне нужно подумать.' in ' '.join(event(ee,'M3-06')['lines']),'false consent under pressure')
    method_cases.append([r['course'],plan,application,review])
  check(all(m==menus[0] for m in menus),'menu signals method correctness')
pressure_cases=[]
for plan in ['work','home','none']:
 for initial in ['continue','agreement','relieve']:
  for early in ['withdraw','keep']:
   for late in ['open','keep']:
    picks={'M2':{'M2-06':plan},'M3':{'M3-01':initial,'M3-01R':early,'M3-05P':late}}
    h,es,notes=run(picks);ee=es['M3'];pre=event(ee,'M3-01R');lateev=event(ee,'M3-05P');check(pre['choices']==['withdraw','keep'],'early menu conditional');check(lateev['choices']==['open','keep'],'late menu conditional')
    expected=initial=='relieve' and early=='keep' and late=='keep'
    check(h['M3']['pressure_pending']==expected,'free repair state')
    check(h['M3']['pressure_repaired']==(initial=='relieve' and not expected),'fake/missing pressure repair')
    check(len(event(ee,'M3-06')['lines'])==3,'closing length in free route')
    pressure_cases.append([plan,initial,early,late])
# Same ethics history through the course-specific feedback scene, both choices.
for plan in ['work','home','none']:
 for feedback in ['pause','phrase']:
  for late in ['open','keep']:
   h,es,notes=run({'M2':{'M2-06':plan},'M3':{'M3-01':'relieve','M3-01R':'keep','M3-02':'observe','M3-T-observe':'apply','M3-04':'feedback','M3-R-feedback':feedback,'M3-05P':late}},['skill_observation'])
   ee=es['M3'];check(event(ee,'M3-R-feedback')['state']['pressure_pending'],'pressure already cleared before feedback');check(next_event(ee,'M3-R-feedback')['state']['pressure_pending'],'feedback silently cleared pressure');check(h['M3']['pressure_pending']==(late=='keep'),'late explicit repair not decisive');check(h['M3']['strain'],'history erased')
# Paid scenes are access by successful use, never an error-only signal.
h,es,_=run({'M2':{'M2-04':'scale','M2-T-scale':'apply','M2-06':'return'},'M3':{'M3-01':'prepared_return'}},['skill_scaling'])
check('M3-R-return' in [e['node'] for e in es['M3']],'return benefit lost');check(not event(es['M3'],'M3-R-return')['state']['course_misstep'],'return mistaken-only');check('M3-01R' in [e['node'] for e in es['M3']],'return skips neutral ethics check')
for plan in ['work','home','none']:
 h,es,_=run({'M2':{'M2-06':plan},'M3':{'M3-02':'episodes','M3-T-episodes':'apply','M3-04':'point'}},['skill_episodes'])
 check('M3-R-commitment' in [e['node'] for e in es['M3']],'commitment benefit lost');check(not event(es['M3'],'M3-R-commitment')['state']['course_misstep'],'commitment mistaken-only')
check(P['ending_rule']==B['ending_contract']['clients']['marina'],'ending rule changed')
rng=random.Random(3310);success=0;maxclosing=0;covered=set()
for i in range(900):
 h,es,notes=run(rng=rng,skills=() if i<450 else ['skill_'+c for c in ['episodes','ambivalence','observation','scaling','values','exceptions']]);ee=es['M3'];covered.update(e['node'] for e in ee)
 close=event(ee,'M3-06');maxclosing=max(maxclosing,len(close['lines']));check(len(close['lines'])==3,'conditional closing overlap/gap')
 reply=' '.join(close['lines']);accepted='Да, хочу продолжить.' in reply
 check(accepted==(h['M3']['goal'] and not h['M3']['pressure_pending'] and not h['M3']['old_doubt_pending']),'closing consent inconsistency')
 if i<450:success+=rt.score(h)['marina']
check(success>0,'baseline success lost')
out={'checks':checks,'method_histories':len(method_cases),'free_pressure_histories':len(pressure_cases),'feedback_pressure_histories':12,'sampled_histories':900,'baseline_successes':success,'max_closing_screens':maxclosing,'nodes_seen':sorted(covered),'limitations':'Targeted and sampled actual histories; not exhaustive combinations or clinical validation.'}
(R/'review_M3_v10_tests.json').write_text(json.dumps(out,ensure_ascii=False,indent=2));print(json.dumps(out,ensure_ascii=False,indent=2))
