import assert from 'node:assert/strict';
import { DATA, apply, choices, currentScreen, dialogueReference, fresh, migrate, validSave, visibleChoices } from '../dist/engine.js';

function runMeeting(save, picks = {}, visit = () => {}) {
  save = apply(save, {type:'start'});
  while (save.active) {
    const {node, phase, options} = save.active;
    visit(save);
    if (phase === 'choice') {
      const id = picks[node] ?? options[0];
      assert.ok(options.includes(id), node + '/' + id);
      save = apply(save, {type:'choose', id});
    } else {
      assert.ok(currentScreen(save)?.text);
      assert.doesNotMatch(dialogueReference(save), /экран/);
      save = apply(save, {type:'next'});
    }
  }
  return save;
}

// Earn the pre-M2 budget through the same entry points as a player.
let lobby = apply(fresh(), {type:'setup', name:'Тест', gender:'female'});
for (const page of ['library','notebook']) {
  lobby = apply(lobby, {type:'tutorialVisit', page});
  lobby = apply(lobby, {type:'tutorialNext'});
}
for (let i = 0; i < 3; i++) lobby = apply(runMeeting(lobby), {type:'dismissReceipt'});
assert.equal(lobby.balance, 3000);

for (let mask = 0; mask < 2 ** DATA.courses.length; mask++) {
  const basket = DATA.courses.filter((_, i) => mask & (1 << i));
  if (basket.reduce((total, course) => total + course.price, 0) > lobby.balance) continue;
  const ready = basket.reduce((s, course) => apply(s, {type:'buy', id:course.id}), lobby);
  const available = new Set();
  const locked = new Set();
  runMeeting(ready, {}, save => {
    const shown = visibleChoices(save);
    assert.deepEqual(shown.filter(row => !row.locked).map(row => row.choice), choices(save));
    for (const row of shown) {
      if (row.locked) {
        assert.ok(row.course);
        assert.throws(() => apply(save, {type:'choose', id:row.choice.id}), /недоступен/);
        locked.add(row.course.id);
      } else if (row.course) {
        available.add(row.course.id);
      }
    }
    if (save.active.node === 'M2-04' && save.active.phase === 'choice' &&
        basket.length === 2 && save.courses.includes('values') && save.courses.includes('scaling')) {
      assert.deepEqual(new Set(shown.slice(0,2).map(row=>row.choice.id)), new Set(['base','body']));
      assert.deepEqual(new Map(shown.slice(2).map(row=>[row.choice.id,row.locked])),
        new Map([['values',false],['exceptions',true],['scale',false]]));
      const layout = s => visibleChoices(s).map(row => row.choice.id);
      const roundTrip = s => migrate(JSON.parse(JSON.stringify(s)));
      assert.deepEqual(layout(roundTrip(save)), layout(save));
      assert.deepEqual(layout(apply(save, {type:'settings', large:true})), layout(save));
      const legacy = structuredClone(save);
      delete legacy.comparison;
      assert.deepEqual(layout(roundTrip(legacy)), layout(legacy));

      const ordinaryOrders = new Set(), skillOrders = new Set();
      for (let i = 0; i < 96; i++) {
        const run = '00000000-0000-4000-8000-' + i.toString(16).padStart(12,'0');
        const order = layout({...save, comparison:{...save.comparison, run}});
        ordinaryOrders.add(order.slice(0,2).join('/'));
        skillOrders.add(order.slice(2).join('/'));
      }
      assert.equal(ordinaryOrders.size, 2);
      assert.equal(skillOrders.size, 6);
    }
    if (save.active.node === 'M2-X3') {
      assert.ok(!shown.some(row => row.choice.id === 'what_friend_knew'));
    }
  });
  assert.deepEqual(available, new Set(basket.map(c => c.id)));
  assert.deepEqual(locked, new Set(DATA.courses.filter(c => !basket.includes(c)).map(c => c.id)));
}

const cases = [
  ['observation','M2-02','ilya_question_known','M2-X4','ilya'],
  ['episodes','M2-X2','workload_spoken','M2-X3','what_friend_knew'],
  ['ambivalence','M2-X3','wanted_project_known','M2-X4','wanted_work']
];
for (const [course, node, fact, later, followup] of cases) {
  const ready = apply(lobby, {type:'buy', id:course});
  for (const approach of ['ask','direct']) for (const review of ['check','continue','ask']) {
    const picks = {[node]:course, ['M2-T-'+course]:approach, ['M2-R-'+course]:review};
    if (approach === 'ask') picks[later] = followup;
    let offered = false;
    const finished = runMeeting(ready, picks, save => {
      if (save.active.phase !== 'choice') return;
      if (save.active.node === node) {
        const old = structuredClone(save);
        old.active.options = old.active.options.filter(id => id !== course);
        const restored = migrate(old);
        assert.ok(choices(restored).some(c => c.id === course));
        assert.deepEqual(restored.active.decisions, old.active.decisions);
      }
      if (save.active.node === 'M2-R-'+course) assert.deepEqual(save.active.options,['check','continue','ask']);
      if (save.active.node === later) offered = save.active.options.includes(followup);
    });
    const state = finished.history.M2;
    assert.equal(offered, approach === 'ask');
    assert.equal(state[fact], offered);
    assert.equal(state.course_misstep, approach === 'direct');
    assert.equal(state.course_repaired, approach === 'direct' && review === 'check');
    assert.equal(state.course_unresolved, approach === 'direct' && review !== 'check');
    assert.ok(finished.notebook.some(n => n.source === 'M2-T-'+course+'/'+approach));
    assert.equal(finished.notebook.some(n => n.source === later+'/'+followup), offered);
    assert.ok(validSave(finished));
  }
}
const twoCourses = apply(apply(lobby, {type:'buy', id:'scaling'}), {type:'buy', id:'episodes'});
const mixed = runMeeting(twoCourses, {'M2-X2':'episodes','M2-T-episodes':'direct','M2-R-episodes':'continue','M2-04':'scale','M2-T-scale':'direct','M2-R-scaling':'check'});
assert.equal(mixed.history.M2.course_repaired, true);
assert.equal(mixed.history.M2.course_unresolved, true);
console.log('M2: all affordable course combinations, conditional choices, unique follow-ups, notebook, objections, repairs and legacy choice screens passed.');
