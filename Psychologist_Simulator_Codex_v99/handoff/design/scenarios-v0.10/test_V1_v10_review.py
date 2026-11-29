"""Independent V1 audit: records added without changing prior dialogue/state/paths."""
import copy,json,pathlib,random
import runtime as rt
R=pathlib.Path(__file__).parent
B=json.loads((R/'scenario_v09.json').read_text())
P=json.loads((R/'vera_v10.json').read_text())
D=copy.deepcopy(B)
D['nodes']=[n for n in D['nodes'] if not n['id'].startswith('V')]+P['nodes']
D['state_defaults_by_meeting'].update(P['defaults'])
D['conditional_effects']=[e for e in D['conditional_effects'] if not e['node'].startswith('V')]+P['conditional_effects']
N={n['id']:n for n in D['nodes'] if n['id'].startswith('V1')}
old={n['id']:n for n in B['nodes'] if n['id'].startswith('V1')}
checks=[]
def checked(name,condition):
 assert condition,name
 checks.append(name)
def mechanics(n):
 n=copy.deepcopy(n)
 for k in ['notebook','conditional_notebook','after_notebook','author','notebook_omission_reason']:n.pop(k,None)
 for c in n['choices']:
  for k in ['notebook','notebook_omission_reason','author']:c.pop(k,None)
 return n
checked('V1 unchanged node set',set(N)==set(old))
for id,n in N.items():
 checked(id+' dialogue/choices/effects preserved',mechanics(n)==mechanics(old[id]))
 for c in n['choices']:
  checked(id+'/'+c['id']+' has record or specific omission',bool(c['notebook']) or len(c.get('notebook_omission_reason',''))>20)
checked('V1 defaults unchanged',D['state_defaults_by_meeting']['V1']==B['state_defaults_by_meeting']['V1'])
skills=[c['flag'] for c in D['training_catalog']]
seen=set()
for trial in range(800):
 owned=skills if trial%2 else []
 rt.bind(B);a,ev_a,_=rt.walk('V1',skills=owned,rng=random.Random(trial+710))
 picks={e['node']:e['choice'] for e in ev_a if 'choice' in e}
 rt.bind(D);b,ev_b,notes=rt.walk('V1',skills=owned,picks=picks)
 checked('route'+str(trial)+' preserves terminal state',a==b)
 checked('route'+str(trial)+' preserves shown text',[(e['node'],e['lines'],e.get('dialogue')) for e in ev_a]==[(e['node'],e['lines'],e.get('dialogue')) for e in ev_b])
 for e in ev_b:
  if 'choice' in e:seen.add((e['node'],e['choice']))
 checked('route'+str(trial)+' next appointment recorded',any('недел' in t and ('соглас' in t or 'подтверд' in t) for t in notes))
checked('all V1 choices sampled',seen=={(n['id'],c['id']) for n in N.values() for c in n['choices']})
for id in ['V1-07','V1-10','V1-11']:
 for note in N[id]['conditional_notebook']:
  checked(id+' conditional note tied to shown client line',any(l['speaker']=='Вера' and l.get('when',{})==note['when'] and l['text'] in note['text'] for l in N[id]['lines']))
for id in ['V1-01','V1-02','V1-03A','V1-03C','V1-06S','V1-06E','V1-06V','V1-06A','V1-06C','V1-06O','V1-06Q','V1-08','V1-13']:
 checked(id+' common revelation is recorded before branch',bool(N[id]['notebook']))
report={'checks':len(checks),'sampled_routes':800,'covered_choices':len(seen),'mechanics_unchanged':True,'notebook_missing_without_reason':[]}
(R/'review_V1_v10_tests.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False,indent=2))
