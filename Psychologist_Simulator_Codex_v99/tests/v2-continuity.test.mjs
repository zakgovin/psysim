import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DATA, apply, fresh, migrate, currentScreen, dialogueReference} from '../dist/engine.js';
import {characterFor, characters} from '../dist/characters.js';

const fixtures = JSON.parse(readFileSync(new URL('./fixtures.json', import.meta.url)));
const history = fixtures.find(f => f.stages[2].state.closing_deferred).stages;
const rehearsals = {speak:'сама расскажу', scope:'согласовать', none:'пока не хочу'};
const paths = [
  ['episodes','same','continue','scope','working_fit'],
  ['values','title','check','speak','withdraw'],
  ['ambivalence','push','check','none','retain'],
  ['values','content','check','limited_trial','questions'],
  ['episodes','moment','check','return_question','readiness'],
  ['ambivalence','pause','continue','bounded_pause','questions']
];
for (const [method, application, review, planChoice, closing] of paths) {
  let s = apply(fresh(), {type:'setup',name:'Проверка',gender:'female'});
  s.tutorial.stage = 'done';
  s.completed = DATA.order.slice(0,5);
  s.history = Object.fromEntries(history.slice(0,5).map(h => [h.meeting,h.state]));
  s.balance = 5000;
  s = apply(s, {type:'buy',id:DATA.courses.find(c=>c.flag==='skill_'+method).id});
  s = apply(s, {type:'start'});
  assert.deepEqual(s.active.queue.map(line=>line.speaker),['Психолог','Психолог','Вера']);
  assert.match(s.active.queue[1].text,/как поняли нашу договорённость вы/);
  assert.match(currentScreen(s).text,/договорились начать/);
  const methodKey = {episodes:'E',values:'V',ambivalence:'A'}[method];
  const blame = !['questions','readiness'].includes(closing);
  const picks = {'01':'clarify','02':blame?'personal':'terms','03':blame?'interpret':'wish','04':method,
    ['04'+methodKey]:application,['R-'+methodKey]:review,'06':planChoice,'06A':'specific','07':closing};
  const plan = {return_question:'scope',limited_trial:'speak',bounded_pause:'none'}[planChoice] || planChoice;
  let rehearsalSeen = false;
  while (s.active) {
    const a = s.active, id = a.node.slice(3);
    const line = currentScreen(s);
    if (id==='01') assert.ok(!s.notebook.some(n=>n.source==='V2-00'));
    if (id==='06A' && a.pending==='specific') {
      const prompt = {speak:'начать сразу с просьбы', scope:'что можете решать сами', none:'на этом остановиться'};
      assert.equal(a.queue.length,2);
      assert.equal(a.queue[0].speaker,'Психолог');
      assert.ok(a.queue[0].text.includes(prompt[plan]));
      const saved = structuredClone(s);
      saved.active.queue[0] = {speaker:'Психолог',text:'Какой один вопрос вам хотелось бы задать? Сейчас его услышу только я.'};
      const resumed = migrate(saved);
      assert.deepEqual(resumed.active,a);
      assert.deepEqual(resumed.notebook,s.notebook);
    }
    if (id==='06A' && a.pending==='specific' && a.index===1) {
      assert.ok(line.text.includes(rehearsals[plan]));
      assert.equal(characterFor(a).look,'rehearsing');
      const legacy = structuredClone(s);
      delete legacy.active.contentRevision;
      legacy.active.queue[1] = {speaker:'Вера',text:'Какую часть содержания я могу определять сама?'};
      const restored = migrate(legacy);
      assert.deepEqual(currentScreen(restored),line);
      assert.equal(dialogueReference(restored),dialogueReference(s));
      assert.deepEqual(restored.active.decisions, a.decisions);
      rehearsalSeen = true;
    }
    if (a.phase==='choice' && id==='R-'+methodKey) {
      const legacy=structuredClone(s);
      delete legacy.active.contentRevision;
      legacy.active.context={speaker:'Вера',text:'Старый текст'};
      assert.deepEqual(migrate(legacy).active.context,a.context);
    }
    if (line?.portrait) assert.ok(characters.V.looks[line.portrait]);
    if (id==='END') assert.equal(characterFor(a),null);
    s = apply(s, a.phase==='choice' ? {type:'choose',id:picks[id]??a.options[0]} : {type:'next'});
  }
  assert.equal(rehearsalSeen,plan!=='none');
  const result = s.history.V2;
  assert.equal(result.plan,plan);
  assert.equal(result.fantasy_known,blame);
  assert.equal(result.blame_retained,blame && closing!=='withdraw');
  assert.equal(s.notebook.filter(n=>n.source==='V2-06B' && n.text.startsWith('В кабинете')).length,plan==='none'?0:1);
  assert.equal(result.course_repaired, ['title','push'].includes(application));
  assert.equal(result.course_unresolved, application==='same');
  s = apply(s, {type:'dismissReceipt'});
  for (const h of history.slice(6,8)) {
    s.completed.push(h.meeting);
    s.history[h.meeting]=h.state;
    s.balance+=1000;
  }
  s = apply(s, {type:'start'});
  assert.equal(s.active.meeting,'V3');
  assert.ok(s.active.queue.some(l=>l.when?.v2_plan===plan));
  assert.equal(s.active.queue.some(l=>l.when?.v2_blame_retained), result.blame_retained);
}
console.log('V2 to V3: all three plans, rejected and accepted methods, legacy queues, portraits and notebook passed.');
