"""Scenario interpreter, control-flow coverage and regressions for review v0.4."""
import json,pathlib,collections,re
R=pathlib.Path(__file__).parent
D=json.loads((R/'scenario_data.json').read_text());N={n['id']:n for n in D['nodes']}
def ok(c,s):
 return all((any(ok(a,s) for a in v) if k=='$any' else not ok(v,s) if k=='$not' else s.get(k)==v) for k,v in c.items())
def phase(n,s,p,notes):
 for e in D['conditional_effects']:
  if e['node']==n['id'] and e.get('phase','before_lines')==p and ok(e.get('when',{}),s):
   if e.get('compute'):s['clean_close']=s['boundary']!='deferred' and not s['authority_weapon'] and not s['overreach_repaired']
   s.update(e.get('set',{}))
   if e.get('notebook'):notes.append(e['notebook'])
def entry(id,s):
 s=s.copy();n=N[id];notes=list(n['notebook']);s.update(n['effects']);phase(n,s,'before_lines',notes)
 lines=[l for l in n['lines'] if ok(l.get('when',{}),s)]
 s.update(n.get('after_effects',{}));notes+=n.get('after_notebook',[]);phase(n,s,'after_lines',notes)
 choices=[c for c in n['choices'] if ok(c.get('when',{}),s)]
 tos=([n['to']] if n['to'] else [])+[t['to'] for t in n.get('transitions',[]) if ok(t['when'],s)]
 return s,lines,notes,choices,tos
def keys(c):
 out=set()
 for k,v in c.items():
  if k=='$any':
   for a in v:out|=keys(a)
  elif k=='$not':out|=keys(v)
  else:out.add(k)
 return out
def targets(n):return ([n['to']] if n['to'] else [])+[c['to'] for c in n['choices']]+[t['to'] for t in n.get('transitions',[])]
# Project out states that cannot affect future conditions; exhaust all remaining reachable valuations.
# This proves branch/line availability and no dead ends, not all narrative quality.
needs={}
def needed(id,visiting=None):
 if id in needs:return needs[id]
 visiting=set() if visiting is None else visiting
 assert id not in visiting,('cycle',id)
 n=N[id];out=set()
 for l in n['lines']+[l for c in n['choices'] for l in c['dialogue']]+n['choices']+n.get('transitions',[]):out|=keys(l.get('when',{}))
 for e in D['conditional_effects']:
  if e['node']==id:
   out|=keys(e.get('when',{}))
   if e.get('compute'):out|={'boundary','authority_weapon','overreach_repaired'}
 if id in ['A1-END','V1-END']:out.add('next_session_agreed')
 for t in targets(n):
  assert t in N,(id,t)
  out|=needed(t,visiting|{id})
 needs[id]=out;return out
for id in N:needed(id)
def coverage(meeting):
 start=D['meeting_starts'][meeting];seen=set();got=set();lc=set();cc=set();edges=set()
 initials=[D['state_defaults_by_meeting'][meeting].copy()]
 if meeting=='V1':initials += [{**initials[0],c['flag']:True} for c in D['training_catalog']]
 stack=[(start,s) for s in initials]
 while stack:
  id,s=stack.pop();key=(id,tuple(sorted((k,s.get(k)) for k in needs[id])))
  if key in seen:continue
  seen.add(key);got.add(id);ss,lines,notes,opts,tos=entry(id,s);n=N[id]
  for i,l in enumerate(n['lines']):
   if l in lines:lc.add((id,i))
  if id==meeting+'-END':
   if meeting in ['A1','V1']:assert ss['next_session_agreed']
   continue
  assert bool(opts)!=bool(tos),(id,'exclusive choice/continue',s)
  assert len(tos)<=1
  for t in tos:edges.add((id,'next',t));stack.append((t,ss))
  for c in opts:
   cc.add((id,c['id']));edges.add((id,c['id'],c['to']))
   for i,l in enumerate(c['dialogue']):
    if ok(l.get('when',{}),ss):lc.add((id,c['id'],i))
   stack.append((c['to'],{**ss,**c['effects']}))
 expected={id for id in N if id.startswith(meeting)}
 assert got==expected,(meeting,expected-got)
 for id in expected:
  n=N[id]
  for i in range(len(n['lines'])):assert (id,i) in lc,('unseen line',id,i)
  for c in n['choices']:
   assert (id,c['id']) in cc,('unseen choice',id,c['id'])
   for i in range(len(c['dialogue'])):assert (id,c['id'],i) in lc,('unseen dialogue',id,c['id'],i)
 return {'nodes':len(got),'choices':len(cc),'reachable_projected_states':len(seen),'reachable_edges':len(edges),'unreachable_screens':0,'dead_ends':0}
def walk(m,picks,initial=None):
 s={**D['state_defaults_by_meeting'][m],**(initial or {})};id=D['meeting_starts'][m];events={};log=[]
 while True:
  s,lines,notes,cs,ts=entry(id,s);log+=notes
  events[id]={'lines':[l['text'] for l in lines],'state':s.copy(),'notes':list(notes),'choices':[c['id'] for c in cs]}
  if id==m+'-END':break
  if cs:
   desired=picks.get(id,cs[0]['id']);c=next((c for c in cs if c['id']==desired),None)
   assert c,(id,desired)
   dialog=[l['text'] for l in c['dialogue'] if ok(l.get('when',{}),s)]
   events[id]['dialogue']=dialog;s.update(c['effects']);log+=c['notebook'];id=c['to']
  else:assert len(ts)==1;id=ts[0]
 return s,events,log
passed=[]
def check(name,fn):fn();passed.append(name)
def marina_none():
 s,e,notes=walk('M1',{'M1-08':'schedule','M1-10':'none'})
 assert s['task']=='none' and not any('отменили' in x for x in notes)
 assert not any('Тогда я бы пока не брала' in x for x in e['M1-13R']['lines'])
 assert not N['M1-11N']['choices']
check('M1 schedule + none: no fictional cancellation; M1-11N is Continue',marina_none)
def marina_task():
 for task in ['observe','terms','log']:
  s,e,notes=walk('M1',{'M1-08':'schedule','M1-10':task})
  assert s['task']=='none' and sum('отменили' in x for x in notes)==1
  assert any('Тогда я бы пока не брала' in x for x in e['M1-13R']['lines'])
check('M1 schedule + actual tasks: correct cancellation after dialogue',marina_task)
def marina_repair():
 s,e,_=walk('M1',{'M1-06':'judgment','M1-06J':'repair'})
 assert s['strain'] and s['repair'] and any('Хорошо, что уточнили' in x for x in e['M1-07']['lines'])
check('M1 repair preserves strain and changes immediate reaction',marina_repair)
def a1_closes():
 for start in ['defer','boundary','expect']:
  for support in ['basis','support']:
   for early in ['correct','double']:
    for close in ['leave','clarify']:
     for late in ['withdraw','retain']:
      p={'A1-01':start,'A1-05':support,'A1-05R':early,'A1-12':close,'A1-12R':late}
      s,e,notes=walk('A1',p)
      assert 'A1-13' in e and s['next_session_agreed']
      expected=support=='support' and early=='double' and (close=='leave' or late=='retain')
      assert s['authority_weapon']==expected
      if support=='support' and early=='correct':
       texts=[t for v in e.values() for k in ['lines','dialogue'] for t in v.get(k,[])]
       assert sum('сначала вы сказали одно' in t for t in texts)==1
       assert not any('Мне не следовало подтверждать' in t for t in texts)
check('A1 closing matrix: explicit agreement and independent correction',a1_closes)
def evidence():
 for entry in ['recent','change','heard']:
  for chosen in ['hope','meaning','emotion','respect']:
   p={'A1-02':entry,'A1-04':chosen}
   if chosen!='respect':p['A1-07']='reassurance'
   s,e,_=walk('A1',p)
   assert ('reassurance' in e['A1-07']['choices'])==(chosen!='respect')
   assert ('photo' in e['A1-07']['choices'])==(entry=='recent')
   assert any('Зря я так написал' in x for x in e['A1-08']['lines'])==(chosen in ['meaning','emotion'])
 for detail in ['meaning','evidence','sequence']:
  s,e,_=walk('A1',{'A1-02':'recent','A1-03A':detail,'A1-04':'respect','A1-07':'photo','A1-08':'explore'})
  assert s['focus']=='place' and any('фотографии с Павлом' in x for x in e['A1-11']['lines'])
  assert any('не указывай' in x for x in e['A1-11']['lines'])
  assert any('Вы же сами сказали' in x for x in e['A1-08']['lines'])
check('A1 evidence gates, photo branches, authority fear and demand reactions',evidence)
def push():
 for c,task in [('draft','draft'),('ask','invite'),('none','none'),('demand','demand')]:
  s,e,notes=walk('A1',{'A1-09':c,'A1-10':'push'})
  assert s['task']==task and s['response_plan']=='repeat'
  assert len(e['A1-10']['dialogue'])==2 and not any('ещё раз' in t for t in e['A1-10']['dialogue'])
  if task=='none':assert 'Сегодня писать всё-таки не буду' in e['A1-10']['dialogue'][1]
check('A1 push: four task-specific replies, no imposed send',push)
def gender():
 cases={'M1-06J':['назвал','назвала'],'M1-10':['предложил','предложила'],'A1-01E':['понял','поняла'],'A1-05R':['согласился','согласилась'],'A1-12R':['дал','дала']}
 for id,forms in cases.items():
  text=' '.join(l['text'] for l in N[id]['lines']+[l for c in N[id]['choices'] for l in c['dialogue']])
  for idx,word in enumerate(forms):
   rendered=re.sub(r'\{\{([^|{}]+)\|([^{}]+)\}\}',lambda m:m.group(idx+1),text)
   assert re.search(r'\b'+word+r'\b',rendered) and '{{' not in rendered
 assert {c['effects']['player_gender'] for c in N['G0']['choices']}=={'male','female'}
check('Gender forms and mandatory setup choices',gender)
print('Historical regression checks passed:',len(passed))
