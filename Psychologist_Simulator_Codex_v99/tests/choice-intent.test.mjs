import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DATA, apply, choices, fresh, migrate} from '../dist/engine.js';

const fixtures = JSON.parse(readFileSync(new URL('./fixtures.json',import.meta.url)));
const [fixture] = fixtures;
function start(meeting, history = {}, courses = []) {
  const game = apply(fresh(),{type:'setup',name:'Тест',gender:'female'});
  game.tutorial.stage = 'done';
  game.completed = DATA.order.slice(0, DATA.order.indexOf(meeting));
  game.history = Object.fromEntries(game.completed.map((id,index) => [id,history[id] ?? fixture.stages[index].state]));
  game.courses = courses;
  return apply(game,{type:'start'});
}
function walk(game, decisions = {}, until) {
  while (game.active) {
    const {node,phase,options} = game.active;
    if (phase === 'choice' && node === until) return game;
    const action = phase === 'choice' ? {type:'choose',id:decisions[node] ?? options[0]} : {type:'next'};
    game = apply(game,action);
  }
  assert.equal(until,undefined,'Missed '+until);
  return game;
}
function runFrom(game, id, decisions = {}) {
  return walk(apply(game,{type:'choose',id}),decisions);
}
function notebookHas(game, source) {
  return game.notebook.some(note => note.source === source);
}

// The answer about Olga is heard only when the player actually gives it.
const endA1 = walk(start('A1'), {'A1-01':'defer','A1-04':'meaning','A1-08':'separate','A1-09':'none'}, 'A1-12');
assert.match(choices(endA1).find(c => c.id === 'leave').label,/звонок Ольге/);
const answeredGame=runFrom(endA1,'leave'),deferredGame=runFrom(endA1,'defer_call');
const answered=answeredGame.history.A1,deferred=deferredGame.history.A1;
assert.match(answeredGame.notebook.find(n=>n.source==='A1-12/leave').text,/связываться с Ольгой не будет/);
assert.equal(notebookHas(deferredGame,'A1-12/leave'),false);
assert.match(deferredGame.notebook.find(n=>n.source==='A1-12/defer_call').text,/оставили до следующей/);
const oldNotebook=structuredClone(answeredGame);
const oldEntry=oldNotebook.notebook.find(n=>n.source==='A1-12/leave');
oldEntry.source='A1-12';
oldEntry.text='Вопрос Антона о контакте психолога с Ольгой остался открытым.';
const restored=migrate(oldNotebook);
assert.equal(restored.notebook.filter(n=>n.source==='A1-12/leave').length,1);
assert.deepEqual(migrate(restored).notebook,restored.notebook);
assert.equal(answered.boundary,'clear');
assert.equal(deferred.boundary,'deferred');
const answeredA2 = start('A2',{A1:answered});
const deferredA2 = start('A2',{A1:deferred});
const asksAboutOlga = game => game.active.queue.some(line => line.when?.a1_boundary === 'deferred');
assert.equal(asksAboutOlga(answeredA2),false);
assert.equal(asksAboutOlga(deferredA2),true);
const atGate = walk(deferredA2,{},'A2-01B');
const questionPostponed=runFrom(atGate,'later').history.A2;
const concertStart=start('A3',{A1:deferred,A2:questionPostponed});
const lateQuestion=walk(concertStart,{'A3-11B':'defer'},'A3-21');
assert.ok(choices(lateQuestion).some(c=>c.id==='invitation'));
const reply=apply(lateQuestion,{type:'choose',id:'invitation'});
assert.match(reply.active.queue[0].text,/Я не буду ей звонить/);
const concertEnd=walk(reply);
assert.equal(concertEnd.history.A3.boundary_clear,true);
assert.ok(notebookHas(concertEnd,'A3-21/invitation'));
const earlierAnswer=walk(concertStart,{'A3-11B':'clarify'},'A3-21');
assert.ok(!choices(earlierAnswer).some(c=>c.id==='invitation'));
const oldAtGate = structuredClone(atGate);
delete oldAtGate.choiceRevision;
for (const item of [oldAtGate,...oldAtGate.sceneCheckpoints]) item.history.A1.closing = 'leave';
const migratedGate = migrate(oldAtGate);
assert.equal(migratedGate.active.node,'A2-02');
assert.equal(migratedGate.history.A1.boundary,'clear');
assert.ok(migratedGate.sceneCheckpoints.every(cp => cp.active.node !== 'A2-01B'));

// An expectation voiced by Anton is not a recommendation made by the psychologist.
const atStrategy = walk(answeredA2,{'A2-02':'words','A2-03':'apology'},'A2-05');
const wish = runFrom(atStrategy,'rules');
const exchange = runFrom(atStrategy,'contact',{'A2-05C':'exchange'});
for (const [end,advised] of [[wish,false],[exchange,true]]) {
  assert.equal(end.history.A2.apology_wanted,true);
  assert.equal(end.history.A2.conditional_apology,advised);
  assert.equal(notebookHas(end,'A2-05C/exchange'),advised);
  const legacy = structuredClone(end);
  delete legacy.choiceRevision;
  delete legacy.history.A2.apology_wanted;
  legacy.history.A2.conditional_apology = true;
  assert.equal(migrate(legacy).history.A2.conditional_apology,advised);
  if (legacy.comparison) delete legacy.comparison.meetings.A2;
  assert.equal(migrate(legacy).history.A2.conditional_apology,advised);
  const concert = walk(start('A3',{A1:answered,A2:end.history.A2}),{},'A3-15');
  assert.equal(concert.active.state.apology_open,advised);
  assert.equal(concert.active.options.includes('reconsider'),advised);
  assert.equal(concert.active.options.includes('his_apology'),!advised);
  const replay = apply(concert,{type:'choose',id:advised?'reconsider':'his_apology'});
  if (advised) assert.match(replay.active.queue[0].text,/взаимных извинениях/);
  else assert.doesNotMatch(replay.active.queue[0].text,/Я зря/);
}

const marina = walk(start('M1'),{'M1-08':'schedule','M1-10':'log','M1-11L':'keep','M1-12':'respond'},'M1-13R');
for (const [id,task] of [['no_task','none'],['optional','observe']]) {
  const end = runFrom(marina,id);
  assert.equal(end.history.M1.task,task);
  assert.equal(notebookHas(end,'M1-13R/'+id),true);
  assert.equal(start('M2',end.history).active.state.m1_task,task);
}
// A question about the vacancy can be voiced before Vera decides whether to leave.
for (const [earlier,plan,expected] of [
  ['information','consider_leaving','в другой редакции ответят на мой вопрос про работу с авторами'],
  ['rule','not_ready','с кем хочу поговорить сначала'],
  ['rule','current','что скажет моя руководительница'],
  ['information','vacancy','что мне ответят в другой редакции']
]) {
  const path={'V3-01':'facts','V3-01B':earlier,'V3-03':'base','V3-04':plan,'V3-04A':'day','V3-05':'check'};
  let game=walk(start('V3'),path,'V3-04A');
  game=apply(game,{type:'choose',id:'day'});
  while (game.active.node==='V3-04A') game=apply(game,{type:'next'});
  const words=game.active.queue.map(line=>line.text).join(' ');
  assert.equal(words.includes('Тот вопрос про авторов'),earlier==='information');
  game=walk(game,path,'V3-06');
  assert.ok(game.active.context.text.includes(expected),game.active.context.text);
}
const vera = walk(start('V3'),{},'V3-04');
// The same scaling exercise either refines the list from V2 or starts a first question.
for (const [seed,hasList] of [[1,false],[47,true]]) {
  const {stages} = fixtures.find(campaign => campaign.seed === seed);
  const history = Object.fromEntries(stages.slice(0,8).map(stage => [stage.meeting,stage.state]));
  const meeting = start('V3',history,stages.flatMap(stage => stage.purchases));
  const exercise = walk(meeting,stages[8].picks,'V3-03S');
  const step = apply(exercise,{type:'choose',id:'step'});
  const dialogue = step.active.queue.map(line => line.text).join(' ');
  assert.match(dialogue,hasList ? /страницу со списком/ : /записывает первый вопрос/);
  assert.doesNotMatch(dialogue,hasList ? /записывает первый вопрос/ : /страницу со списком/);
  const end = walk(step,stages[8].picks);
  const notes = end.notebook.filter(note => note.source === 'V3-03S/step');
  assert.equal(notes.length,1);
  assert.match(notes[0].text,hasList ? /уточнила записанный вопрос/ : /записала вопрос/);
}
for (const [id,expected] of [['leave',true],['consider_leaving',false]]) {
  let selected = apply(vera,{type:'choose',id});
  while (selected.active.node === 'V3-04') selected = apply(selected,{type:'next'});
  assert.equal(selected.active.state.plan === 'imposed_leave',expected);
}
function enterNode(game, node, decisions = {}) {
  while (game.active && game.active.node !== node) {
    const active = game.active;
    const action = active.phase === 'choice'
      ? {type:'choose', id:decisions[active.node] ?? active.options[0]}
      : {type:'next'};
    game = apply(game,action);
  }
  assert.equal(game.active?.node,node);
  return game;
}

// Marina can disclose automatic agreement with or without a prior daily log.
for (const [seed, disclosure, dailyLog] of [[57,true,true],[37,true,false],[3,false,false]]) {
  const {stages} = fixtures.find(run => run.seed === seed);
  const history = Object.fromEntries(stages.slice(0,6).map(s => [s.meeting,s.state]));
  const meeting = enterNode(start('M3',history),'M3-00A',{'M3-00D':'discuss'});
  const lines = meeting.active.queue;
  const signal = lines.findIndex(line => line.text.includes('и зачем я согласилась'));
  assert.equal(signal >= 0,disclosure);
  assert.equal(lines.some(line => line.text.includes('записывать дела каждый день')),dailyLog);
  assert.equal(lines.some(line => line.text.includes('я дам вам время')),disclosure);
  if (disclosure) {
    assert.deepEqual(lines.slice(signal+1,signal+4).map(line => line.speaker),['Психолог','Марина','Психолог']);
    assert.match(lines[signal+1].text,dailyLog ? /записывать дела/ : /удобнее отвечать/);
  }
}

// Each concern deferred by Vera has a specific closing promise and is resumed in V3.
for (const [flag,topic,anchor] of [
  ['emotion_misread','emotion',/замолчали/],
  ['comparison_flattened','comparison',/работы над текстом/],
  ['pressure','pressure',/тороплю вас/],
  ['values_imposed','values',/занять эту должность/],
  ['exception_mismatch','exception',/текст для другой редакции/],
  ['metric_pressure','number',/восьми баллов/],
  ['intellectual_pressure','explanations',/объяснения за отговорки/],
  ['closing_deferred','sending',/отправленного отклика/]
]) {
  const V1 = {...DATA.state_defaults_by_meeting.V1,[flag]:true};
  for (const ending of ['retain','withdraw']) {
    const decisions = {'V2-01':'move','V2-03':'interpret','V2-07':ending};
    const last = enterNode(start('V2',{V1}),'V2-09',decisions);
    const lines = last.active.queue;
    assert.equal(last.active.state.pending_topic,topic);
    assert.match(lines[0].text,anchor);
    assert.equal(lines.some(line => line.text.includes('о руководительнице тоже')),ending === 'retain');
    const end = walk(last);
    const next = enterNode(start('V3',end.history),'V3-00R');
    assert.ok(next.active.queue.some(line => line.when?.v2_pending_topic === topic),topic);
  }
}
console.log('Intent, notebook, migrated checkpoints and carried agreements verified for all three clients.');

// A player who reloads in the middle of an unrepaired ending keeps the same turn.
// The stored checkpoint must also use the current line when the scene is replayed.
const lastChoice = walk(start('V3'),{'V3-04':'leave'},'V3-07');
let goodbye = apply(lastChoice,{type:'choose',id:'record'});
while (goodbye.active.node !== 'V3-07I' || goodbye.active.index !== 3) {
  goodbye = apply(goodbye,{type:'next'});
}
const previousGoodbye = structuredClone(goodbye);
previousGoodbye.choiceRevision = 1;
for (const active of [previousGoodbye.active, previousGoodbye.sceneCheckpoints.at(-1).active]) {
  active.queue[3].text = 'Да, я {{поторопился|поторопилась}} с выводом про уход.';
}
assert.deepEqual(migrate(previousGoodbye),goodbye);

// Older campaigns share the everyday_loss flag. Only the specific memory of the shoes
// has a corresponding notebook entry, including when the game resumes between meetings.
for (const pick of ['stay','own']) {
  const old = walk(start('A1'),{'A1-05':'experience','A1-07':pick});
  old.choiceRevision = 2;
  delete old.history.A1.home_evening_recalled;
  const resumed = migrate(old);
  assert.equal(resumed.history.A1.home_evening_recalled,pick === 'stay');
  assert.deepEqual(migrate(resumed),resumed);
}

// Retracting the judgement about Olga does not retract other promises or erase prior decisions.
const sided = walk(start('A1'),{'A1-04':'respect','A1-05':'support','A1-05R':'double',
  'A1-09':'demand','A1-10':'push','A1-11':'promise','A1-12':'leave'}).history.A1;
const backed = walk(start('A2',{A1:sided}),{'A2-01E':'retain','A2-01G':'keep'}).history.A2;
const pressureEnd = walk(start('A3',{A1:sided,A2:backed}),{
  'A3-01':'leave','A3-02':'retain','A3-12':'stay','A3-16':'hope'
},'A3-21');
assert.ok(choices(pressureEnd).some(c=>c.id==='withdraw_opinion'));
const oldGate = structuredClone(pressureEnd);
oldGate.choiceRevision = 3;
oldGate.active.options = oldGate.active.options.filter(id=>id!=='withdraw_opinion');
const resumedGate = migrate(oldGate);
assert.deepEqual(resumedGate.active.options,pressureEnd.active.options);
assert.deepEqual(resumedGate.active.decisions,pressureEnd.active.decisions);
const stoodBy = runFrom(pressureEnd,'hear_concern');
const withdrew = runFrom(pressureEnd,'withdraw_opinion');
assert.equal(stoodBy.history.A3.ethics_open,true);
assert.equal(withdrew.history.A3.ethics_open,false);
assert.equal(withdrew.history.A3.pressure_open,stoodBy.history.A3.pressure_open);
assert.equal(withdrew.history.A3.guarantee_open,stoodBy.history.A3.guarantee_open);
assert.deepEqual(withdrew.history.A2,backed);
assert.ok(notebookHas(withdrew,'A3-21/withdraw_opinion'));
assert.ok(!notebookHas(stoodBy,'A3-21/withdraw_opinion'));
const resolved = walk(start('A2',{A1:sided}),{'A2-01E':'withdraw'}).history.A2;
const clearEnd = walk(start('A3',{A1:sided,A2:resolved}),{},'A3-21');
assert.ok(!choices(clearEnd).some(c=>c.id==='withdraw_opinion'));

// When a player resumes at the old end of Anton's exchange, he still gets to answer the new question.
const priorSupport = apply(walk(start('A1'),{},'A1-01'),{type:'choose',id:'support_now'});
priorSupport.choiceRevision = 5;
priorSupport.active.queue.splice(5,5,{speaker:'Психолог',text:'С братом вам бывает полегче. О чём вам сегодня важнее поговорить?'});
priorSupport.active.index = priorSupport.active.queue.length-1;
let support = migrate(priorSupport);
assert.match(support.active.queue[support.active.index].text,/настроение/);
while (support.active.node === 'A1-01') {
  assert.ok(!notebookHas(support,'A1-01/support_now'));
  support = apply(support,{type:'next'});
}
assert.ok(support.notebook.some(n=>n.source==='A1-01/support_now' && n.text.includes('таких мыслей не было')));

// Old checkpoints on either side of the rule discussion remember only what had happened by then.
const obstacle = walk(start('M1'),{'M1-06':'rule','M1-06R':'obstacle'},'M1-10');
obstacle.choiceRevision = 5;
for (const snapshot of [obstacle,...obstacle.sceneCheckpoints]) delete snapshot.active.state.terms_suggested;
const resumedObstacle = migrate(obstacle);
assert.equal(resumedObstacle.sceneCheckpoints.find(c=>c.active.node==='M1-06').active.state.terms_suggested,false);
assert.equal(resumedObstacle.active.state.early_rule,false);
assert.match(choices(resumedObstacle).find(c=>c.id==='terms').label,/Вернуться к идее/);

// A revision-six save may already be displaying Marina's former objection with its notebook entry queued.
const M2WithAdvice = walk(start('M2',{},['values']),{'M2-04':'values','M2-T-values':'direct','M2-R-values':'continue'}).history.M2;
const opening = enterNode(start('M3',{M2:M2WithAdvice}),'M3-00A');
const oldOpening = structuredClone(opening);
oldOpening.choiceRevision = 6;
for (const snapshot of [oldOpening,oldOpening.sceneCheckpoints.at(-1)]) {
  const active = snapshot.active;
  active.queue.splice(-2,2,{speaker:'Марина',text:'Не хочу, чтобы способ стал ещё одним правилом.'});
  active.queuedNotes[active.queuedNotes.length-1] = 'Возражение Марины осталось без ответа.';
}
oldOpening.active.index = oldOpening.active.queue.length-1;
let resumed = migrate(oldOpening);
assert.deepEqual(resumed.sceneCheckpoints.at(-1),opening.sceneCheckpoints.at(-1));
assert.match(resumed.active.queue[resumed.active.index].text,/отдых на первое место/);
resumed = apply(resumed,{type:'next'});
assert.equal(resumed.active.queue[resumed.active.index].speaker,'Психолог');
assert.ok(!notebookHas(resumed,'M3-00A'));
resumed = apply(resumed,{type:'next'});
assert.ok(resumed.notebook.some(n=>n.source==='M3-00A' && n.text.includes('ставить отдых на первое место')));
assert.ok(resumed.notebook.every(n=>n.text!=='Возражение Марины осталось без ответа.'));
