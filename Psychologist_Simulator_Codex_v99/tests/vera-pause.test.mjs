import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DATA, apply, fresh, groupReplies, migrate, visibleChoices} from '../dist/engine.js';

const [fixture] = JSON.parse(readFileSync(new URL('./fixtures.json',import.meta.url)));
const lobby = apply(fresh(),{type:'setup', name:'Тест', gender:'female'});
lobby.tutorial.stage = 'done';
lobby.completed = DATA.order.slice(0,8);
lobby.history = Object.fromEntries(fixture.stages.slice(0,8).map(stage => [stage.meeting,stage.state]));
lobby.balance = 8000;

function nextMenu(save) {
  while (save.active.phase !== 'choice') save = apply(save,{type:'next'});
  return save;
}
function reply(save, id) {
  return nextMenu(apply(save,{type:'choose',id}));
}
function veraAtPause(courses, disclosure = 'ack') {
  let save = lobby;
  for (const id of courses) save = apply(save,{type:'buy',id});
  save = nextMenu(apply(save,{type:'start'}));
  while (save.active.node !== 'V3-02') save = reply(save,save.active.options[0]);
  return reply(save,disclosure);
}

for (const courses of [
  [], ['scaling'], ['exceptions'], ['observation'],
  ['scaling','exceptions'], ['scaling','observation'], ['exceptions','observation'],
  ['observation','scaling','exceptions','values']
]) {
  const menu = veraAtPause(courses);
  for (let i=0; i<24; i++) {
    const run = '00000000-0000-4000-8000-'+i.toString(16).padStart(12,'0');
    const options = visibleChoices({...menu,comparison:{...menu.comparison,run}});
    const {available,locked} = groupReplies(options);
    assert.deepEqual(available,options.filter(row => !row.locked));
    assert.deepEqual(locked,options.filter(row => row.locked));
    assert.deepEqual(available.slice(0,3).map(row => row.choice.id).sort(),['base','pause','resources']);
    assert.deepEqual(available.slice(3).map(row => row.course.id).sort(),courses.filter(id=>id!=='values').sort());
  }
  const paused = reply(menu,'pause');
  assert.equal(paused.active.node,courses.includes('observation') ? 'V3-03P' : 'V3-04');
  const direction = paused.active.node === 'V3-04' ? paused : reply(paused,'continue');
  const {available} = groupReplies(visibleChoices(direction));
  assert.ok(available.length>3);
  assert.deepEqual(available.map(row=>row.choice.id).sort(),[...direction.active.options].sort());
}

for (const disclosure of ['ack','move']) {
  const menu = veraAtPause(['observation'],disclosure);
  const direct = reply(menu,'observation');
  const paused = reply(menu,'pause');
  assert.match(paused.active.context.text,/перед кем оправдываться/);
  const resumed = migrate(JSON.parse(JSON.stringify(paused)));
  assert.deepEqual(resumed.active.options,paused.active.options);
  const continued = reply(resumed,'continue');
  assert.equal(continued.active.node,'V3-04');
  assert.equal(continued.active.state.method,'pause');
  assert.ok(!continued.notebook.some(note => note.source === 'V3-03O'));
  const observed = reply(resumed,'observation');
  for (const route of [direct,observed]) {
    assert.equal(route.active.node,'V3-03O');
    assert.equal(route.active.state.method,'observation');
    const following = reply(route,'check');
    assert.ok(following.notebook.some(note => note.source === 'V3-03O/check'));
  }
}
