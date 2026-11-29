import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DATA, apply, currentScreen, dialogueReference, fresh, migrate} from '../dist/engine.js';

const fixtures = JSON.parse(fs.readFileSync(new URL('./fixtures.json', import.meta.url)));
const changes = {
  'A2-00': {added:1, previous:'В субботу мы с Кириллом так и не увиделись.'},
  'V2-00': {added:2, previous:'Руководительница попросила подготовить важную презентацию. Представлять её будет сама — а мне нужно собрать материал и логику.'},
  'M3-00D': {added:1, previous:'Мы договорились начать с вопроса, который уже дважды отложили.'},
  'M3-00A': {added:2}, 'V3-00': {added:2}
};

function start(fixture, meeting) {
  const s = apply(fresh(), {type:'setup', name:'Тест', gender:'female'});
  s.tutorial.stage = 'done';
  s.settings.developer = true;
  s.completed = DATA.order.slice(0, DATA.order.indexOf(meeting));
  s.balance = s.completed.length * 1000;
  s.history = Object.fromEntries(s.completed.map((id,i) => [id, fixture.stages[i].state]));
  return apply(s,{type:'start'});
}

const covered = new Set();
for (const fixture of fixtures) {
  for (const meeting of DATA.order) {
    const s = start(fixture, meeting);
    const a = s.active;
    const firstSpoken = a.queue.find(l => l.speaker !== 'Ремарка');
    assert.equal(firstSpoken.speaker, 'Психолог');
    assert.match(firstSpoken.text, /Здравствуйте/);
    const change = changes[a.node];
    if (!change) continue;
    covered.add(a.node);
    const greetingIndex = a.node === 'V2-00' && a.state.v1_closing_deferred ? 2 : 1;
    assert.equal(a.queue[greetingIndex].speaker, {A:'Антон',M:'Марина',V:'Вера'}[meeting[0]]);
    assert.match(a.queue[greetingIndex].text, /Здравствуйте/);

    const legacy = structuredClone(s);
    legacy.active.queue.splice(0,change.added);
    if (meeting === 'V2') {
      delete legacy.active.contentRevision;
      if (a.state.v1_closing_deferred) {
        // Pre-greeting saves already began with the presentation and then the weekly report.
        legacy.active.queue = [{speaker:'Вера',text:change.previous}, {speaker:'Вера',text:'Отдельного задания не было.'}];
      }
    }
    if (change.previous) legacy.active.queue[0].text = change.previous;
    legacy.sceneCheckpoints.at(-1).active = structuredClone(legacy.active);
    for (let i=0; i<legacy.active.queue.length; i++) {
      legacy.active.index = i;
      const restored = migrate(legacy);
      assert.deepEqual(restored.active.queue, a.queue);
      assert.equal(restored.active.index, i===0 ? 0 : Math.min(i+change.added, a.queue.length-1));
      assert.doesNotMatch(dialogueReference(restored), /экран/);
      assert.deepEqual(migrate(restored), restored);
      if (i===1) {
        const rewind = apply(restored,{type:'resetScene', node:a.node});
        assert.deepEqual(currentScreen(rewind), firstSpoken);
        assert.deepEqual(rewind.notebook,s.notebook);
      }
    }
    if (a.node === 'M3-00D') {
      for (const id of ['discuss','defer']) {
        let next = s;
        while (next.active.phase !== 'choice') next = apply(next,{type:'next'});
        next = apply(next,{type:'choose',id});
        while (next.active.node !== 'M3-00A') next = apply(next,{type:'next'});
        assert.equal(next.active.queue.some(l=>l.text.includes('Здравствуйте')),false);
        assert.deepEqual(migrate(next).active, next.active);
      }
    }
  }
}
assert.deepEqual(covered, new Set(Object.keys(changes)));
console.log('All nine openings and legacy queues checked in 60 campaign histories, including both routes after Marina’s postponed question.');
