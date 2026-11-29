"""Independent M1 v0.10 actual-route intake and notebook review checks."""
import copy,json,random
from pathlib import Path
import runtime as rt
R=Path(__file__).parent
base=json.loads((R/'scenario_v09.json').read_text())
b=json.loads((R/'marina_v10.json').read_text())
d=copy.deepcopy(base)
d['nodes']=[n for n in d['nodes'] if not n['id'].startswith('M')]+b['nodes']
d['state_defaults_by_meeting'].update(b['defaults'])
d['conditional_effects']=[e for e in d['conditional_effects'] if not e['node'].startswith('M')]+b['conditional_effects']
rt.bind(d)
ns={n['id']:n for n in d['nodes'] if n['id'].startswith('M1-')}
empty=[(n['id'],c['id']) for n in ns.values() for c in n['choices'] if not c.get('notebook') and not c.get('notebook_omission_reason')]
assert not empty,empty
rng=random.Random(10501)
coverage=set();seen_nodes=set();intro_gaps={};other_gaps={};alltexts=set()
for i in range(1000):
 s,events,notes=rt.walk('M1',rng=rng)
 assert s['session_complete']
 gap=0;previous='start'
 for e in events:
  seen_nodes.add(e['node']);alltexts.update(e['lines']);gap+=len(e['lines'])
  if e['choices']:
   target=(previous,e['node'])
   dest=intro_gaps if e['node'].startswith('M1-01') else other_gaps
   dest[target]=max(dest.get(target,0),gap)
   coverage.add((e['node'],e['choice']))
   alltexts.update(e.get('dialogue',[]))
   gap=len(e.get('dialogue',[]));previous=e['node']
# Every intake segment between actual player decisions must be mobile-manageable.
assert intro_gaps and max(intro_gaps.values())<=6,intro_gaps
# Intake still includes format/choice/confidentiality/notes, without a purchased skill.
joined=' '.join(alltexts)
for required in ['психолог-консультант','пятьдесят','конфиденциаль','запис','соглас']:
 assert required in joined,required
# No free skill privilege introduced into the first meeting.
assert all(not any(k.startswith('skill_') for k in rt.keys(c.get('when',{}))) for n in ns.values() for c in n['choices'])
expected={(n['id'],c['id']) for n in ns.values() for c in n['choices']}
assert expected<=coverage,expected-coverage
# Baseline third substantive option remains present, without hidden evidence gate.
assert next(c for c in ns['M1-08']['choices'] if c['id']=='separate').get('when',{})=={}
out={'sampled_M1_routes':1000,'choice_coverage':len(coverage),'nodes_covered':len(seen_nodes),'intake_screen_gaps':{' -> '.join(k):v for k,v in intro_gaps.items()},'other_screen_gaps':{' -> '.join(k):v for k,v in other_gaps.items()},'unexplained_empty_notebook':empty}
(R/'review_M1_v10_tests.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
print(json.dumps(out,ensure_ascii=False,indent=2))
