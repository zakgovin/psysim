import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DATA, apply, choices, fresh, migrate} from '../dist/engine.js';

const [fixture] = JSON.parse(readFileSync(new URL('./fixtures.json',import.meta.url)));
function start(meeting, history = {}) {
  const game = apply(fresh(),{type:'setup',name:'Тест',gender:'female'});
  game.tutorial.stage = 'done';
  game.completed = DATA.order.slice(0, DATA.order.indexOf(meeting));
  game.history = Object.fromEntries(game.completed.map((id,index) => [id,history[id] ?? fixture.stages[index].state]));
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
const answered = runFrom(endA1,'leave').history.A1;
const deferred = runFrom(endA1,'defer_call').history.A1;
assert.equal(answered.boundary,'clear');
assert.equal(deferred.boundary,'deferred');
const answeredA2 = start('A2',{A1:answered});
const deferredA2 = start('A2',{A1:deferred});
const asksAboutOlga = game => game.active.queue.some(line => line.when?.a1_boundary === 'deferred');
assert.equal(asksAboutOlga(answeredA2),false);
assert.equal(asksAboutOlga(deferredA2),true);
const atGate = walk(deferredA2,{},'A2-01B');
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
const vera = walk(start('V3'),{},'V3-04');
for (const [id,expected] of [['leave',true],['consider_leaving',false]]) {
  let selected = apply(vera,{type:'choose',id});
  while (selected.active.node === 'V3-04') selected = apply(selected,{type:'next'});
  assert.equal(selected.active.state.plan === 'imposed_leave',expected);
}
console.log('Intent, notebook, migrated checkpoints and carried agreements verified for all three clients.');
