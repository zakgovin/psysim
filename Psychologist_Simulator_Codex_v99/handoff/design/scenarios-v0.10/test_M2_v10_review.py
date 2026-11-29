"""Independent M2 neutral recovery review on actual M1 history."""
import json,pathlib,copy,random
import runtime as rt
R=pathlib.Path(__file__).parent
D=json.loads((R/'scenario_v09.json').read_text());P=json.loads((R/'marina_v10.json').read_text())
D['nodes']=[n for n in D['nodes'] if n['id'][0]!='M']+P['nodes'];D['state_defaults_by_meeting'].update(P['defaults']);D['conditional_effects']=[e for e in D['conditional_effects'] if not e['node'].startswith('M')]+P['conditional_effects'];D['ending_contract']['clients']['marina']=P['ending_rule'];rt.bind(D)
N=rt.N;rec=[r for r in P['method_recoveries'] if r['meeting']=='M2'];assert len(rec)==3
benefits={b['course']:b for b in P['training_benefits'] if b['meeting']=='M2'}
out={'targeted':[],'random_histories':1200}
histories=[]
for p in [{},{'M1-06':'judgment','M1-06J':'insist'},{'M1-08':'schedule','M1-10':'none'}]:
 s,e,n=rt.walk('M1',p);histories.append({'M1':s})
for r in rec:
 b=benefits[r['course']];flag='skill_'+r['course'];menus=[]
 assert not N[r['review_node']]['effects'] and not N[r['review_node']].get('after_effects')
 for hi,h in enumerate(histories):
  for app in r['good_choices']+[r['bad_choice']]:
   for follow in [r['repair_choice'],r['continue_choice']]:
    # Both bonus continuations must reach the same neutral discussion.
    bc=([c['id'] for c in N[b['bonus_node']]['choices']] or [None]) if app!=r['bad_choice'] else [None]
    for bonus in bc:
     picks={b['method_node']:b['method_choice'],r['application_node']:app,r['review_node']:follow}
     if bonus:picks[b['bonus_node']]=bonus
     s,ev,nb=rt.walk('M2',picks,h,[flag]);i=next(i for i,e in enumerate(ev) if e['node']==r['review_node']);before=ev[i]['state'];after=ev[i+1]['state'];bad=app==r['bad_choice'];repair=bad and follow==r['repair_choice'];menus.append(ev[i]['choices'])
     assert before['course_unresolved']==bad and before['course_misstep']==bad
     assert after['course_misstep']==bad and after['course_unresolved']==(bad and not repair)
     assert after['course_repaired']==repair
     assert after['method_mismatch']==(bad and not repair)
     assert after['strain']==before['strain']
     assert after['guarantee']==before['guarantee']
     if bad:assert not after[b['unique_flag']] and not any(e['node']==b['bonus_node'] for e in ev)
     if repair:
      assert any('отозвал' in t for t in nb)
      assert any(('Отзываю' in t or 'отказываюсь' in t or 'снимаю' in t) for t in ev[i]['dialogue'])
     if bad and not repair:assert any('не приняла предложенный способ' in t for t in nb)
     out['targeted'].append({'course':r['course'],'history':hi,'application':app,'review':follow,'bonus':bonus,'unresolved':after['course_unresolved'],'repaired':after['course_repaired']})
 assert all(x==menus[0] for x in menus)
 # Owning a skill but choosing basic work is not use.
 s,ev,_=rt.walk('M2',history=histories[0],skills=[flag]);assert not s[b['unique_flag']]
seen=set();choices=set();rng=random.Random(22010)
for trial in range(1200):
 s1,_,_=rt.walk('M1',rng=rng)
 skills=[c['flag'] for c in D['training_catalog'] if rng.random()<.5]
 s,e,nb=rt.walk('M2',history={'M1':s1},skills=skills,rng=rng)
 assert s['session_complete']
 for x in e:
  seen.add(x['node']);assert len(x['choices'])!=1
  if 'choice' in x:choices.add((x['node'],x['choice']))
for n in P['nodes']:
 if not n['id'].startswith('M2-'):continue
 for c in n['choices']:assert c.get('notebook') or c.get('notebook_omission_reason'),(n['id'],c['id'])
assert seen=={n['id'] for n in P['nodes'] if n['id'].startswith('M2-')}
assert choices=={(n['id'],c['id']) for n in P['nodes'] if n['id'].startswith('M2-') for c in n['choices']}
out['nodes']=len(seen);out['choices']=len(choices);out['targeted_cases']=len(out['targeted']);out['status']='passed'
(R/'review_M2_v10_tests.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
print({k:v for k,v in out.items() if k!='targeted'})
