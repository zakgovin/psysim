"""Marina v0.10 migration from immutable v0.9; no shared-file mutation."""
import copy,json
from pathlib import Path
R=Path(__file__).parent;B=json.loads((R/'scenario_v09.json').read_text())
N={n['id']:copy.deepcopy(n) for n in B['nodes'] if n['id'].startswith(('M1-','M2-','M3-'))}
D={m:copy.deepcopy(B['state_defaults_by_meeting'][m]) for m in ['M1','M2','M3']}
CE=[copy.deepcopy(e) for e in B['conditional_effects'] if e['node'].startswith('M')]
BEN=[copy.deepcopy(b) for b in B['training_benefits'] if b['meeting'].startswith('M')]
def line(who,text,when=None):
 d={'speaker':who,'text':text}
 if when:d['when']=when
 return d
def choice(id,label,dialogue,to,effects=None,notes=None,when=None,refs=None):
 return {'id':id,'label':label,'dialogue':dialogue,'to':to,'effects':effects or {},'notebook':notes or [],'when':when or {},'theory_refs':refs or ['B02','B03'],'author':''}
def node(id,title,lines,choices=None,to=None,author=''):
 return {'id':id,'title':title,'act':0,'lines':lines,'choices':choices or [],'to':to,'effects':{},'notebook':[],'author':author}
# Early substantive choice about the first meeting; obligatory consent is still heard before the request.
oldchoices=N['M1-01']['choices']; oldauthor=N['M1-01']['author']
N['M1-01']=node('M1-01','Начало встречи',[
 line('Ремарка','Марина убирает телефон в сумку и садится на край кресла.'),
 line('Психолог','Здравствуйте, я психолог-консультант. Как к вам лучше обращаться?'),
 line('Марина','Марина. На «вы», наверное.'),
 line('Психолог','У нас пятьдесят минут; стоимость и порядок оплаты — как согласовали при записи. Сегодня попробуем понять вашу ситуацию и то, какой помощи вы хотите.'),
 line('Марина','Я первый раз на такой встрече и пока не очень понимаю, с чего начинать.')],[
 choice('outline','Объяснить порядок разговора',[line('Психолог','Можно рассказать один случай, который привёл вас сюда; я буду уточнять, а в конце мы обсудим, что стало понятнее.'),line('Марина','Так мне легче: не нужно сразу рассказывать всю жизнь.')],'M1-01C',{'intake_focus':'outline'},['Марине удобнее начинать с одного случая, без необходимости сразу рассказывать всю жизнь.']),
 choice('expectation','Обсудить ожидание от первой встречи',[line('Психолог','Что вы хотели бы понять к концу сегодняшней встречи, даже если пока не получится найти решение?'),line('Марина','Наверное, понять: со мной что-то происходит или я просто плохо стараюсь? Пока даже не знаю, как это спрашивать.')],'M1-01C',{'intake_focus':'expectation'},['Марина хочет понять, как объяснить происходящее с ней, и сомневается, не сводится ли оно к недостаточному старанию.'])],author=oldauthor+' Выбор до условий задаёт способ начала беседы; личные подробности пока не запрашиваются. Дальше обязательный блок согласия для обеих веток.')
D['M1']['intake_focus']=''
N['M1-01C']=node('M1-01C','Условия и обращение',[
 line('Психолог','Вы можете не отвечать, уточнять смысл вопроса и не соглашаться со мной. Продолжать ли встречи, тоже решаете вы.'),
 line('Психолог','Содержание встреч конфиденциально; передача сведений требует вашего согласия, кроме случаев, предусмотренных законом. Эти ограничения указаны в условиях работы.'),
 line('Психолог','Я буду делать краткие записи для нашей работы. Есть ли вопросы или возражения по условиям?'),
 line('Марина','Нет, всё понятно, записывайте. Я только не уверена, что мне вообще сюда надо: у людей, наверное, проблемы посерьёзнее.')],oldchoices,author='Обязательные условия не зависят от предыдущего выбора; каждый экран содержит не больше двух предложений.')
N['M1-00']['author']='0 ₽ на старте. Платные навыки здесь не используются; бесплатные заметки Библиотеки доступны до встречи, чтение необязательно.'
# User-visible consequence of the intake choice; replaces a generic opener without adding screens.
for l in N['M1-02']['lines']:
 if l['speaker']=='Психолог':
  l['text']='С чего вы хотели бы начать рассказ о том, что происходит?';break
# A neutral after-method discussion for all six course branches.
# tuple: label, explicit withdrawal, common question, client response, neutral continuation.
M={
'M2-values':('Обсудить выбор между двумя важными делами','Я {{предложил|предложила}} поставить отдых выше помощи заранее. Отзываю этот порядок: его не нужно принимать как правило.', 'Что вы хотите учитывать, когда оба дела для вас важны?', 'Сколько у меня сил и ради чего я помогаю. Если я снова отвечаю только из страха, что обо мне подумают, хочу хотя бы заметить это.', 'Хочу оставить себе время подумать, а не выбирать один приоритет навсегда.'),
'M2-exceptions':('Уточнить, что переносится в другой разговор','Я {{предложил|предложила}} перенести ответ целиком, словно разговоры одинаковые. От этого предложения отказываюсь.', 'Что можно взять из случая с курьером, не требуя от себя такой же лёгкости?', 'Саму возможность не отвечать сразу. С начальником мне всё равно страшнее; я не хочу считать этот страх доказательством, что совсем ничего не умею.', 'Вспомнила, что иногда могу не отвечать сразу. Но разговор с начальником всё ещё кажется другим.'),
'M2-scaling':('Обсудить, что означает выбранная отметка','Я {{предложил|предложила}} принести определённую цифру к следующей встрече. Это требование снимаю.', 'Как не превратить отметку в отчёт передо мной?', 'Связывать её с тем, что действительно сделала, а не подгонять ответ. Если не получится, хочу рассказать, где остановилась.', 'Пока хочу оставить себе небольшой шаг. Обещать результат к следующему разу не готова.'),
'M3-episodes':('Уточнить границы сравнения','Я {{назвал|назвала}} второй случай доказательством прогресса. Такой вывод был поспешным; я его снимаю.', 'Что нам даёт сравнение случаев, если следующий разговор ещё не произошёл?', 'Можно понять, в каком месте я отвечаю и что уже обещала. Но из этого нельзя узнать, как я поведу себя в следующий раз.', 'Мне полезно различать случаи. Только не хочу превращать следующий разговор в проверку, справилась ли я.'),
'M3-ambivalence':('Обсудить то, что важно сохранить','Я {{предложил|предложила}} просто перестать уступать. Снимаю это предложение: оно не учитывает, что отношения вам важны.', 'Что нужно сохранить в обсуждении, даже если привычный ответ дорого вам обходится?', 'Что я хочу оставаться рядом с человеком. Пока не умею каждый раз делать это без лишних обещаний, но не хочу отказываться от самого общения.', 'Хочу ещё подумать, как оставаться рядом и не обещать всё сразу.'),
'M3-observation':('Уточнить, как проверять впечатление','Я {{назвал|назвала}} стыд объяснением, хотя вы его не подтвердили. Снимаю эту формулировку.', 'Как нам проверять впечатление о вашем состоянии, чтобы вы могли не согласиться?', 'Мне легче, когда это вопрос, а не уже готовый ответ. Я могу сказать «не знаю» и попробовать подобрать свои слова.', 'Пока мне нужно время подобрать слова. Не хочу соглашаться с объяснением только потому, что оно прозвучало.')}
for m in ['M2','M3']:
 D[m].update(course_misstep=False,course_unresolved=False,course_repaired=False,course_review_choice='')
for b in BEN:
 m=b['meeting'];course=b['course'];key=b['id'];app=N[b['application_node']];bonus=N[b['bonus_node']];nxt=bonus['to'];rid=m+'-R-'+course
 label,withdraw,q,reply,cont=M[key]
 for c in app['choices']:
  if c['id'] in b['bad_choices']:
   c['effects'].update(course_misstep=True,course_unresolved=True);c['to']=rid
 bonus['to']=rid
 # Good applications still disclose their exclusive material before the same debrief.
 N[rid]=node(rid,'Как использовать обсуждённое',[],[
  choice('check',label,[line('Психолог',withdraw,{'course_unresolved':True}),line('Психолог',q),line('Марина',reply)],nxt,{'course_review_choice':'check'},['Марина: '+reply],refs=N[b['application_node']]['choices'][0]['theory_refs']),
  choice('continue','Перейти к следующей теме',[line('Психолог','Что из этого вы хотите пока оставить с собой, прежде чем пойдём дальше?'),line('Марина',cont,{'course_unresolved':False}),line('Марина','Пока предложение мне не подошло. Я могу идти дальше, но не хочу, чтобы это считалось моим согласием.',{'course_unresolved':True})],nxt,{'course_review_choice':'continue'},[],refs=N[b['application_node']]['choices'][0]['theory_refs'])],author='Общий узел после любого применения данного метода; появление и метки не сигнализируют об ошибке. Проверка содержит явный отзыв только реально сделанного неуместного предложения. Исправление снимает только открытую проблему метода, не стирает course_misstep/strain и не выдаёт уникальную выгоду уместного применения.')
 N[rid]['choices'][1]['notebook_omission_reason']='Условная реакция на продолжение записывается при входе в '+nxt+' по course_review_choice и course_unresolved.'
 CE.extend([
  {'node':nxt,'phase':'before_lines','when':{'course_review_choice':'continue','course_unresolved':True,'method':D[m].get('method') if False else N[b['method_node']]['choices'][next(i for i,c in enumerate(N[b['method_node']]['choices']) if c['id']==b['method_choice'])]['effects']['method']},'set':{},'notebook':'Марина не приняла предложенный способ; согласилась перейти дальше без согласия с ним.'},
  {'node':nxt,'phase':'before_lines','when':{'course_review_choice':'check','course_unresolved':True},'set':{'course_unresolved':False,'course_repaired':True,'method_mismatch':False},'notebook':'Психолог явно отозвал неуместное применение метода; Марина согласилась обсуждать уточнённый смысл. Прежнее возражение остаётся частью истории.'}
 ])
 # Continue on a sound application has a method-specific, actually spoken note.
 CE.append({'node':nxt,'phase':'before_lines','when':{'course_review_choice':'continue','course_unresolved':False,'method':N[b['method_node']]['choices'][next(i for i,c in enumerate(N[b['method_node']]['choices']) if c['id']==b['method_choice'])]['effects']['method']},'set':{},'notebook':'Марина: '+cont})
 b['review_node']=rid;b['repair_choice']='check';b['continue_choice']='continue'
# Method trace is actually read after repair and carried into M3, not erased.
N['M3-00A']['lines'].append(line('Марина','Я помню, как на прошлой встрече предложенный способ мне не подошёл. Хорошо, что мы смогли уточнить, что вы имели в виду.',{'m2_course_repaired':True}))
N['M3-00A']['lines'].append(line('Марина','К тому способу с прошлой встречи я пока не готова возвращаться. Моё возражение осталось без ответа.',{'m2_course_unresolved':True}))
N['M3-00A'].setdefault('conditional_notebook',[]).extend([
 {'when':{'m2_course_repaired':True},'text':'Марина помнит прежнее возражение против метода и его последующее уточнение.'},
 {'when':{'m2_course_unresolved':True},'text':'Марина не готова возвращаться к прежнему методу, поскольку её возражение осталось без ответа.'}])
# Third base approach: factual agreement, not interpretation of fear or advice to return.
D['M3']['agreement_checked']=False
new=choice('agreement','Уточнить, о чём уже договорились',[
 line('Психолог','Что уже согласовано вслух, а что пока осталось ожиданием — вашим или другого человека?'),
 line('Марина','Я сказала, что подумаю, а не что выйду. Но уже чувствую, будто пообещала и теперь подвожу.',{'m2_plan':'work'}),
 line('Марина','Мы договорились, что готовит Илья. Он не просил стоять рядом; это я решила, что без меня нельзя оставить.',{'m2_plan':'home'}),
 line('Марина','Я действительно пообещала выйти. Про то, как это сочетается с остальной нагрузкой, мы ещё не говорили.',{'m2_plan':'none'})],'M3-01R',{'agreement_checked':True},[])
new['notebook_omission_reason']='Точное содержание договорённости записывается в M3-01R по agreement_checked и m2_plan.'
N['M3-01']['choices'].insert(1,new)
for c in N['M3-01']['choices']:
 if c['to']=='M3-X1':c['to']='M3-01R'
for c in N['M3-R-return']['choices']:c['to']='M3-01R'
N['M3-R-return']['author']+=' Доступен после уместного шкалирования M2 и выбора подготовки return; ошибки применения курса не являются условием входа.'
N['M3-R-commitment']['author']+=' Доступен после уместного сопоставления эпизодов M3 и выбора point; не является индикатором ошибки.'
# Neutral common early discussion of agreements; preserve existing choice IDs for regressions.
r=N['M3-01R'];r['title']='Как продолжить разбор';r['lines']=[line('Марина','Мне важно понять, с чем мы дальше работаем, прежде чем решать, что делать.')]
r['author']='Общий узел после всех вариантов M3-01, в том числе после подготовленной репетиции. Только явный отзыв прежнего предложения снимает pressure_pending; исправление не стирает strain.'
r['choices'][0]['label']='Оставить решение открытым'
r['choices'][0]['dialogue']=[line('Психолог','Я отзываю предложение вернуться к привычному порядку. Давайте разберём ваш опыт, а решение оставим за вами.',{'pressure_pending':True}),line('Психолог','Давайте пока разберём ваш опыт, не выбирая действие заранее. Решение о том, что делать дальше, остаётся за вами.',{'pressure_pending':False}),line('Марина','Хорошо. Мне важно, что здесь можно не согласиться.')]
r['choices'][0]['effects']={'agreement_review':'open'}
r['choices'][1]['label']='Продолжить с уже выбранной темой'
r['choices'][1]['dialogue']=[line('Психолог','Предлагаю оставить моё предложение о привычном порядке в силе и продолжить разбор.',{'pressure_pending':True}),line('Марина','Я услышала, но брать это как план не хочу.',{'pressure_pending':True}),line('Психолог','Останемся с выбранным моментом и разберём, как он развивался.',{'pressure_pending':False}),line('Марина','Давайте. Я могу рассказать подробнее, не обещая пока изменить свой ответ.',{'pressure_pending':False})]
r['choices'][1]['effects']={'agreement_review':'keep'};r['choices'][1]['notebook']=[];r['choices'][1]['notebook_omission_reason']='Реакция записывается в M3-X1 в зависимости от реально оставшегося pressure_pending.'
D['M3']['agreement_review']=''
for q in r['conditional_notebook']:q['when']['pressure_pending']=True
r['conditional_notebook'] += [
 {'when':{'agreement_checked':True,'m2_plan':'work'},'text':'Марина уточнила: сказала, что подумает, но подмену ещё не обещала; чувствует себя уже обязанной.'},
 {'when':{'agreement_checked':True,'m2_plan':'home'},'text':'По словам Марины, Илья согласился готовить и не просил её оставаться рядом; необходимость проверять предположила она.'},
 {'when':{'agreement_checked':True,'m2_plan':'none'},'text':'Марина подтвердила данное обещание подменить; общую нагрузку с начальником ещё не обсуждала.'}]
CE += [
 {'node':'M3-X1','phase':'before_lines','when':{'agreement_review':'open','pressure_pending':True},'set':{'pressure_pending':False,'pressure_repaired':True},'notebook':'Психолог отозвал предложение вернуться к привычному порядку; Марина назвала важным право не соглашаться.'},
 {'node':'M3-X1','phase':'before_lines','when':{'agreement_review':'keep','pressure_pending':True},'set':{},'notebook':'Марина отказалась брать оставленное в силе предложение возврата к привычному порядку как свой план.'},
 {'node':'M3-X1','phase':'before_lines','when':{'agreement_review':'keep','pressure_pending':False},'set':{},'notebook':'Марина согласилась подробнее разобрать выбранный момент, не обещая изменить свой ответ.'}]
# Paid observation remains an extra feedback practice, not an ethics-repair purchase.
r=N['M3-R-feedback'];r['lines']=[l for l in r['lines'] if l.get('when')!={'pressure_pending':True}]
r['conditional_notebook']=[]
for c in r['choices']:c['effects'].pop('pressure_pending',None)
CE=[e for e in CE if e['node']!='M3-R-feedback']
r['author']='Доступна после уместного применения наблюдения и выбора feedback, независимо от наличия ошибки психолога. Здесь согласуют способ остановить разговор; pressure_pending, pressure_repaired и strain не меняются. Явный отзыв прежнего давления доступен без курса в общих M3-01R и M3-05P.'
for b in BEN:
 if b['course']=='observation':b['description']='Уточнение наблюдения раскрывает преждевременное согласие в самой консультации и открывает репетицию остановки психолога. Право отказаться и отзыв давления остаются бесплатными; репетиция не снимает давление автоматически.'
# Late agreement review available on ALL paths, with the same labels.
for c in N['M3-X4']['choices']:c['to']='M3-05P'
D['M3']['late_agreement_review']=''
N['M3-05P']=node('M3-05P','Проверка договорённости',[],[
 choice('open','Уточнить, что остаётся её выбором',[
  line('Психолог','Ранее я {{оставил|оставила}} в силе предложение вернуться к привычному порядку, хотя вы возражали. Я его отзываю; нынешний план можно принять, изменить или не брать.',{'pressure_pending':True}),
  line('Психолог','Нынешний план можно принять, изменить или не брать. Что вы хотите сохранить за собой при продолжении работы?',{'pressure_pending':False}),
  line('Марина','Возможность сказать, что мне не подходит, даже если мы уже это обсудили. Тогда мне проще пробовать, а не изображать согласие.')],'M3-05',{'late_agreement_review':'open'},['Марина хочет сохранять возможность отказаться от уже обсуждённого предложения; связывает это с возможностью пробовать без вынужденного согласия.']),
 choice('keep','Продолжить с выбранным планом',[
  line('Психолог','Тогда продолжим с выбранной темой; к обсуждённым предложениям сейчас возвращаться не будем.'),
  line('Марина','С темой согласна, но ваше прежнее предложение всё ещё между нами. Не хочу, чтобы его молча считали решённым.',{'pressure_pending':True}),
  line('Марина','Хорошо, с этой темой я готова продолжить. Как получится на деле, пока не знаю.',{'pressure_pending':False})],'M3-05',{'late_agreement_review':'keep'},[])],author='Бесплатный общий пересмотр договорённости для всех маршрутов. Только open с явным отзывом реально оставшегося предложения снимает pressure_pending; покупка и применение наблюдения этого не делают.')
N['M3-05P']['choices'][1]['notebook_omission_reason']='Реакция при сохранении плана записывается в M3-05 условно по pressure_pending.'
CE += [
 {'node':'M3-05','phase':'before_lines','when':{'late_agreement_review':'open','pressure_pending':True},'set':{'pressure_pending':False,'pressure_repaired':True},'notebook':'Психолог явно отозвал ранее оставленное предложение возврата к привычному; Марина сохраняет право не принимать план.'},
 {'node':'M3-05','phase':'before_lines','when':{'late_agreement_review':'keep','pressure_pending':True},'set':{},'notebook':'Марина готова обсуждать выбранную тему, но считает прежнее предложение психолога неразрешённым.'},
 {'node':'M3-05','phase':'before_lines','when':{'late_agreement_review':'keep','pressure_pending':False},'set':{},'notebook':'Марина готова продолжить с выбранной темой, не предсказывая результат.'}]
# Short ending: max three shown screens. No recap of information already heard.
r=N['M3-06'];r['lines']=[
 line('Марина','Мой прежний вопрос остался без обсуждения. Сначала хочу вернуться к нему, потом решать, как продолжать.',{'old_doubt_pending':True}),
 line('Марина','С предложением вернуться к привычному я так и не согласилась. Мне важно, чтобы оно не считалось нашим решением.',{'old_doubt_pending':False,'pressure_pending':True}),
 line('Марина','Теперь я лучше вижу, где беру больше, чем могу, и чего боюсь. Это ещё не значит, что сразу получится иначе.',{'old_doubt_pending':False,'pressure_pending':False,'understanding':True}),
 line('Марина','Связь со страхом отказать всё ещё кажется важной. Но сегодняшний итог у нас не совпал.',{'old_doubt_pending':False,'pressure_pending':False,'understanding':False,'m2_understanding':True}),
 line('Марина','Я замечаю, как снова добавляю себе работы. Но общего объяснения с вами пока не получилось.',{'old_doubt_pending':False,'pressure_pending':False,'understanding':False,'m2_understanding':False}),
 line('Психолог','На этом завершим текущий этап. Хотите продолжать работу с выбранной темой?'),
 line('Марина','Да, хочу продолжить. Мне важно разбирать, что происходит на деле, даже если не получится сразу сделать иначе.',{'goal':True,'pressure_pending':False,'old_doubt_pending':False}),
 line('Марина','Пока мне нужно подумать. Следующую встречу сейчас назначать не готова.',{'$any':[{'goal':False},{'pressure_pending':True},{'old_doubt_pending':True}]})]
r['conditional_notebook']=[
 {'when':{'goal':True,'pressure_pending':False,'old_doubt_pending':False},'text':'Марина согласилась продолжить работу с выбранной темой; время следующей встречи не назначено.'},
 {'when':{'$any':[{'goal':False},{'pressure_pending':True},{'old_doubt_pending':True}]},'text':'Марина решила подумать о продолжении; следующая встреча не согласована.'}]
r['author']='Не более трёх показанных экранов: актуальная позиция, вопрос о продолжении, ответ. Повторные перечни уже обсуждённых планов и исправлений убраны; их последствия остаются в состояниях и прежних репликах.'
# Audit: preserve all existing grounded omissions; add only specific omissions where needed.
for n in N.values():
 for c in n['choices']:
  if not c['notebook'] and not c.get('notebook_omission_reason'):
   raise AssertionError((n['id'],c['id'],'Notebook requires manual audit'))
summary=['Шесть общих нейтральных обсуждений методов после любого применения; явное исправление, исторический след и перенос в M3.','M3-01R и M3-05P доступны бесплатно на всех путях; observation feedback не снимает давление.','M1-01 сокращён до 5 экранов перед первым содержательным выбором; условия сохранены в 4 экранах после него.','M3-06 сокращён до 3 экранов; M3-01 получил третью базовую альтернативу о договорённостях.']

# Canonical recovery metadata and deduplicated conditional repair rules.
seen=set();CE=[e for e in CE if not (json.dumps(e,sort_keys=True) in seen or seen.add(json.dumps(e,sort_keys=True)))]
REC=[{'meeting':b['meeting'],'course':b['course'],'application_node':b['application_node'],'review_node':b['review_node'],'repair_choice':'check','continue_choice':'continue','good_choices':b['good_choices'],'bad_choice':b['bad_choices'][0]} for b in BEN]
P={'method_recoveries':REC,'nodes':list(N.values()),'defaults':D,'conditional_effects':CE,'ending_rule':copy.deepcopy(B['ending_contract']['clients']['marina']),'training_benefits':BEN,'summary':summary}
(R/'marina_v10.json').write_text(json.dumps(P,ensure_ascii=False,indent=2))
print('Marina v0.10',len(N),'nodes')
