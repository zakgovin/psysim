"""Render current canonical scenario_data.json; never rebuild an older revision."""
import json,re,pathlib,html,collections
R=pathlib.Path(__file__).parent;D=json.loads((R/'scenario_data.json').read_text());N={n['id']:n for n in D['nodes']};E=html.escape
V=json.loads((R/'validation.json').read_text())
def txt(s):
 s=E(str(s));return re.sub(r'\{\{([^|{}]+)\|([^{}]+)\}\}',lambda m:f'<span data-m="{m[1]}" data-f="{m[2]}">{m[1]}</span>',s)
def link(id,label=None):return f'<a href="#{E(id)}">{E(label or id)}</a>'
def cond(c):
 parts=[]
 for k,v in c.items():
  if k=='$any':parts.append('('+' ИЛИ '.join(cond(x) for x in v)+')')
  elif k=='$not':parts.append('НЕ ('+cond(v)+')')
  else:parts.append(k+' = '+str(v).lower())
 return ' И '.join(parts) or 'Всегда'
def tab(head,rows):return '<div class="scroll"><table><thead><tr>'+''.join('<th>'+E(x)+'</th>' for x in head)+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+str(x)+'</td>' for x in row)+'</tr>' for row in rows)+'</tbody></table></div>'
def speech(l):return '<div class="speech">'+('<small class="condition">'+E(cond(l['when']))+'</small>' if l.get('when') else '')+'<b>'+E(l['speaker'])+'</b><p>'+txt(l['text'])+'</p></div>'
def notes(ns,caption='В Блокнот'):
 return '<div class="notes"><b>'+caption+'</b><ul>'+''.join('<li>'+txt(x)+'</li>' for x in ns)+'</ul></div>' if ns else ''
def targets(n):return ([n['to']] if n['to'] else [])+[c['to'] for c in n['choices']]+[t['to'] for t in n.get('transitions',[])]
incoming=collections.defaultdict(list)
for n in D['nodes']:
 for t in targets(n):incoming[t].append(n['id'])
def graph(meeting):
 group=[n for n in D['nodes'] if n['id'].startswith(meeting)];depth={D['meeting_starts'][meeting]:0}
 for _ in range(len(group)):
  for n in group:
   if n['id'] in depth:
    for t in targets(n):depth[t]=max(depth.get(t,0),depth[n['id']]+1)
 levels=collections.defaultdict(list)
 for n in group:levels[depth[n['id']]].append(n['id'])
 rows=[row[i:i+3] for d,row in sorted(levels.items()) for i in range(0,len(row),3)]
 pos={id:(25+i*960/len(row),25+d*104) for d,row in enumerate(rows) for i,id in enumerate(row)}
 widths={id:min(350,960/len(row)-20) for row in rows for id in row}
 out=[f'<svg viewBox="0 0 1000 {len(rows)*104+30}" role="img" aria-label="Карта {meeting}" class="map"><defs><marker id="arrow-{meeting}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10" fill="#7e9487"/></marker></defs>']
 for n in group:
  for t in set(targets(n)):
   x,y=pos[n['id']];xx,yy=pos[t];x+=widths[n['id']]/2;xx+=widths[t]/2
   out.append(f'<path d="M{x} {y+60} C{x} {y+80} {xx} {yy-20} {xx} {yy}" fill="none" stroke="#7e9487" marker-end="url(#arrow-{meeting})"/>')
 for id,(x,y) in pos.items():
  title=N[id]['title'];title=title if len(title)<34 else title[:31]+'…'
  out.append(f'<a href="#{id}"><rect x="{x}" y="{y}" width="{widths[id]}" height="60" rx="5" fill="#e8eee4" stroke="#83987e"/><text x="{x+12}" y="{y+23}" font-size="15">{id}</text><text x="{x+12}" y="{y+45}" font-size="13">{E(title)}</text></a>')
 return ''.join(out)+'</svg>'
css='''*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:#f5f4ee;color:#23362f;font:17px/1.6 Arial,sans-serif}main{max-width:1120px;margin:auto;padding:30px 24px 80px}header{border-bottom:3px solid #41634c;padding:20px 0 26px}h1{font-size:36px;line-height:1.2}h2{font-size:26px}h3{font-size:23px}h4{font-size:18px;margin:8px 0}a{color:#22654e}nav{display:flex;gap:16px;flex-wrap:wrap;margin:16px 0}section,.node{margin:28px 0;padding:24px;background:#fff;border:1px solid #d7ddd3;border-radius:5px;scroll-margin-top:16px}.meta,small{font-size:14px;color:#596b60}.speech{padding:8px 16px;margin:10px 0;border-left:3px solid #bdcabb;max-width:820px}.speech p{margin:5px 0}.condition{display:block;color:#6a5745;overflow-wrap:anywhere}.notes{padding:14px 18px;background:#edf3ea;margin:12px 0}.author{padding:12px;background:#f6f1e7;color:#635a4b;font-size:15px}.option{margin:22px 0;padding:18px;background:#fafaf6;border:1px solid #d7ddd3}.tech{font:14px/1.5 monospace;overflow-wrap:anywhere}.scroll{overflow:auto}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #d9dfd5;text-align:left;vertical-align:top;padding:12px;min-width:95px}td:last-child{min-width:260px}.map{display:block;min-width:700px;width:100%;font-family:Arial,sans-serif}select{font:inherit;padding:7px;background:white;border:1px solid #83987e}details{margin:12px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere}.jump{float:right;font-size:14px}@media(max-width:600px){main{padding:16px 10px}section,.node{padding:16px 12px}h1{font-size:28px}.speech{padding-left:10px}.option{padding:12px}.jump{float:none;display:block}}'''
parts=['<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>База сценариев — v0.10</title><style>'+css+'</style></head><body><main><header id="top"><small>Симулятор психолога — авторская база — 12 ноября 2026</small><h1>Сценарии встреч</h1><p>Версия 0.10. Проверка результата доступна после каждого применения метода. Исправление требует отдельной реплики; уточнены Блокнот, темп чтения и базовые варианты продолжения. Это вымышленные сценарии для разработки и обсуждения, не руководство по консультированию.</p><nav>'+''.join(link(i,l) for i,l in [('changes','Правки'),('registry','Встречи'),('G0','Персонаж'),('map-M1','Карта Марины'),('map-A1','Карта Антона'),('map-V1','Карта Веры'),('learning','Обучение и Библиотека'),('method-recovery','Обсуждение методов'),('pacing','Темп чтения'),('training-benefits','Уникальные возможности'),('profile-vera','Профиль Веры'),('alignment','Сверка с профилем'),('handoff-M2','Передача в M2'),('handoff-A2','Передача в A2'),('duration','Объём встреч'),('ending','Итог игры'),('checks','Проверки')])+'</nav><label>Речь психолога в этом просмотре: <select id="gender"><option value="male">Мужчина</option><option value="female">Женщина</option></select></label><p class="meta">Переключатель меняет только формы речи. В игре выбор пола происходит до первой встречи и сохраняется на всё прохождение.</p></header>']
parts.append('<section><h2>Как читать и проверять</h2><p>В авторском просмотре видны все ветки, их условия, эффекты и записи в Блокнот. Игрок увидит только доступные реплики и реакции клиента. Каждый блок речи — отдельный экран; «Далее» не является решением.</p><p>Для замечания укажите ID сцены и выбора, например A1-12R / withdraw. Комментарии оставляйте в чате: этот файл не сохраняет комментарии и не исполняет игровое прохождение.</p><p>Схема показывает переходы; условия и эффекты находятся в карточках сцен. Старые ID решений сохранены, кроме M1-11N / agree: его содержимое стало обычным продолжением.</p></section>')
metrics=json.loads((R/'route_metrics.json').read_text())
metric_rows=[]
for m in D['progression_contract']['order']:
 old=metrics['versions']['0.9']['cheap']['meetings'][m];new=metrics['versions']['0.10']['cheap']['meetings'][m]
 metric_rows.append([E(m),str(old['words'])+' → '+str(new['words']),str(old['screens'])+' → '+str(new['screens']),str(old['decisions'])+' → '+str(new['decisions']),str(new['minutes_low'])+'–'+str(new['minutes_high'])])
parts.append('<section id="duration"><h2>Объём реальных маршрутов</h2><p>Медианы 600 воспроизводимых прохождений на политику покупок. Здесь курсы приобретаются от дешёвых к дорогим по мере доступности денег; решения выбираются случайно. Время — расчёт по 140–200 словам в минуту плюс 15–30 секунд на решение, а не измеренное прохождение игроком.</p>'+tab(['Встреча','Слова: 0.9 → 0.10','Экраны','Решения','Минуты: оценка'],metric_rows)+'<details><summary>Без курсов, с доступными покупками и диагностически со всеми курсами</summary><pre>'+E(json.dumps(metrics,ensure_ascii=False,indent=2))+'</pre></details></section>')
parts.append('<section id="changes"><h2>Что изменилось по ревью</h2>'+tab(['ID','Где','Изменение'],[[E(x) for x in row] for row in D['review_changes']])+'</section>')
parts.append('<section id="registry"><h2>Реестр встреч</h2>'+tab(['ID','Клиент','Встреча','Статус'],[[(link(r[4],r[0]) if r[4] else E(r[0])),*[E(x) for x in r[1:4]]] for r in D['meetings']])+'</section>')
for m in D['meeting_starts']:parts.append(f'<section id="map-{m}"><h2>Карта {m}</h2><div class="scroll">'+graph(m)+'</div></section>')
parts.append('<section id="learning"><h2>Образование и Библиотека</h2><p>Перед V1 заработано 2 000 ₽ до расходов: доступен максимум один курс. Перед M2/A2/V2 — 3 000/4 000/5 000 ₽, перед M3/A3/V3 — 6 000/7 000/8 000 ₽ до расходов. Заметки и курсы покупаются между встречами; прочтение заметки не открывает навык и не является обязательным.</p>'+tab(['Курс','Цена','Применение','Заметка'],[[E(c['title']),str(c['price'])+' ₽',', '.join(link(x['node'],x['node']+' / '+x['choice']) for x in c['applications_by_meeting'])+'<br>'+E(c['application']),link('note-'+c['note'],c['note'])] for c in D['training_catalog']])+'<p>В каждой обучаемой линии есть разные способы применения, а не автоматический правильный ответ. Базовые вопросы доступны без покупок.</p><details><summary>Правила открытия, покупки и сохранения</summary><pre>'+E(json.dumps(D['progression_contract'],ensure_ascii=False,indent=2))+'</pre></details></section>')
parts.append('<section id="vera-source"><h2>Основа случая Веры</h2>'+tab(['Статус','Содержание'],[[E(k),E(v)] for k,v in D['vera_profile_provenance'].items()])+'</section>')
parts.append('<section id="profile-vera"><h2>Вера — авторский профиль</h2><p>Только для авторов. Эти сведения не становятся доступными игроку без раскрытия в разговоре. Содержание восстановлено по фрагментам прежней переписки; ниже пересказ, не дословная копия сообщения.</p>')
profile=D['author_profiles']['vera']
labels={'name':'Имя','age':'Возраст','source':'Источник и точность','work':'Работа','life':'Жизнь и окружение','request':'Запрос','private':'Скрытые обстоятельства','resources':'Ресурсы','behaviour':'Поведение на консультации','response_rules':'Реакции на подход психолога','arc':'Арка встреч','success':'Допустимые исходы','disclosure':'Раскрытие сведений'}
for key,value in profile.items():
 parts.append('<h3>'+E(labels.get(key,key))+'</h3>')
 if isinstance(value,list):parts.append('<ul>'+''.join('<li>'+E(x)+'</li>' for x in value)+'</ul>')
 elif isinstance(value,dict):parts.append(tab(['Поле','Содержание'],[[E(k),E(str(v))] for k,v in value.items()]))
 else:parts.append('<p>'+E(str(value))+'</p>')
parts.append('</section><section id="alignment"><h2>Сверка V1 с согласованным профилем</h2>'+tab(['Аспект','Было в v0.5','Исправление','Где'],[[E(x) for x in row] for row in D['profile_alignment']])+'</section>')
for note in D['library_catalog']:
 availability='С начала игры' if note['unlock_after_sessions']==0 else 'После '+D['progression_contract']['order'][note['unlock_after_sessions']-1]
 parts.append('<section id="note-'+note['id']+'"><small>'+note['id']+' — '+availability+' — '+('Бесплатно' if note['price']==0 else str(note['price'])+' ₽')+'</small><h2>'+E(note['title'])+'</h2><p>'+E(note['body'])+'</p><p>'+E(note['application'])+'</p><p class="author">'+E(note['editorial_note'])+'</p>')
 for src in note['sources']:
  source=D['learning_sources'][src];parts.append('<p class="meta">Основа: <a href="'+E(source['url'],quote=True)+'">'+E(source['title'])+'</a>. Пересказ и игровые примеры, не цитата.</p>')
 parts.append('</section>')

parts.append('<section id="training-benefits"><h2>Что дополнительно открывает Образование</h2><p>Эти сцены и поздние варианты доступны после содержательного применения метода. Базовые вопросы не выставляют их флаги; сама покупка также не даёт результат. В каждой мини-ветке два уместных применения и одно неуместное. Это авторские сведения, игрок не видит классификацию вариантов.</p>'+tab(['Встреча / курс','Уникальный материал и применение','Сцена','Поздние варианты'],[[E(b['meeting']+' / '+b['course']),E(b['description']),link(b['bonus_node']),', '.join(link(x['node']+'-'+x['choice'],x['node']+' / '+x['choice']) for x in b['late_options'])] for b in D['training_benefits']])+'</section>')
parts.append('<section id="method-recovery"><h2>Проверка применения метода</h2><p>Одинаковая точка обсуждения после уместного и неуместного применения. Меню не сообщает оценку; содержание ответа зависит от состоявшегося разговора. Исправление не происходит автоматически при открытии сцены.</p>'+tab(['Встреча / курс','Применение','Обсуждение'],[[E(x['meeting']+' / '+x['course']),link(x['application_node']),link(x['review_node'])] for x in D['method_recoveries']])+'<pre>'+E(json.dumps(D['method_recovery_contract'],ensure_ascii=False,indent=2))+'</pre></section>')
parts.append('<section id="pacing"><h2>Темп чтения до следующего решения</h2><p>Проверяется фактически показанная последовательность, включая ответ на предыдущий выбор. Полный замер и примеры самых длинных проверенных участков:</p><details><summary>Сравнение 0.9 → 0.10</summary><pre>'+E((R/'pacing_v10.json').read_text())+'</pre></details></section>')
for name,macro in D['state_macros'].items():parts.append('<section id="macro-'+name+'"><h2>Общий расчёт: '+E(name)+'</h2><p>'+E(macro['description'])+'</p><pre>'+E(json.dumps(macro['rules'],ensure_ascii=False,indent=2))+'</pre></section>')
parts.append('<section id="ending"><h2>Финальный экран и критерии</h2><p>'+E(D['ending_contract']['screen'])+'</p><p>'+E(D['ending_contract']['note'])+'</p><p class="author">'+E(D['ending_contract']['visibility'])+'</p>'+tab(['Клиент','Проверяемое условие','Смысл'],[[E(k),E(cond(v['when'])),E(v['meaning'])] for k,v in D['ending_contract']['clients'].items()])+'</section>')
for who in ['marina','anton']:
 profile=D['author_profiles'][who]
 parts.append('<section id="profile-'+who+'"><h2>'+E(profile['name'])+' — авторский профиль</h2><p>Скрытые сведения не переносятся в Блокнот без раскрытия в разговоре.</p>')
 for key,val in profile.items():
  parts.append('<h3>'+E(labels.get(key,key))+'</h3><p>'+E('; '.join(val) if isinstance(val,list) else str(val))+'</p>')
 parts.append('</section>')

for n in D['nodes']:
 id=n['id'];rev='0.10';parts.append(f'<article class="node" id="{id}"><a class="jump" href="#top">К навигации ↑</a><div class="meta">{id} — v{rev}</div><h3>{E(n["title"])}</h3>')
 if incoming[id]:parts.append('<p class="meta">Вход: '+', '.join(link(t) for t in dict.fromkeys(incoming[id]))+'</p>')
 for macro in n.get('before_macros',[]):parts.append('<div class="author">До реплик: '+link('macro-'+macro,macro)+'</div>')
 if n['effects']:parts.append('<p class="tech">При входе: '+E(cond(n['effects']))+'</p>')
 for phase in ['before_lines']:
  for e in D['conditional_effects']:
   if e['node']==id and e.get('phase')==phase:parts.append('<div class="author">До экранов: '+E(json.dumps(e,ensure_ascii=False))+'</div>')
 parts += [speech(l) for l in n['lines']]
 parts.append(notes(n['notebook']))
 parts.append(notes(n.get('after_notebook',[]),'В Блокнот после экранов'))
 for item in n.get('conditional_notebook',[]):parts.append('<div class="author">После экранов при '+E(cond(item.get('when',{})))+notes([item['text']])+'</div>')
 if n.get('after_effects'):parts.append('<p class="tech">После экранов: '+E(cond(n['after_effects']))+'</p>')
 for e in D['conditional_effects']:
  if e['node']==id and e.get('phase')=='after_lines':parts.append('<div class="author">После экранов при '+E(cond(e.get('when',{})))+': '+E(cond(e.get('set',{})))+notes([e['notebook']] if e.get('notebook') else [])+'</div>')
 for c in n['choices']:
  parts.append(f'<div class="option" id="{id}-{c["id"]}"><small>Выбор {E(c["id"])}</small><h4>{E(c["label"])}</h4>')
  if c.get('when'):parts.append('<p class="condition">Доступен: '+E(cond(c['when']))+'</p>')
  parts += [speech(l) for l in c['dialogue']]
  parts.append(notes(c['notebook']))
  if c.get('notebook_omission_reason'):parts.append('<details class="author"><summary>Почему нет новой записи</summary><p>'+E(c['notebook_omission_reason'])+'</p></details>')
  if c['effects']:parts.append('<p class="tech">После диалога: '+E(cond(c['effects']))+'</p>')
  if c.get('theory_refs'):parts.append('<p class="author">Для авторского ревью — связь с теорией: '+', '.join(link('note-'+ref,ref) for ref in c['theory_refs'])+'. Игрок во время сессии этих ссылок не видит.</p>')
  if c.get('author'):parts.append('<p class="author">'+E(c['author'])+'</p>')
  parts.append('<b>Переход: '+link(c['to'])+'</b></div>')
 if n['to']:parts.append('<p>Далее → '+link(n['to'])+'</p>')
 for t in n.get('transitions',[]):parts.append('<p>Далее → '+link(t['to'])+' <span class="condition">при '+E(cond(t['when']))+'</span></p>')
 if n['author']:parts.append('<p class="author">Автору: '+E(n['author'])+'</p>')
 parts.append('</article>')
for m,rows in D['handoff_by_meeting'].items():parts.append(f'<section id="handoff-{m}"><h2>Передача в {m}</h2><p>Сначала основная линия по заданию, затем независимые модификаторы. Это исходные требования к переносу, сохранённые для сверки; реализация находится в соответствующих сценах.</p>'+tab(['ID','Условие','Последствие'],[[E(x) for x in row] for row in rows])+'</section>')
parts.append('<section id="rules"><h2>Основа проекта</h2>'+tab(['Раздел','Правило'],[[E(x) for x in row] for row in D['rules']])+'</section>')
parts.append('<section id="reviews"><h2>Оставшиеся вопросы и журнал ревью</h2>'+tab(['ID','Сцена','Тип','Статус','Замечание'],[[E(x) for x in row] for row in D['reviews']])+'</section>')
for mid in ['M1_v10','A1_v10','V1_v10','M2_v10','A2_v10','V2_v10','M3_v10','A3_v10','V3_v10']:
 report_text=(R/('review_'+mid+'.md')).read_text()
 parts.append('<section id="review-'+mid+'"><h2>Независимое ревью '+mid+'</h2><details><summary>Замечания и внесённые исправления</summary><pre>'+E(report_text)+'</pre></details></section>')
parts.append('<section id="revision10-checks"><h2>Проверки изменений v0.10</h2><pre>'+E((R/'v10_contract_validation.json').read_text())+'</pre></section>')
parts.append('<section id="checks"><h2>Проверки и формат данных</h2><p>Проверены схема данных, ссылки, отсутствие циклов и 8 000 воспроизводимых маршрутов из трёх встреч на каждого клиента с переносом реальных состояний. Отдельно проверены базовые маршруты без покупок и ограничения экономики. Это выборочная проверка сочетаний, не доказательство всех возможных путей.</p><p>Это не клиническая экспертиза и не оценка естественности речи. Просмотр на реальном телефоне остаётся открытым. В этой редакции проверены структура разметки и внутренние ссылки; визуальное тестирование на телефоне не проводилось.</p>'+tab(['Встреча','Сцены','Решения','Тупики','Не покрыты тестами'],[[m,str(v['nodes']),str(v['choices']),str(v['dead_ends']),str(v['uncovered_screens'])] for m,v in V['meetings'].items()])+'<details><summary>Отчёт проверок</summary><pre>'+E(json.dumps(V,ensure_ascii=False,indent=2))+'</pre></details><details><summary>Условия и порядок применения</summary><pre>'+E(json.dumps(D['condition_semantics'],ensure_ascii=False,indent=2))+'</pre></details></section>')
parts.append('<script id="scenario-database" type="application/json">'+json.dumps(D,ensure_ascii=False).replace('</','<\\/')+'</script><script>document.getElementById("gender").addEventListener("change",function(){const attr=this.value==="female"?"f":"m";document.querySelectorAll("[data-m][data-f]").forEach(el=>{el.textContent=el.dataset[attr];});});</script></main></body></html>')
(R/'therapy_scenarios.html').write_text(''.join(parts))
print('Rendered',R/'therapy_scenarios.html')
