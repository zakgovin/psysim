"""Independent V3 review: actual histories, repair scope, choices and baseline replay."""
import json,copy,random,pathlib
import runtime as rt
R=pathlib.Path(__file__).parent
B=json.loads((R/'scenario_v09.json').read_text());P=json.loads((R/'vera_v10.json').read_text());D=copy.deepcopy(B)
D['nodes']=[n for n in D['nodes'] if not n['id'].startswith('V')]+P['nodes']
D['conditional_effects']=[e for e in D['conditional_effects'] if not e['node'].startswith('V')]+P['conditional_effects']
D['state_defaults_by_meeting'].update(P['defaults']);D['ending_contract']['clients']['vera']=P['ending_rule']
rt.bind(D)
def campaign(picks=None,skills=(),rng=None):
 h={};es={};notes={}
 for m in ['V1','V2','V3']:
  s,e,n=rt.walk(m,(picks or {}).get(m),h,() if m=='V1' else skills,rng);h[m]=s;es[m]=e;notes[m]=n
 return h,es,notes
out={'targeted':[],'baseline_replays':300,'random_histories':1200}
for b in [x for x in P['training_benefits'] if x['meeting']=='V3']:
 r=next(x for x in P['method_recoveries'] if x['meeting']=='V3' and x['course']==b['course'])
 for adverse in [False,True]:
  for application in b['good_choices']+b['bad_choices']:
   for review in ['check','continue']:
    p={'V3':{b['method_node']:b['method_choice'],b['application_node']:application,r['review_node']:review,'V3-06':'working_fit'}}
    if adverse:
     p['V1']={'V1-08':'deadline','V1-10':'keep','V1-12':'defer'};p['V2']={'V2-01':'move'};p['V3'].update({'V3-00R':'defer','V3-01':'motive','V3-04':'leave'})
    h,ev,nb=campaign(p,['skill_'+b['course']]);s=h['V3'];e=ev['V3'];ids=[x['node'] for x in e]
    bad=application in b['bad_choices'];repaired=bad and review=='check'
    assert r['review_node'] in ids
    rev=next(x for x in e if x['node']==r['review_node'])
    assert rev['choices']==['check','continue'];assert rev['state']['course_unresolved']==bad
    assert s['course_misstep']==bad and s['course_unresolved']==(bad and not repaired)
    assert s['course_repaired']==repaired and s['method_repaired']==repaired
    assert bool(s['method_problem'])==(bad and not repaired)
    assert s[b['unique_flag']]==(not bad)
    if bad:assert s['strain']
    if adverse:assert s['pressure_unrepaired'] and s['expectation_unresolved'] and s['blame_added'] and not rt.score(h)['vera'], {k:s[k] for k in ['pressure_unrepaired','expectation_unresolved','blame_added','v2_expectation_open']}
    if repaired:
     assert 'снимаю' in rev['dialogue'][0]
     assert any('явно отозвал' in t for t in nb['V3'])
    out['targeted'].append({'course':b['course'],'application':application,'review':review,'adverse_history':adverse,'unresolved':s['course_unresolved'],'repair':s['course_repaired']})
# New basic alternative has its own disclosed criterion, subsequent reaction and record.
for chosen in ['day','status','authority']:
 h,ev,nb=campaign({'V3':{'V3-03':'base','V3-04A':chosen}})
 s=h['V3'];menu=next(x for x in ev['V3'] if x['node']=='V3-04A')['choices'];assert {'day','status','authority'}<=set(menu)
 assert s['role_authority_checked']==(chosen=='authority')
 tail=next(x for x in ev['V3'] if x['node']=='V3-04B')
 assert any('полномочия вместе' in t for t in tail['lines'])==(chosen=='authority')
 if chosen=='authority':assert any('полномочия до обещания' in t for t in nb['V3'])
# Preserve baseline choices/outcomes under exact replay, not matching random positions in expanded menus.
base_success=0
for i in range(300):
 rt.bind(B);h,ev,_=campaign(rng=random.Random(2100+i));p={m:{x['node']:x['choice'] for x in e if 'choice'in x} for m,e in ev.items()};score=rt.score(h)['vera'];base_success+=score
 rt.bind(D);h2,ev2,_=campaign(p);assert rt.score(h2)['vera']==score
assert base_success>0;out['baseline_successes']=base_success
coverage=set();choices=set()
for i in range(1200):
 skills=[] if i%2 else [c['flag'] for c in D['training_catalog']]
 h,ev,_=campaign(skills=skills,rng=random.Random(6000+i))
 for x in ev['V3']:
  coverage.add(x['node']);assert len(x['choices'])!=1
  if 'choice'in x:choices.add((x['node'],x['choice']))
expected={n['id'] for n in P['nodes'] if n['id'].startswith('V3-')};assert coverage==expected,(expected-coverage)
expected_choices={(n['id'],c['id']) for n in P['nodes'] if n['id'].startswith('V3-') for c in n['choices']};assert choices==expected_choices,expected_choices-choices
out['V3_nodes']=len(coverage);out['V3_choices']=len(choices);out['status']='passed'
(R/'review_V3_v10_tests.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
print('PASS',len(out['targeted']),'targeted; 300 baseline replays;1200 histories; nodes',len(coverage),'choices',len(choices))
