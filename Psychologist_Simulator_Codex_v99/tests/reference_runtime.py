"""Reference interpreter for author QA; not the production game or a clinical model."""
import json,pathlib
ROOT=pathlib.Path(__file__).parent
D=json.loads((ROOT/'scenario_data.json').read_text())
N={n['id']:n for n in D['nodes']}
def ok(c,s):
 return all(any(ok(x,s) for x in v) if k=='$any' else not ok(v,s) if k=='$not' else s.get(k)==v for k,v in c.items())
def keys(c):
 r=set()
 for k,v in c.items():
  if k=='$any':
   for x in v:r|=keys(x)
  elif k=='$not':r|=keys(v)
  else:r.add(k)
 return r
def apply_phase(n,s,phase,notes):
 for e in D['conditional_effects']:
  if e['node']==n['id'] and e.get('phase','before_lines')==phase and ok(e.get('when',{}),s):
   if e.get('compute'):s['clean_close']=s['boundary']!='deferred' and not s['authority_weapon'] and not s['overreach_repaired']
   s.update(e.get('set',{}))
   if e.get('notebook'):notes.append(e['notebook'])
def entry(id,state):
 s=state.copy();n=N[id];notes=n['notebook'][:];s.update(n['effects'])
 for macro in n.get('before_macros',[]):
  for rule in D['state_macros'][macro]['rules']:
   if ok(rule.get('when',{}),s):
    s.update(rule.get('set',{}))
    if rule.get('notebook'):notes.append(rule['notebook'])
 apply_phase(n,s,'before_lines',notes)
 lines=[l for l in n['lines'] if ok(l.get('when',{}),s)]
 # Conditional notebook reads the same state as the spoken screens, before after_effects.
 notes += [x['text'] for x in n.get('conditional_notebook',[]) if ok(x.get('when',{}),s)]
 s.update(n.get('after_effects',{}));notes+=n.get('after_notebook',[]);apply_phase(n,s,'after_lines',notes)
 choices=[c for c in n['choices'] if ok(c.get('when',{}),s)]
 tos=([n['to']] if n['to'] else [])+[x['to'] for x in n.get('transitions',[]) if ok(x.get('when',{}),s)]
 return s,lines,notes,choices,tos

def initial(meeting,history=None,skills=()):
 s=D['state_defaults_by_meeting'][meeting].copy()
 for old,ss in (history or {}).items():
  if old[0]==meeting[0]:
   for k in D['state_defaults_by_meeting'][old]:s[old.lower()+'_'+k]=ss[k]
 for c in D['training_catalog']:s[c['flag']]=c['flag'] in skills
 return s

def walk(meeting,picks=None,history=None,skills=(),rng=None):
 s=initial(meeting,history,skills);id=D['meeting_starts'][meeting];events=[];notes=[]
 for _ in range(300):
  s,lines,nn,cs,ts=entry(id,s);notes+=nn
  event=dict(node=id,lines=[l['text'] for l in lines],state=s.copy(),choices=[c['id'] for c in cs],notes=nn)
  events.append(event)
  if id==meeting+'-END':return s,events,notes
  assert bool(cs)!=bool(ts),(id,'choice/continue conflict or dead end',s)
  assert len(ts)<=1,(id,'multiple transitions')
  if cs:
   wanted=(picks or {}).get(id)
   c=next((c for c in cs if c['id']==wanted),None) if wanted else (rng.choice(cs) if rng else cs[0])
   assert c,(id,'unavailable choice',wanted)
   event['choice']=c['id'];event['dialogue']=[l['text'] for l in c['dialogue'] if ok(l.get('when',{}),s)]
   choice_notes=c['notebook']+[x['text'] for x in c.get('conditional_notebook',[]) if ok(x['when'],s)]
   notes+=choice_notes;event['choice_notes']=choice_notes
   s.update(c['effects']);id=c['to']
  else:id=ts[0]
 raise AssertionError(('cycle/too long',meeting))

def score(history):
 return {client:ok(rule['when'],{m.lower()+'_'+k:v for m,ss in history.items() for k,v in ss.items() if k in D['state_defaults_by_meeting'][m]}) for client,rule in D['ending_contract']['clients'].items()}

class Campaign:
 def __init__(self):self.history={};self.balance=0;self.skills=set();self.notes=set();self.active=None;self.completed=[]
 def begin(self,meeting):
  assert self.active is None and len(self.completed)<9 and meeting==D['progression_contract']['order'][len(self.completed)]
  self.active=meeting
 def buy(self,item):
  assert self.active is None,'Purchases forbidden during session'
  catalog=D['training_catalog']+D['library_catalog'];x=next(x for x in catalog if x['id']==item)
  assert len(self.completed)>=x['unlock_after_sessions'] and self.balance>=x['price']
  key=x.get('flag',x['id']);owned=self.skills if 'flag' in x else self.notes
  assert key not in owned,'Duplicate purchase'
  self.balance-=x['price'];owned.add(key)
 def finish(self,state):
  assert self.active and state['session_complete']
  self.history[self.active]=state;self.completed.append(self.active);self.balance+=1000;self.active=None
 def result(self):
  assert len(self.completed)==9 and self.active is None,'No intermediate outcome counter'
  return sum(score(self.history).values())

def bind(data):
 global D,N
 D=data;N={n["id"]:n for n in D["nodes"]}
