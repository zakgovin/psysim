import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {DATA, apply, fresh, migrate, currentScreen} from '../dist/engine.js';
import {characterFor} from '../dist/characters.js';

const histories = JSON.parse(readFileSync(new URL('./fixtures.json', import.meta.url)));
const routes = [
  {plan:'speak', topic:'move', method:'scale', use:'step', direction:'staged_contact', end:'07V'},
  {plan:'scope', topic:'ack', method:'exceptions', use:'transfer', direction:'bounded_example', end:'07V'},
  {plan:'none', topic:'move', method:'observation', use:'compare', direction:'own_terms', end:'07C'},
  {plan:'scope', topic:'ack', method:'base', direction:'leave', closing:'take_back', end:'07N'},
  {plan:'speak', topic:'move', method:'scale', use:'target', review:'continue', direction:'leave', end:'07I'},
  {plan:'none', topic:'ack', method:'observation', use:'name', review:'check', direction:'not_ready', end:'07N'}
];
for (const route of routes) {
  const history = histories.find(f => f.stages.find(s => s.meeting === 'V2').state.plan === route.plan).stages;
  let save = apply(fresh(), {type:'setup', name:'Тест', gender:'female'});
  save.tutorial.stage = 'done';
  save.completed = DATA.order.slice(0,8);
  save.balance = 8000;
  save.history = Object.fromEntries(history.slice(0,8).map(s => [s.meeting,s.state]));
  if (route.use) save = apply(save,{type:'buy', id:route.method === 'scale' ? 'scaling' : route.method});
  save = apply(save,{type:'start'});
  const balance = save.balance;
  const path = {
    'V3-01':'motive', 'V3-01A':'practical', 'V3-02':route.topic,
    'V3-03':route.method, 'V3-03S':route.use, 'V3-03E':route.use, 'V3-03O':route.use,
    'V3-R-S':route.review, 'V3-R-O':route.review, 'V3-04':route.direction,
    'V3-04B':'criterion', 'V3-07':'next'
  };
  const endings = [], looks = new Set();
  while (save.active) {
    const a = save.active, line = currentScreen(save), pose = characterFor(a);
    if (pose) {
      assert.ok(existsSync(new URL('../dist/client/'+pose.src,import.meta.url)));
      looks.add(pose.look);
    }
    if (a.node === 'V3-01' && a.phase === 'lines') {
      assert.equal(a.queue.length,2);
      assert.ok(a.queue.every(l => l.when.v2_plan === route.plan));
      if (a.state.v2_strain && !a.state.v2_expectation_open) {
        assert.equal(a.context.speaker,'Вера');
        const courseReplies = {episodes:/выступить сама/, values:/ответить на вопросы/, ambivalence:/соглашаюсь на дату/};
        const courseReply = a.state.v2_course_unresolved && courseReplies[a.state.v2_method_problem];
        const discussed = courseReply || (a.state.v2_blame_retained ? /поручила/ :
          a.state.v2_method_repair_requested ? null : /тишине/);
        const openingNote = save.notebook.some(note => note.source === 'V3-00R');
        if (discussed) assert.match(a.context.text, discussed);
        assert.equal(openingNote, Boolean(discussed));
      }
    }
    if (a.node === 'V3-01A') {
      if (a.phase === 'lines' && a.index < 2) assert.notEqual(pose.look,'reading-draft');
      else assert.equal(pose.look,'reading-draft');
    }
    if (a.node === 'V3-01B') assert.notEqual(pose.look,'reading-draft');
    if (a.node === 'V3-02' && a.phase === 'lines') assert.doesNotMatch(line.text,/завидую|как ухожу/);
    if (a.node === 'V3-04B' && a.phase === 'dialogue' && a.index > 0) assert.equal(pose.look,'writing');
    if (a.node === 'V3-05') assert.notEqual(pose.look,'writing');
    if (a.node === 'V3-06' && a.phase === 'choice') {
      assert.equal(a.options.includes('working_fit'), !a.state.v2_method_repair_requested);
      path[a.node] = route.closing ?? (a.options.includes('working_fit') ? 'working_fit' : a.options.includes('ask') ? 'ask' : 'choice');
      const legacy = structuredClone(save);
      delete legacy.active.contentRevision;
      legacy.active.options = legacy.active.options.filter(id => id !== 'take_back');
      const restored = migrate(legacy);
      assert.deepEqual(restored.active.options,a.options);
      assert.deepEqual(migrate(restored),restored);
    }
    if (/^V3-07[CVNI]$/.test(a.node) && a.index === 0) endings.push(a.node);
    if (a.node === 'V3-END') assert.equal(pose,null);
    save = apply(save,a.phase === 'choice' ? {type:'choose',id:path[a.node] ?? a.options[0]} : {type:'next'});
  }
  const result = save.history.V3;
  assert.equal(result.envy_disclosed,route.topic === 'ack');
  assert.equal(result.pressure_unrepaired,route.end === '07I');
  assert.equal(result.bias_retained,true); // The separate claim about the manager was never retracted.
  assert.equal(result.course_unresolved,route.review === 'continue');
  assert.equal(result.course_repaired,route.review === 'check');
  assert.deepEqual(endings,['V3-'+route.end]);
  assert.ok(looks.has('reading-draft') && looks.has('writing'));
  assert.equal(save.balance,balance+1000);
  assert.equal(save.notebook.some(n=>n.source==='V3-02/ack'),route.topic==='ack');
}
