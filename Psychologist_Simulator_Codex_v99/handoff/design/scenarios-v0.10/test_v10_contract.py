"""Targeted recovery contracts on actual three-session histories."""
import json,pathlib,copy
import runtime as rt
R=pathlib.Path(__file__).parent;D=rt.D;N=rt.N
old=json.loads((R/'scenario_v09.json').read_text())
assert D['state_macros']==old['state_macros'],'macro semantics changed unexpectedly'
benefits={b['meeting']+'-'+b['course']:b for b in D['training_benefits']}
assert len(benefits)==18
rec=D['method_recoveries'];assert len(rec)==18
flags={c['id']:c['flag'] for c in D['training_catalog']}
course_flags={c['flag'].removeprefix('skill_'):c['flag'] for c in D['training_catalog']}
results=[]
def play(m,picks,course):
    history={};events={};nb={}
    for i in range(1,int(m[1])+1):
        now=m[0]+str(i)
        skill=() if i==1 else (course_flags[course],)
        s,e,n=rt.walk(now,picks if now==m else {},history,skill)
        history[now]=s;events[now]=e;nb[now]=n
    return history,events,nb
for r in rec:
    m=r['meeting'];b=benefits[m+'-'+r['course']]
    review=N[r['review_node']]
    labels=[c['label'] for c in review['choices']]
    assert len(labels)>=2
    assert not any('Вернуться к смыслу способа' in t for t in labels)
    selections=[]
    for application in r['good_choices']+[r['bad_choice']]:
        for closing in [r['repair_choice'],r['continue_choice']]:
            p={b['method_node']:b['method_choice'],r['application_node']:application,r['review_node']:closing}
            h,e,nb=play(m,p,r['course']);ev=e[m]
            ix=next(i for i,x in enumerate(ev) if x['node']==r['review_node'])
            pre=ev[ix]['state'];post=ev[ix+1]['state'];bad=application==r['bad_choice']
            assert pre['course_misstep']==bad,(r,'history before review')
            assert pre['course_unresolved']==bad,(r,'problem before review')
            assert post['course_misstep']==bad,(r,'history erased')
            assert post['course_unresolved']==(bad and closing==r['continue_choice']),(r,application,closing,'problem scope')
            assert post['course_repaired']==(bad and closing==r['repair_choice']),(r,application,closing,'fake repair')
            if pre.get('strain'):assert post.get('strain'),(r,'strain erased')
            if bad:assert not post.get(b['unique_flag']),(r,'exclusive benefit granted retrospectively')
            selections.append(ev[ix]['choices'])
            results.append({'meeting':m,'course':r['course'],'application':application,'review':closing,'history_retained':post['course_misstep'],'unresolved':post['course_unresolved'],'repaired':post['course_repaired']})
    assert all(x==selections[0] for x in selections),(r,'menu signals mistake')
empty=[]
for n in D['nodes']:
    for c in n['choices']:
        if not c.get('notebook') and not c.get('notebook_omission_reason'):empty.append([n['id'],c['id']])
# Character setup is not a disclosure and is outside client Notebook.
empty=[x for x in empty if x[0]!='G0'];assert not empty,empty
menus={}
for m,node in [('M3','M3-01'),('A3','A3-04T'),('V3','V3-04A')]:
    h={}
    for i in range(1,4):
        now=m[0]+str(i);s,e,nb=rt.walk(now,history=h);h[now]=s
    options=next(x['choices'] for x in e if x['node']==node)
    assert len(options)>=3,(node,options)
    menus[node]=options
out={'version':D['version'],'recovery_cases':len(results),'methods':len(rec),'cases':results,'unexplained_empty_notebook':empty,'baseline_small_menus':menus,'unchanged_macro_semantics':True,'limitations':'Actual baseline histories plus targeted applications; does not exhaust all combinations of previous choices.'}
(R/'v10_contract_validation.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
print(json.dumps({k:v for k,v in out.items() if k!='cases'},ensure_ascii=False,indent=2))
