"""Reproducible path metrics; durations are estimates, not observed play time."""
import json,pathlib,random,re,statistics,collections
import runtime as rt
R=pathlib.Path(__file__).parent
current=rt.D

def metric(events):
 lines=[t for e in events for t in e['lines']+e.get('dialogue',[])]
 # Render one player-gender variant before counting words.
 lines=[re.sub(r'\{\{([^|{}]+)\|[^{}]+\}\}',r'\1',t) for t in lines]
 words=sum(len(re.findall(r"[\w]+(?:[-’][\w]+)*",t)) for t in lines)
 decisions=sum(len(e['choices'])>1 for e in events)
 return {'screens':len(lines),'words':words,'decisions':decisions,'minutes_low':words/200+decisions*15/60,'minutes_high':words/140+decisions*30/60}

def run(data,policy,trials=600):
 rt.bind(data);order=data['progression_contract']['order'];cs=sorted(data['training_catalog'],key=lambda c:c['price']);out={m:[] for m in order};scores=collections.Counter();baseline={}
 for trial in range(trials):
  rng=random.Random(8120+trial);history={};owned=set();balance=0
  for m in order:
   if policy=='cheap':
    for c in cs:
     if c['flag'] not in owned and len(history)>=c['unlock_after_sessions'] and c['price']<=balance:owned.add(c['flag']);balance-=c['price']
   elif policy=='all_diagnostic':owned={c['flag'] for c in cs}
   s,e,_=rt.walk(m,history=history,skills=owned,rng=rng);history[m]=s;balance+=1000;out[m].append(metric(e))
  for k,v in rt.score(history).items():scores[k]+=bool(v)
 return {'meetings':{m:{k:round(statistics.median(v[k] for v in vals),1) for k in vals[0]} for m,vals in out.items()},'random_success_fraction':{k:round(v/trials,4) for k,v in scores.items()},'trials':trials}
result={'method':'600 seeded nine-session runs per policy; uniformly random available decisions. Screens include shown dialogue and interface lines, not notebook or choice labels. Words render male forms once. Time = words/200..140 + 15..30 seconds per real decision. This is a design estimate, not measured play duration. All diagnostic skills ignore economy and are not a reachable purchase plan.','versions':{}}
for filename in ['scenario_v09.json','scenario_data.json']:
 data=json.loads((R/filename).read_text());result['versions'][data['version']]={p:run(data,p) for p in ['none','cheap','all_diagnostic']}
rt.bind(current)
(R/'route_metrics.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
for version,ps in result['versions'].items():
 print('VERSION',version)
 for m,row in ps['cheap']['meetings'].items():print(m,row)
 print('Success none vs cheap',ps['none']['random_success_fraction'],ps['cheap']['random_success_fraction'])
