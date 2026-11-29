import json,random,pathlib
import reference_runtime as rt
R=pathlib.Path(__file__).parent
def flatten(items):
    return [text for item in items for text in (flatten(item) if isinstance(item,list) else [item])]
out=[]
for seed in range(60):
    rng=random.Random(8000+seed);history={};balance=0;owned=[];stages=[]
    for m in rt.D['progression_contract']['order']:
        bought=[]
        for c in rt.D['training_catalog']:
            if seed%3 and c['id'] not in owned and c['unlock_after_sessions']<=len(history) and balance>=c['price'] and rng.random()<.45:
                owned.append(c['id']);bought.append(c['id']);balance-=c['price']
        flags=[c['flag'] for c in rt.D['training_catalog'] if c['id'] in owned]
        s,e,nb=rt.walk(m,history=history,skills=flags,rng=rng);history[m]=s;balance+=1000
        stages.append({'meeting':m,'purchases':bought,'picks':{v['node']:v['choice'] for v in e if 'choice' in v},'state':{k:s[k] for k in rt.D['state_defaults_by_meeting'][m]},'notes':list(dict.fromkeys(flatten(nb)))})
    out.append({'seed':seed,'stages':stages,'balance':balance,'result':sum(rt.score(history).values())})
(R/'fixtures.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
print('60 reference campaigns / 540 meetings generated')
