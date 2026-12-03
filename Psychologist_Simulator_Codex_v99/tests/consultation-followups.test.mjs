import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DATA, apply, choices, currentScreen, fresh} from '../dist/engine.js';
import {cardsFor} from '../dist/comparison.js';

const [fixture]=JSON.parse(readFileSync(new URL('./fixtures.json',import.meta.url)));
function session(meeting, picks, history={}, courses=[]) {
  let game=apply(fresh(),{type:'setup',name:'Тест',gender:'female'});
  game.tutorial.stage='done';
  game.completed=DATA.order.slice(0,DATA.order.indexOf(meeting));
  game.history=Object.fromEntries(game.completed.map((id,i)=>[id,history[id]??fixture.stages[i].state]));
  game.balance=1000*game.completed.length;
  for (const id of courses) game=apply(game,{type:'buy',id});
  game=apply(game,{type:'start'});
  const lines={}, offered={}, labels={}, selected=new Set();
  while(game.active){
    const a=game.active;
    if(a.phase==='choice'){
      offered[a.node]=a.options;
      labels[a.node]=Object.fromEntries(choices(game).map(c => [c.id,c.label]));
      const id=picks[a.node]??a.options[0];
      assert.ok(a.options.includes(id),a.node+'/'+id);
      if(picks[a.node])selected.add(a.node);
      game=apply(game,{type:'choose',id});
    } else {
      (lines[a.node]??=[]).push(currentScreen(game).text);
      game=apply(game,{type:'next'});
    }
  }
  assert.deepEqual([...selected].sort(),Object.keys(picks).sort());
  return {game,lines,offered,labels,state:game.history[meeting]};
}

// Releasing a demand in session one removes the callback. If it was left in place,
// session two offers its own repair, which survives into the final consultation.
const early=session('A1',{'A1-04':'respect','A1-07':'own','A1-08':'retract_demand'});
const retained=session('A1',{'A1-04':'respect','A1-07':'own','A1-08':'mutual'});
const second=session('A2',{'A2-02':'retract_demand'},{A1:retained.state});
assert.equal(early.state.endorsed_demand,false);
assert.ok(!session('A2',{},{A1:early.state}).offered['A2-02'].includes('retract_demand'));
assert.ok(second.state.pressure_reconsidered);
const clean=session('A3',{},{A1:retained.state,A2:second.state});
assert.equal(clean.state.a2_pressure_reconsidered,true);
const scale=session('V1',{'V1-05':'scale','V1-06S':'target','V1-07':'drop_target'},{},['scaling']);
assert.equal(scale.state.metric_pressure,false);
assert.ok(!session('V2',{},{V1:scale.state}).lines['V2-01']?.some(l=>l.includes('восемь из десяти')));

const firstVera=session('V1',{'V1-04':'experience','V1-05':'schedule','V1-07':'discipline','V1-08':'deadline','V1-09':'questions','V1-10':'keep','V1-12':'clarify'});
const waiting=session('V2',{'V2-01':'move','V2-06':'none'},{V1:firstVera.state});
assert.ok(!waiting.lines['V2-06A']&&!waiting.lines['V2-06B']);
assert.equal(waiting.state.pending_topic,'explanations');
const last=session('V3',{'V3-00R':'clarify','V3-05':'habit','V3-06':'drop_sending'},{V1:firstVera.state,V2:waiting.state});
assert.ok(last.lines['V3-00R'].some(t=>t.includes('отговорки')));
assert.ok(!last.lines['V3-00R'].some(t=>/отправлять|отправленного/.test(t)));
assert.equal(last.state.discipline_proposed,false);
assert.ok(!last.lines['V3-07'].some(t=>t.includes('доводить дела до конца')));
const week=session('V1',{'V1-09':'sample'});
assert.match(cardsFor(week.game,DATA).find(c=>c.node==='V1-09').label,/отказ редакции/);
const followup=session('V2',{},{V1:week.state});
const opening=followup.lines['V2-00'];
const comparison=opening.findIndex(line=>line.includes('что с откликом на вакансию'));
assert.ok(comparison>=0);
assert.match(opening[comparison+1],/не спросила, можно ли мне самой выступить.*её «нет».*представила, что в редакции выбрали другого/s);
assert.ok(followup.game.notebook.some(note=>note.source==='V2-00' && note.text.includes('Вера представила, что в редакции выбрали другого')));
const formalWeek=session('V1',{'V1-09':'sample','V1-10':'keep'});
const formalFollowup=session('V2',{},{V1:formalWeek.state});
assert.match(formalFollowup.lines['V2-00'].at(-1),/Пыталась придумать, что скажу себе, если мне откажут/);
assert.ok(!formalFollowup.game.notebook.some(note=>note.text.includes('Вера представила, что в редакции выбрали другого')));

// A course may open a rehearsal. The client's answer determines whether it can begin.
const episodeRoute={'M3-01':'relieve','M3-01R':'keep','M3-02':'episodes','M3-T-episodes':'apply','M3-U-episodes':'listen'};
const declined=session('M3',episodeRoute,{},['episodes']);
assert.deepEqual(new Set(declined.offered['M3-U-episodes']),new Set(['reflect','listen']));
assert.equal(declined.state.episode_rehearsed,false);
const rehearsalNotes=DATA.nodes.find(n=>n.id==='M3-R-episodes').conditional_notebook.map(n=>n.text);
assert.ok(declined.game.notebook.every(n=>!rehearsalNotes.includes(n.text)));
const willingRoute={...episodeRoute,'M3-01':'continue','M3-01R':'ask','M3-U-episodes':'rehearse'};
const willing=session('M3',willingRoute,{},['episodes']);
assert.ok(willing.state.episode_rehearsed);
assert.ok(willing.game.notebook.some(n=>rehearsalNotes.includes(n.text)));
const noExercise=session('M3',{...willingRoute,'M3-U-episodes':'reflect'},{},['episodes']);
assert.equal(noExercise.state.episode_rehearsed,false);
assert.ok(noExercise.game.notebook.every(n=>!rehearsalNotes.includes(n.text)));

// Each unresolved topic gets one specific response even if other difficulties coexist.
const topics={number:/восьми/,sending:/отправленного отклика/,explanations:/отговоркой/,
  emotion:/назвать ваше чувство/,comparison:/правкой текста/,pressure:/поторопил/,values:/вопрос о должности/,exception:/другой редакции/};
for(const [topic,expected] of Object.entries(topics)){
  const v2={...waiting.state,expectation_open:true,pending_topic:topic,strain:true,course_unresolved:true,method_problem:'values'};
  const route=session('V3',{'V3-00R':'clarify'},{V2:v2});
  const exchange=route.lines['V3-00R'];
  assert.equal(exchange.length,3,topic);
  assert.match(exchange[1],expected,topic);
}
console.log('Earlier demands, later repairs, deferred topics, declined rehearsal and final agreement labels verified.');

for (const [meeting, choices] of [
  ['M1', {'M1-01':'outline'}],
  ['M1', {'M1-01':'expectation'}],
  ['A1', {'A1-00I':'time'}],
  ['A1', {'A1-00I':'conditions'}],
  ['V1', {}]
]) {
  const dialogue = Object.values(session(meeting, choices).lines).flat();
  const disclosures = dialogue.filter(text => text.includes('экстренную помощь'));
  assert.equal(disclosures.length,1,meeting);
  assert.match(disclosures[0],/вашей жизни или жизни другого человека/);
  assert.match(disclosures[0],/обсудим это с вами/);
  assert.ok(dialogue.some(text => text.includes('закон требует передать сведения')),meeting);
}

const deadlineCases = [
  {pick:{'V1-08':'agree','V1-09':'questions','V1-10':'adapt'}, admission:null},
  {pick:{'V1-08':'deadline','V1-09':'none','V1-10':'adapt'}, admission:'V1-09'},
  {pick:{'V1-08':'deadline','V1-09':'questions','V1-10':'adapt'}, admission:'V1-10'},
  {pick:{'V1-08':'deadline','V1-09':'questions','V1-10':'keep','V1-12':'clarify'}, admission:'V1-12'},
  {pick:{'V1-08':'deadline','V1-09':'questions','V1-10':'keep','V1-12':'defer'}, admission:null}
];
for (const {pick,admission} of deadlineCases) {
  const v1 = session('V1',pick);
  const admittedAt = ['V1-09','V1-10','V1-12'].filter(node => (v1.lines[node] ?? []).some(
    text => /Я зря \{\{предложил|Срок в неделю \{\{предложил|Я \{\{поторопился\|поторопилась\}\} со сроком/.test(text)));
  assert.deepEqual(admittedAt,admission ? [admission] : []);
  assert.equal(v1.state.goal_imposed,pick['V1-12']==='defer');
  if (pick['V1-09']==='none') assert.ok(v1.game.notebook.some(note=>note.source==='V1-09/none' && note.text.includes('отправлять отклик не нужно')));
  const v2 = session('V2',{}, {V1:v1.state});
  assert.equal(v2.state.pending_topic==='sending',pick['V1-12']==='defer');
}

for (const example of ['check','scope']) {
  const v1 = session('V1',{'V1-05':'requirements','V1-06Q':example,'V1-07':'boundary'});
  assert.equal(v1.state.formulation_checked,true);
  assert.ok(v1.lines['V1-07'].some(text=>text.includes('с разными интонациями')));
}
const paused = session('V2',{'V2-04':'episodes','V2-04E':'difference','V2-06':'none','V2-07':'readiness'}, {}, ['episodes']);
assert.equal(paused.state.comparison_applied,true);
assert.equal(paused.state.plan,'none');
assert.ok(!paused.lines['V2-06A'] && !paused.lines['V2-06B']);
assert.ok(paused.lines['V2-06'].some(text=>text.includes('пока не решила')));
assert.ok(paused.lines['V2-07'].some(text=>text.includes('отложить разговор')));
assert.ok(!paused.lines['V2-07'].some(text=>text.includes('этой пробы')));

// An evening to herself and a rehearsal in the office are distinct facts on the home route.
const homePlan=session('M2',{'M2-06':'home'}).state;
for (const [application, exercise] of [['apply','rehearse'],['apply','reflect'],['point','rehearse']]) {
  const conversation=session('M3',{
    'M3-01':'continue','M3-01R':'ask','M3-02':'episodes','M3-T-episodes':application,
    'M3-U-episodes':exercise,'M3-R-episodes':'continue','M3-04':'specific'
  },{M2:homePlan},['episodes']);
  const {lines,game}=conversation;
  assert.match(lines['M3-01R'].join(' '),/удержаться от подсказки/);
  assert.equal(lines['M3-U-episodes'][0].includes('свободный вечер оказался непривычным'),application==='apply');
  assert.equal(lines['M3-04'].some(text=>text.includes('Слова я здесь уже попробовала')),exercise==='rehearse');
  assert.match(lines['M3-R-episodes'].join(' '),/я всё прислушиваюсь/);
  assert.ok(game.notebook.some(note=>note.source==='M3-03' && note.text.includes('продолжала прислушиваться')));
}
for (const [method,expected] of [['base',false],['ambivalence',false],['roles',true]]) {
  const meeting=session('V2',{'V2-04':method},{},method==='ambivalence'?['ambivalence']:[]);
  assert.equal(meeting.lines['V2-05'].some(text=>text.includes('про выступление даже не спросила')),expected);
  assert.ok(meeting.offered['V2-05'].includes('check'));
}

for (const [plan,anchor] of [['work',/стала переносить дела/],['none',/после согласия посмотрела расписание/]]) {
  const M2=session('M2',{'M2-06':plan}).state;
  const path={'M3-01':'continue','M3-01R':'ask','M3-02':'episodes','M3-T-episodes':'apply','M3-R-episodes':'continue'};
  const conversation=session('M3',path,{M2},['episodes']);
  assert.ok(conversation.game.notebook.some(note=>note.source==='M3-03' && anchor.test(note.text)));
  assert.doesNotMatch(conversation.lines['M3-U-episodes'][0],/свободный вечер оказался непривычным/);
}
for (const method of ['ambivalence','base']) {
  const path={'A2-04':method,'A2-05':'contact'};
  if(method==='ambivalence')path['A2-04M']='priorities';
  const conversation=session('A2',path,{},method==='ambivalence'?['ambivalence']:[]);
  assert.equal(conversation.lines['A2-05'].some(text=>text.includes('продолжить, если у Кирилла свои планы')),method==='ambivalence');
  assert.ok(conversation.offered['A2-05C'].includes('exchange'));
}

// The menu tells the player when declining a task also withdraws their own deadline.
for (const [goal, deadline] of [['deadline',true], ['agree',false]]) {
  const v1 = session('V1',{'V1-08':goal,'V1-09':'none'});
  assert.equal(v1.labels['V1-09'].none.includes('Снять срок'),deadline);
  assert.equal(v1.lines['V1-09'].some(line => line.includes('отправить письмо за неделю')),deadline);
  assert.equal(v1.state.goal_imposed,false);
}

// On the deferred opening Vera talks about the previous consultation first.
// Only the other opening establishes that Vera herself has compared the two evenings.
for (const ending of ['clarify','defer']) {
  const v1 = session('V1',{'V1-08':'deadline','V1-09':'questions','V1-10':'keep','V1-12':ending});
  const v2 = session('V2',{'V2-05':'check'},{V1:v1.state});
  const namedParallel = v2.lines['V2-00'].some(line => line.includes('поймала себя на том же'));
  assert.equal(namedParallel,ending === 'clarify');
  assert.equal(v2.labels['V2-05'].check.includes('напомнил вам'),namedParallel);
  assert.equal(v2.lines['V2-05'].some(line => line.startsWith('Вы сказали, что со слайдами')),namedParallel);
  assert.match(v2.game.notebook.find(note => note.source === 'V2-05/check').text,/отказ в выступлении/);
}

for (const step of ['criterion','support']) {
  const v3 = session('V3',{'V3-04':'not_ready','V3-04B':step,'V3-05':'open','V3-07':'record'});
  const practiced = step === 'criterion';
  assert.equal(v3.lines['V3-07'].some(line => line.includes('Вы записали себе вопрос')),practiced);
  assert.equal(v3.lines['V3-07'].some(line => line.includes('я уже подобрала примеры')),practiced);
  assert.equal(v3.state.understanding,false);
  assert.match(v3.game.notebook.find(note => note.source === 'V3-07N').text,/Если Вера придёт ещё/);
}
for (const closingChoice of ['record','employment']) {
  const v3 = session('V3',{'V3-04':'leave','V3-07':closingChoice});
  const retained = closingChoice === 'record';
  assert.equal(v3.state.pressure_unrepaired,retained);
  assert.equal(v3.state.leave_retracted,!retained);
  const closing = v3.lines[retained ? 'V3-07I' : 'V3-07N'];
  assert.ok(closing);
  assert.ok(!closing.some(line => line.includes('с выводом про уход')));
  assert.equal(v3.game.notebook.some(note => note.source === 'V3-07/employment'),!retained);
}

for (const plan of ['none','short']) {
  const a2 = session('A2',{'A2-06':plan});
  const a3 = session('A3',{'A3-18':'say','A3-19':'ambivalence','A3-20':'relationship','A3-21':'finish'},{A2:a2.state},['ambivalence']);
  assert.equal(a3.state.goal,true);
  const called = plan === 'none';
  assert.equal(a3.lines['A3-10'].some(line => line.includes('в понедельник сам ему позвонил')),called);
  assert.equal(a3.lines['A3-22'].some(line => line.includes('как в понедельник')),called);
  assert.equal(a3.lines['A3-22'].some(line => line.includes('позвоню ли я ему сам')),!called);
}

// Remembering daily contact and telling the story about the shoes are different disclosures.
for (const choice of ['stay','own']) {
  const first = session('A1',{'A1-05':'experience','A1-06':'now','A1-07':choice});
  const second = session('A2',{'A2-02':'words','A2-02T':'verify'},{A1:first.state});
  assert.ok(first.state.everyday_loss);
  assert.equal(second.lines['A2-03'].some(t => t.includes('кеды в коридоре')),choice === 'stay');
  if (choice === 'stay') assert.match(first.lines['A1-07'].at(-1),/будет ли чай/);
  assert.equal(second.lines['A2-02'].some(t => t.includes('на этой неделе когда')),second.state.expectation !== 'episode');
}

// When Vera has already suggested ten minutes, the corridor rehearsal and its note are skipped.
// Waiting for the completed slides was a possible plan. Choosing to speak sooner changes it.
for (const review of ['ask','check']) {
  const v2 = session('V2',{'V2-04':'ambivalence','V2-04A':'protect','V2-R-A':review,'V2-05':'check','V2-06':'speak'},{},['ambivalence']);
  assert.ok(v2.lines['V2-K-A'].includes('Когда доделаю свою часть. Будет что показать, да и вопросы уже будут конкретные.'));
  assert.ok(v2.lines['V2-06'].some(t => t.includes('Лучше спрошу заранее')));
  assert.equal(Boolean(v2.offered['V2-05A']),review !== 'ask');
  assert.equal(v2.game.notebook.some(n => n.source === 'V2-05A'),review !== 'ask');
  assert.ok(v2.game.notebook.some(n => n.source === 'V2-06/speak' && n.text.includes('пока слайды ещё в работе')));
}

// Vera recalls the term while the conversation with her manager is still hypothetical.
for (const [plan,discussion,expected] of [
  ['none','label',true], ['none','check',false], ['speak','label',false], ['scope','label',false]
]) {
  const second=session('V2',{'V2-05':discussion,'V2-06':plan});
  const third=session('V3',{},{V2:second.state});
  const opening=third.lines['V3-00'];
  const reply=opening.findIndex(line=>line.includes('ваши слова про избегание оценки'));
  assert.equal(reply>=0,expected);
  if (expected) {
    assert.match(opening[reply-1],/угадать за неё ответ/);
    assert.match(opening[reply],/представлю, что она скажет «нет».*хочется вернуться к слайдам/);
  }
}

// Rehearsing how to ask for time does not mean rehearsing the actual question.
for (const rehearsal of ['feeling','specific']) {
  const v2 = session('V2',{'V2-05':'label','V2-05A':'request','V2-06':'scope','V2-06A':rehearsal});
  assert.ok(v2.state.time_request_known);
  assert.equal(v2.lines['V2-06B'].some(t => t.includes('не подбирать точных слов')),rehearsal === 'feeling');
  const v3 = session('V3',{},{V2:v2.state});
  assert.equal(v3.lines['V3-00'].some(t => t.startsWith('Слова мы с вами подобрали')),rehearsal === 'specific');
}

const observedRequest = session('M1',{'M1-10':'observe','M1-11O':'fit','M1-12':'respond'});
for (const entry of ['plan','listen']) {
  const m2 = session('M2',{'M2-01':entry,'M2-X4':'example','M2-06':'home'},{M1:observedRequest.state});
  assert.equal(m2.lines['M2-02'][0].startsWith('Он написал:'),entry === 'plan');
  assert.match(m2.lines['M2-X4'].at(-1),/тогда отвечу/);
  assert.ok(m2.game.notebook.some(n => n.source === 'M2-X4/example' && n.text.includes('попробовала ответить')));
  assert.ok(m2.lines['M2-06'].some(t => t.includes('дома с Ильёй')));
}

for (const review of ['keep','open']) {
  const m3 = session('M3',{'M3-01':'relieve','M3-01R':'keep','M3-02':'body','M3-T-load':'capacity','M3-05P':review});
  assert.match(m3.lines['M3-03'].join(' '),/ждала, когда мама ответит про доставку/);
  assert.equal(m3.state.pressure_pending,review === 'keep');
  assert.equal(m3.lines['M3-05P'].some(t => t.includes('беру этот совет обратно')),review === 'open');
  assert.ok(!m3.lines['M3-06'].some(t => t.includes('Мой совет вам не подошёл')));
}

for (const separate of ['exception','fear']) {
  const first = session('M1',{'M1-06':separate});
  const m2 = session('M2',{'M2-X2':'contrast','M2-04':'exceptions','M2-T-exceptions':'apply','M2-R-exceptions':'check','M2-06':'anchor'},{M1:first.state},['exceptions']);
  assert.ok(m2.state.work_exception_used);
  const example = m2.lines['M2-04'].join(' ');
  assert.match(example,/В четверг вы сразу сказали коллеге, что проверите только цифры/);
  assert.ok(!example.includes('Только завтра'));
  assert.match(m2.labels['M2-04'].exceptions,/проверить только цифры/);
  assert.match(m2.game.notebook.find(n=>n.source==='M2-04/exceptions').text,/до срока сдачи своего материала/);
  assert.ok(!m2.game.notebook.some(n => n.meeting === 'M2' && /курьер/i.test(n.text)));
  assert.ok(m2.lines['M2-08'].some(t => t.includes('хватит ли сил')));
  assert.ok(m2.game.notebook.some(n => n.source === 'M2-06/anchor' && n.text.includes('хватит ли ей сил')));
  const m3 = session('M3',{'M3-X4':'confirm'},{M2:m2.state});
  assert.ok(!m3.lines['M3-X4'].some(t => t.includes('рассказать вам что-нибудь получше')));
  assert.ok(!m3.game.notebook.some(n => n.source === 'M3-X4' && n.text.includes('неловко говорить')));
}

for (const choice of ['listen','short']) {
  const a2 = session('A2',{'A2-06':choice,'A2-06B':'request'});
  const interests = choice === 'listen';
  assert.equal(a2.lines['A2-06B'].some(t => t.includes('чем бы тебе самому хотелось заняться')),interests);
  assert.equal(a2.game.notebook.some(n => n.source === 'A2-06B/request' && n.text.includes('чем ему самому хотелось бы заняться')),interests);
  const a3 = session('A3',{'A3-18':'say','A3-19':'ambivalence','A3-20':'relationship','A3-21':'finish'},{A2:a2.state},['ambivalence']);
  assert.equal(a3.lines['A3-22'].some(t => t.includes('по видео показывал')),interests);
}

const collection = session('V3',{'V3-03':'exceptions','V3-03E':'transfer','V3-04':'bounded_example'},{},['exceptions']);
assert.ok(collection.lines['V3-K-E'].some(t=>t.includes('сборник')));
assert.match(collection.lines['V3-07V'].at(-1),/Попробую написать про сборник/);
assert.ok(!collection.lines['V3-07V'].some(t=>t.includes('подберу один пример')));

for (const kind of ['quality','sequence']) {
  const slides = session('V2',{'V2-03A':kind,'V2-03B':'criteria','V2-05':'check'});
  assert.equal(slides.labels['V2-03B'].criteria.includes('уже были готовы'),kind==='quality');
  assert.equal(slides.labels['V2-05'].check.includes('просьбу выступить'),kind==='quality');
}

// Even when the extra course bypasses the question about the cost, Marina has told the Thursday story.
const episodesFirst = session('M2',{'M2-X2':'episodes','M2-04':'exceptions'},{},['episodes','exceptions']);
assert.ok(episodesFirst.lines['M2-X1'].some(t=>t.includes('могу проверить цифры')));
assert.ok(episodesFirst.lines['M2-04'].some(t=>t.startsWith('В четверг')));
assert.ok(episodesFirst.state.work_exception_used);

for (const recalled of [true,false]) {
  const chosen = recalled ? {'M1-02':'wellbeing','M1-03B':'feeling'} : {'M1-02':'attempt'};
  const first = session('M1',{...chosen,'M1-08':'separate'});
  assert.ok(first.lines['M1-05'].some(t=>t.includes('коллега, редактор')));
  assert.match(first.lines['M1-08'].at(-1),/Коллега просил только проверить цифры/);
  for (const pick of ['chain','practical']) {
    const third = session('M3',{'M3-X2':pick},{M1:first.state});
    const scene = third.lines['M3-X3'];
    assert.equal(scene.filter(t=>/спокойно дочита(?:ть|ла) материал/.test(t)).length,1);
    assert.equal(scene.some(t=>t.includes('Если бы мама сразу написала')), !recalled);
    const notes = third.game.notebook.filter(n=>n.source==='M3-X3').map(n=>n.text);
    assert.equal(notes.some(t=>t.includes('если бы мама сразу ответила')), !recalled);
    assert.equal(notes.some(t=>t.includes('продолжала смотреть в телефон')), recalled);
  }
}

const repairedAdvice = session('A2',{'A2-05':'contact','A2-05C':'apology','A2-06':'none'},{A1:retained.state});
assert.equal(repairedAdvice.labels['A2-05C'].apology,'Взять назад совет об ответном извинении');
assert.ok(repairedAdvice.lines['A2-05C'].some(t=>t.includes('Беру этот совет обратно')));
assert.match(repairedAdvice.lines['A2-06'].at(-1),/Я бы взял паузу/);
assert.match(repairedAdvice.lines['A2-07'][0],/^А когда мы в следующий раз/);
for (const ending of ['relationship','arrange']) {
  const a3 = session('A3',{'A3-20':ending});
  assert.ok(a3.lines['A3-22'].some(t=>t.startsWith('Хотите встретиться ещё?')));
  assert.ok(!a3.lines['A3-22'].some(t=>t.includes('Вы уже назвали')));
}

const ruleCases = [
  {early:{'M1-06':'rule','M1-06R':'assign'}, label:/Выбрать просьбу/, opening:/Вы решили попробовать/},
  {early:{'M1-06':'rule','M1-06R':'obstacle'}, label:/Вернуться к идее/, opening:/трудно переспросить/},
  {early:{'M1-06':'fear'}, label:/Предложить уточнить/, opening:/сначала спросить, что нужно сделать/}
];
for (const {early,label,opening} of ruleCases) {
  const visit = session('M1',{...early,'M1-10':'terms'});
  assert.match(visit.labels['M1-10'].terms,label);
  // One question and one answer regardless of how the earlier suggestion was received.
  const turn = visit.lines['M1-10'].slice(-3);
  assert.match(turn[0],opening);
  assert.match(turn[1],/С коллегой проще/);
  assert.equal(visit.state.terms_suggested,early['M1-06']==='rule');
}

for (const [familyStory,step] of [['weekend','first'],['house','apply']]) {
  const M1 = session('M1',{'M1-07':familyStory}).state;
  const m2 = session('M2',{'M2-X2':'cost','M2-04':'scale','M2-T-scale':step},{M1},['scaling']);
  assert.equal(m2.lines['M2-03'].some(t=>t.includes('к маме принимать доставку')),familyStory==='weekend');
  assert.match(m2.lines['M2-T-scale'][1],/Что именно надо успеть за эту смену/);
  assert.match(m2.lines['M2-06'].join(' '),step==='first' ? /ещё не отправила, открою календарь/ : /когда сдавать свой материал/);
}

for (const [plan,closing] of [['work','reassure'],['home','reassure'],['none','reassure'],['work','uncertainty'],['none','uncertainty']]) {
  const M2 = session('M2',{'M2-06':plan,'M2-07':closing}).state;
  const {lines} = session('M3',{},{M2});
  const earlier = lines['M3-00A'].some(t=>t.includes('меня поймут'));
  assert.equal(earlier,plan!=='none' && closing==='reassure');
  assert.equal(lines['M3-05'].some(t=>t.includes('в начале говорили')),earlier);
  assert.equal(lines['M3-05'].some(t=>t.startsWith('Вы в прошлый раз сказали:')),plan==='none' && closing==='reassure');
}

const antonSupport = session('A1',{'A1-01':'support_now','A1-04':'respect','A1-05':'support','A1-05R':'correct'});
const wellbeing = antonSupport.lines['A1-01'];
const riskQuestion = wellbeing.findIndex(t=>t.includes('мысли о самоубийстве'));
const moodQuestion = wellbeing.findIndex(t=>t.includes('обычно настроение'));
assert.ok(moodQuestion >= 0 && riskQuestion > moodQuestion);
assert.match(wellbeing[riskQuestion+1],/^Нет, таких мыслей не было/);
assert.match(wellbeing.at(-1),/О Кирилле/);
assert.match(antonSupport.lines['A1-05R'].at(-2),/яснее от этого не стало/);
assert.match(antonSupport.lines['A1-05R'].at(-1),/сбивает с толку/);
const hasRiskAnswer = visit => visit.game.notebook.some(n=>n.source==='A1-01/support_now' && n.text.includes('таких мыслей не было'));
assert.ok(hasRiskAnswer(antonSupport));
assert.equal(hasRiskAnswer(session('A1',{'A1-01':'boundary'})),false);
assert.match(repairedAdvice.lines['A2-05C'].at(-2),/он сам решит/);
assert.match(repairedAdvice.lines['A2-05C'].at(-1),/ничего не требовать в ответ/);

// A course objection carried into M3 recalls the actual suggestion. The therapist answers
// before asking about the week, even when the new episode concerns a different person.
const marinaObjections = [
  ['values','M2-04','values','work',/ставить отдых на первое место/,/решать сами/,/отдых на первое место/],
  ['scaling','M2-04','scale','none',/дошла ли я до пяти/,/Отчитываться за пятёрку/,/за пятёрку/],
  ['exceptions','M2-04','exceptions','work',/коллеге я смогла сказать/,/начальнику вам труднее/,/часть таблицы/],
  ['ambivalence','M2-X3','ambivalence','home',/ради новых пособий/,/подмену с новым проектом/,/новыми пособиями/],
  ['episodes','M2-X2','episodes','work',/ответить начальнику так же, как коллеге/,/надо было узнать/,/ответить начальнику так же/],
  ['observation','M2-02','observation','none',/я услышала упрёк/,/сами услышали его вопрос/,/упрёк в вопросе Ильи/]
];
for (const [course,gate,pick,plan,concern,reply,note] of marinaObjections) {
  const M2 = session('M2',{[gate]:pick,['M2-T-'+pick]:'direct',['M2-R-'+course]:'continue','M2-06':plan},{},[course]).state;
  assert.ok(M2.course_unresolved);
  const {lines,game} = session('M3',{},{M2});
  const recorded = game.notebook.filter(n=>n.source==='M3-00A');
  assert.match(recorded.at(-1).text,note);
  assert.ok(recorded.every(n=>!n.text.includes('осталось без ответа')));
  assert.match(lines['M3-00A'].at(-2),concern);
  assert.match(lines['M3-00A'].at(-1),reply);
  const next = {work:/начальник/,home:/ужином/,none:/расписание/};
  assert.match(lines['M3-01'][0],next[plan]);
}

// Keep the earlier, still-open issue distinct from a later suggestion that was withdrawn.
for (const review of ['check','continue']) {
  const M2 = session('M2',{'M2-X3':'ambivalence','M2-T-ambivalence':'direct','M2-R-ambivalence':'continue',
    'M2-04':'values','M2-T-values':'direct','M2-R-values':review},{},['ambivalence','values']).state;
  const opening = session('M3',{},{M2}).lines['M3-00A'];
  assert.equal(opening.some(t=>t.includes('ставить отдых на первое место')),review==='continue');
  assert.equal(opening.some(t=>t.includes('ради новых пособий')),review==='check');
}
const m2Repaired = session('M2',{'M2-04':'values','M2-T-values':'direct','M2-R-values':'check'},{},['values']).state;
assert.match(session('M3',{},{M2:m2Repaired}).lines['M3-00A'].at(-1),/остановились и разобрались/);

// Buying the course or comparing an earlier call is insufficient. Anton has to rehearse both answers.
for (const earlyComparison of [false,true]) {
  const early = earlyComparison ? {'A3-13':'episodes','A3-13E':'expect'} : {'A3-13':'name'};
  for (const late of ['episodes','logistics']) {
    const {lines,state} = session('A3',{...early,'A3-17':late},{},['episodes']);
    assert.equal(state.separate_answers,late==='episodes');
    if (late==='episodes') {
      assert.match(lines['A3-17'].at(-1),earlyComparison ? /про концерт мне жаль/ : /Я бы с радостью/);
      assert.match(lines['A3-18'][0],/уже подобрали слова/);
      assert.match(lines['A3-18'][1],/Про смену я ему сегодня скажу.*Боюсь, опять начну оправдываться/);
    } else {
      assert.match(lines['A3-18'][0],/Что из этого вы готовы сказать/);
      assert.match(lines['A3-18'][1],/Я бы начал так/);
    }
  }
}
