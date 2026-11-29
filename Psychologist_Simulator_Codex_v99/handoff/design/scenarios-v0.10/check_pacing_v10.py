"""Actual displayed stretches between decisions; sampled histories, not raw line arrays."""
import json,random,pathlib,collections
import runtime as rt
R=pathlib.Path(__file__).parent
def segments(events):
    out=[];text=[];nodes=[]
    for e in events:
        if e['lines']:
            text+=e['lines'];nodes.append(e['node'])
        if len(e['choices'])>=2 or e['node'].endswith('-END'):
            out.append({'screens':len(text),'nodes':list(dict.fromkeys(nodes)),'text':text[:],'decision':e['node']})
            text=[];nodes=[]
        if e.get('dialogue'):
            text+=e['dialogue'];nodes.append(e['node']+'/'+e['choice'])
    return out
def measure(data,trials=600):
    rt.bind(data);out={};examples={};targets=['M1-01','A1-01','M3-06','V2-08']
    maxima=collections.Counter();targetmax=collections.Counter();bins=collections.defaultdict(list)
    for cl in 'MAV':
        rng=random.Random(1010+ord(cl))
        for i in range(trials):
            hist={};skills=[]
            for num in range(1,4):
                m=cl+str(num)
                if num>1:
                    skills=[c['flag'] for c in data['training_catalog'] if rng.random()<.5]
                s,ev,_=rt.walk(m,history=hist,skills=skills,rng=rng);hist[m]=s
                ss=segments(ev);maxima[m]=max(maxima[m],max(x['screens'] for x in ss))
                for x in ss:
                    for target in targets:
                        if any(n==target or n.startswith(target+'/') or n.startswith(target+'-') for n in x['nodes']):
                            bins[target].append(x['screens'])
                            if x['screens']>targetmax[target]:targetmax[target]=x['screens'];examples[target]=x
    import statistics
    return {'sampled_client_chains':trials*3,'maximum_stretch_by_meeting':dict(maxima),'target_stretches':{k:{'maximum':targetmax[k],'median':statistics.median(v)} for k,v in bins.items()},'longest_target_examples':examples,'limitations':'Skills diagnostic; all source scenarios fictional. Sampled histories, not exhaustive. A stretch includes previous selected dialogue, automatic nodes and lines up to next actual choice or END.'}
if __name__=='__main__':
    old=measure(json.loads((R/'scenario_v09.json').read_text()))
    new=measure(json.loads((R/'scenario_data.json').read_text()))
    result={'0.9':old,'0.10':new}
    (R/'pacing_v10.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
    print(json.dumps({k:v['target_stretches'] for k,v in result.items()},ensure_ascii=False,indent=2))
