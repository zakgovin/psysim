"""Assemble revised client arcs; keep the v0.9 baseline immutable."""
import pathlib,json,copy,collections
R=pathlib.Path(__file__).parent
d=json.loads((R/'scenario_v09.json').read_text())
bundles={name:json.loads((R/(name+'_v10.json')).read_text()) for name in ['marina','anton','vera']}
g0=next(n for n in d['nodes'] if n['id']=='G0')
d['nodes']=[g0];d['conditional_effects']=[]
for name,b in bundles.items():
 d['nodes']+=b['nodes'];d['state_defaults_by_meeting'].update(b.get('defaults',b.get('state_defaults_by_meeting',{})))
 d['conditional_effects']+=b['conditional_effects'];d['ending_contract']['clients'][name]=b['ending_rule']
for row in d['meetings']:row[3]='Черновик v0.10 · обучение и повторное ревью'
d['version']='0.10';d['schema_version']='1.5';d['status']='revised_author_draft';d['date']='2026-11-12'
d['revision_v10']={name:b.get('summary',[]) for name,b in bundles.items()}
d['training_benefits']=[benefit for b in bundles.values() for benefit in b['training_benefits']]
d['review_changes'] += [
 ['U10-01','18 применений Обучения','Нейтральная проверка результата после любого применения; явное исправление метода не стирает историю и другие проблемы.'],
 ['U10-02','M3 / давление','Согласование способа обратной связи не отзывает прежнее давление; явный пересмотр доступен без курса.'],
 ['U10-03','Блокнот A1/V1','Записи новых сведений, атрибуция и проверенные причины отсутствия записей.'],
 ['U10-04','Темп и выборы','Сокращены длинные участки M1-01, A1-01, M3-06, V2-08; добавлены содержательные базовые варианты M3-01, A3-04T и V3-04A.']]

for row in d['rules']:
 if row[0]=='Статус':row[1]='Написаны все девять встреч; v0.10 содержит уникальные возможности Образования и повторное ревью. Авторский просмотр не является играбельным прототипом.'
 if row[0]=='Обучение':row[1]+=' Обычные видимые признаки поведения доступны без курса; курс наблюдательности открывает углублённое исследование, а не знание скрытой эмоции.'
for note in d['library_catalog']:
 if note['id']=='L06':
  note['body']='Пауза, изменение темпа или громкости доступны обычному наблюдению. Они не дают достоверного названия чувства. Можно уточнить, что произошло сейчас, а затем связать ответ с конкретным эпизодом. При сравнении двух моментов важно дать клиенту возможность поправить ваше предположение.'
  note['application']='В игре курс открывает дополнительную мини-ветку: заметить изменение, проверить его смысл и выбрать, как использовать ответ. Обычные ремарки о поведении видны без курса.'
  note['editorial_note']='Курс развивает способ исследования наблюдения; базовое внимание к человеку не закрыто покупкой.'
  note['status']='Уточнено v0.8'
for c in d['training_catalog']:
 c['applications_by_meeting']=[]
 for n in d['nodes']:
  for ch in n['choices']:
   if c['flag'] in json.dumps(ch.get('when',{})):c['applications_by_meeting'].append({'node':n['id'],'choice':ch['id'],'label':ch['label']})
d['condition_semantics']['derived_flags']='before_lines вычисляет именованные факты из сохранённых состояний. Сначала явный сброс вычисляемого флага, затем условия set. Порядок conditional_effects значим; реплики не содержат вложенную реализацию расчёта.'
d['condition_semantics']['observation']='Наблюдаемое поведение доступно всем. skill_observation определяет доступность специальной мини-ветки исследования, не показ обычной паузы/темпа/громкости и не истинность предположения об эмоции.'
d['progression_contract']['baseline']='Базовые вопросы, исследование эпизода, согласование цели и проверка предположений доступны сразу. Все клиенты имеют полноценный маршрут без платных покупок.'
# Old handoff specs remain historical; current implemented conditions are canonical.
# Course links remain editorial only, including the new material.
validnotes={n['id'] for n in d['library_catalog']}
for n in d['nodes']:
 for ch in n['choices']:
  assert set(ch.get('theory_refs',[]))<=validnotes,(n['id'],ch['id'])
# Retain v0.9 macro semantics; author bundles refer to the shared definition.
assert d['state_macros']==json.loads((R/'scenario_v09.json').read_text())['state_macros']
d['macro_refactor']['calls']=sum('anton_status' in n.get('before_macros',[]) for n in d['nodes'])
d['method_recovery_contract']={
 'availability':'Нейтральная проверка результата доступна после любого применения каждого из 18 методов, независимо от ошибки.',
 'history':'course_misstep сохраняется после ошибки; исправление не стирает strain или прежние действия.',
 'open_problem':'course_unresolved снимается только после явного содержательного пересмотра; course_repaired отмечает состоявшееся исправление.',
 'scope':'Исправление метода не снимает иные этические проблемы и не выдаёт задним числом уникальные сведения удачного применения.',
 'labels':'Метки описывают содержание реплики; классификация вариантов видна только авторам.'}
d['method_recoveries']=[item for b in bundles.values() for item in b.get('method_recoveries',[])]
d['condition_semantics']['macros']='before_macros: упорядоченные имена макросов. После effects узла, перед conditional_effects before_lines, выполнить rules каждого макроса по очереди. Условия читают текущее состояние; set применяется немедленно. Тело хранится в state_macros один раз.'
d['progression_contract']['training_benefit']='Курс открывает дополнительный способ исследования. Корректное применение создаёт уникальный материал и поздний вариант/сцену; покупка сама ничего не выставляет. Базовый путь остаётся способным привести к успеху.'
# Group by game order, retaining topological order with stable authored ordering.
allnodes={n['id']:n for n in d['nodes']};ordered=[g0]
for m in d['progression_contract']['order']:
 group=[n for n in d['nodes'] if n['id'].startswith(m+'-')];rank={n['id']:i for i,n in enumerate(group)}
 deg={n['id']:0 for n in group};edges={}
 for n in group:
  edges[n['id']]=set(([n['to']] if n['to'] else [])+[c['to'] for c in n['choices']]+[t['to'] for t in n.get('transitions',[])])
  for t in edges[n['id']]:deg[t]+=1
 ready=[i for i,v in deg.items() if v==0];done=[]
 while ready:
  ready.sort(key=lambda k:rank[k]);id=ready.pop(0);done.append(id)
  for t in edges[id]:
   deg[t]-=1
   if deg[t]==0:ready.append(t)
 assert len(done)==len(group),('cycle',m)
 ordered += [allnodes[id] for id in done]
d['nodes']=ordered
(R/'scenario_data.json').write_text(json.dumps(d,ensure_ascii=False,indent=2))
print('v0.10 assembled',len(ordered),'nodes')
