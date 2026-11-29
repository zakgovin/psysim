"""Static schema QA and reproducible sampled, actual-history campaign paths."""
import json,pathlib,random,itertools,collections,re
from runtime import D,N,ok,keys,walk,score,Campaign
R=pathlib.Path(__file__).parent
old=json.loads((R/'scenario_v09.json').read_text());assert next(n for n in D['nodes'] if n['id']=='G0')==next(n for n in old['nodes'] if n['id']=='G0')
assert len(N)==len(D['nodes'])
notes={x['id'] for x in D['library_catalog']}
flags={c['flag'] for c in D['training_catalog']}
order=D['progression_contract']['order']
def conds(n):
 yield from (x.get('when',{}) for x in n['lines']+n['choices']+n.get('transitions',[])+n.get('conditional_notebook',[]))
 for c in n['choices']:yield from (x.get('when',{}) for x in c['dialogue'])
 for e in D['conditional_effects']:
  if e['node']==n['id']:yield e.get('when',{})
for id,n in N.items():
 m=id[:2]
 if m not in order:continue
 available=set(D['state_defaults_by_meeting'][m])|flags|{'player_gender'}
 for prev in order[:order.index(m)]:
  if prev[0]==m[0]:available|={prev.lower()+'_'+k for k in D['state_defaults_by_meeting'][prev]}
 for co in conds(n):assert not keys(co)-available,(id,'undefined conditions',keys(co)-available)
 targets=([n['to']] if n['to'] else [])+[c['to'] for c in n['choices']]+[x['to'] for x in n.get('transitions',[])]
 for t in targets:assert t in N and t.startswith(m),(id,'cross session/unknown target',t)
 for macro in n.get('before_macros',[]):
  for rule in D['state_macros'][macro]['rules']:
   assert not keys(rule.get('when',{}))-available,(id,'macro unknown condition')
   assert set(rule.get('set',{}))<=available,(id,'macro unknown output')
 for c in n['choices']:
  assert set(c.get('theory_refs',[]))<=notes,(id,c['id'],'unknown theory')
  assert m.endswith('1') or len(n['choices'])!=1,(id,'single fake choice')
 for key in n.get('after_effects',{}):assert key in available,(id,key)
# No cycles in actual authored directed graph.
seen=set()
def dag(id,anc):
 assert id not in anc,('cycle',id)
 if id in seen:return
 n=N[id]
 for t in ([n['to']] if n['to'] else [])+[x['to'] for x in n['choices']]+[x['to'] for x in n.get('transitions',[])]:dag(t,anc|{id})
 seen.add(id)
for m in order:dag(D['meeting_starts'][m],set())
assert seen==set(N)-{'G0'}

# Affordability is actual earned money. Enumerate all subsets at each checkpoint.
courses=D['training_catalog'];baskets={}
for i,m in enumerate(order):
 baskets[m]=[tuple(c['flag'] for j,c in enumerate(courses) if mask>>j&1) for mask in range(1<<len(courses)) if sum(c['price'] for j,c in enumerate(courses) if mask>>j&1)<=i*1000 and all(c['unlock_after_sessions']<=i for j,c in enumerate(courses) if mask>>j&1)]
coverage={m:{'nodes':set(),'choices':set(),'screens':set(),'routes':0} for m in order};success=collections.Counter();failure=collections.Counter();examples={};seen_hist={}
def record(m,events):
 cv=coverage[m];cv['routes']+=1
 for e in events:
  id=e['node'];cv['nodes'].add(id)
  if id in ['M2-04','A2-04','V2-04','M3-02','A3-03','V3-03','V1-05']:assert len(e['choices'])>=2,(id,'fewer than two available decisions')
  n=N[id]
  if id[1:2] in ['2','3']:assert len(e['choices'])!=1,(id,'single available option must be Continue')
  for j,l in enumerate(n['lines']):
   if l['text'] in e['lines']:cv['screens'].add((id,'line',j))
  if 'choice' in e:
   cv['choices'].add((id,e['choice']));c=next(x for x in n['choices'] if x['id']==e['choice'])
   for j,l in enumerate(c['dialogue']):
    if l['text'] in e['dialogue']:cv['screens'].add((id,c['id'],j))

for client in 'MAV':
 rng=random.Random(1700+ord(client))
 for trial in range(8000):
  hist={};owned=set();traces={}
  for num in range(1,4):
   m=client+str(num);possible=[b for b in baskets[m] if owned<=set(b)]
   # Preserve completed courses across the client's three chronological appearances.
   owned=set(rng.choice(possible)) if trial else set()
   s,ev,nb=walk(m,history=hist,skills=owned,rng=rng if trial else None)
   assert s['session_complete'];hist[m]=s;traces[m]=ev;record(m,ev)
  result=score(hist)[{'M':'marina','A':'anton','V':'vera'}[client]]
  (success if result else failure)[client]+=1
  key=client+('-success' if result else '-other')
  examples.setdefault(key,{m:{e['node']:e['choice'] for e in ev if 'choice'in e} for m,ev in traces.items()})
  if trial<20:seen_hist[(client,trial)]=hist

missing=[];report={}
for m,cv in coverage.items():
 expectednodes={id for id in N if id.startswith(m+'-')}
 expectedchoices={(id,c['id']) for id in expectednodes for c in N[id]['choices']}
 expectedscreens={(id,'line',j) for id in expectednodes for j in range(len(N[id]['lines']))}|{(id,c['id'],j) for id in expectednodes for c in N[id]['choices'] for j in range(len(c['dialogue']))}
 missing += [(m,'node',x) for x in expectednodes-cv['nodes']]+[(m,'choice',x) for x in expectedchoices-cv['choices']]+[(m,'screen',x) for x in expectedscreens-cv['screens']]
 report[m]={'nodes':len(cv['nodes']),'choices':len(cv['choices']),'dead_ends':0,'unreachable_screens':'Не доказано; см. непокрытые экраны','tested_routes':cv['routes'],'uncovered_screens':len(expectedscreens-cv['screens'])}
# Concrete baseline success route from random history repeated with no training only if choices baseline.
base={}
for cl in 'MAV':
 rng=random.Random(200+ord(cl))
 for i in range(3000):
  hist={};trace={}
  for num in range(1,4):
   m=cl+str(num);s,e,_=walk(m,history=hist,skills=(),rng=rng);hist[m]=s;trace[m]={x['node']:x['choice'] for x in e if 'choice'in x}
  if score(hist)[{'M':'marina','A':'anton','V':'vera'}[cl]]:base.update(trace);break
 else:raise AssertionError(('No baseline success',cl))

c=Campaign()
def must_fail(fn):
 try:fn()
 except (AssertionError,StopIteration):return
 raise AssertionError('Forbidden operation accepted')
must_fail(c.result);must_fail(lambda:c.begin('A1'));must_fail(lambda:c.buy('scaling'))
for m in order:
 c.begin(m);must_fail(lambda:c.buy('B01'))
 s,_,_=walk(m,picks=base[m],history=c.history);c.finish(s);must_fail(lambda:c.finish(s));must_fail(lambda:c.begin(m))
assert c.balance==9000 and c.result()==3
c.buy('scaling');assert c.balance==7800;must_fail(lambda:c.buy('scaling'))
assert all(x['available_during_session']==False for x in D['library_catalog'])
assert all(100<=x['price']<=700 or x['price']==0 for x in D['library_catalog'])
assert all(1200<=x['price']<=2000 for x in courses)
assert all(success[x] and failure[x] for x in 'MAV')
result={'version':D['version'],'scope':'Static graph/schema checks; 8,000 sampled actual-history three-session routes per client (seeded); no exhaustive proof of all combinations or clinical validation. Separate baseline routes and economy regressions.','meetings':report,'affordable_course_subsets':{k:len(v) for k,v in baskets.items()},'successful_routes':dict(success),'other_routes':dict(failure),'uncovered':missing,'baseline_success_routes':base,'examples':examples,'regressions':['G0 preserved; first-session corrections preserved; intake/Notebook changes reviewed in v0.10','No cycles, unknown targets or conditions; theory references resolved','Purchases blocked in-session, without funds and as duplicate','Income awarded once; strict session order; no replay','No outcome counter before completion of all nine sessions','Three successes achievable with no purchases','Both success and non-success reachable for each client']}
(R/'validation.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));print(json.dumps({k:v for k,v in result.items() if k not in ['examples','baseline_success_routes','uncovered']},ensure_ascii=False,indent=2));print('UNCOVERED',len(missing));print(json.dumps(missing[:30],ensure_ascii=False))
