import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DATA, apply, currentScreen, fresh, migrate} from '../dist/engine.js';
import {characters, characterFor} from '../dist/characters.js';

const fixtures = JSON.parse(readFileSync(new URL('./fixtures.json', import.meta.url)));
const names = {episodes:'episodes', ambivalence:'ambivalence', observe:'observation'};
const pathways = [
  ['work','base','limit','specific'],
  ['home','base','limit','explore'],
  ['home','base','limit','specific'],
  ['none','body','separate','explore'],
  ['work','episodes','point','point'],
  ['home','episodes','point','point'],
  ['none','episodes','point','point'],
  ['work','observe','compare','feedback'],
  ['home','ambivalence','relationship','contact'],
  ['none','observe','direct','explore']
];
const followUps = new Set();
for (const [plan,method,application,focus] of pathways) {
  const stages = fixtures.find(f => f.stages[3].state.plan === plan).stages;
  let s = apply(fresh(),{type:'setup',name:'Тест',gender:'female'});
  s.tutorial.stage = 'done';
  s.completed = DATA.order.slice(0,6);
  s.history = Object.fromEntries(stages.slice(0,6).map(h => [h.meeting,h.state]));
  s.balance = 6000;
  if (names[method]) s = apply(s,{type:'buy',id:DATA.courses.find(c => c.flag === 'skill_'+names[method]).id});
  s = apply(s,{type:'start'});
  const picks = {'M3-01':'relieve','M3-01R':'keep','M3-02':method,
    ['M3-T-'+(method==='body'?'load':method)]:application,'M3-04':focus,'M3-05P':'keep'};
  const visited = new Set();
  while (s.active) {
    const a=s.active, line=currentScreen(s);
    visited.add(a.node);
    if (line?.portrait) assert.ok(characters.M.looks[line.portrait],line.portrait);
    if (a.node==='M3-X1' && a.phase==='choice') assert.equal(characterFor(a).look,'phone-reading');
    if (a.node==='M3-X1' && a.phase==='dialogue' && a.index===1) assert.equal(characterFor(a).look,'phone-lap');
    if (a.node==='M3-X2' && a.phase==='lines' && a.index===0) assert.equal(characterFor(a).look,'seated-attentive');
    if (a.node==='M3-X2' && a.phase==='lines' && a.index===2) {
      const legacy=structuredClone(s);
      delete legacy.active.contentRevision;
      legacy.active.queue.shift();
      legacy.active.index--;
      const restored=migrate(legacy);
      assert.deepEqual(currentScreen(restored),line);
      assert.deepEqual(restored.active.decisions,a.decisions);
    }
    if (a.node==='M3-03' && a.phase==='lines') {
      const previous=a.state.m1_health_discussed || a.state.m2_health_followup;
      const speakers=Array.from({length:previous?4:5},()=>['Психолог','Марина']).flat();
      assert.ok(a.queue.some(l=>/спите|сон/.test(l.text)));
      assert.ok(a.queue.some(l=>/настроени/.test(l.text)));
      if (previous) {
        const doctor=a.queue.findIndex(l=>l.text.includes('До врача пока не дошла'));
        assert.ok(doctor>=0);
        assert.match(a.queue[doctor+1].text,/с врачом/);
        assert.match(a.queue[doctor+2].text,/попробую утром/i);
      }
      assert.deepEqual(a.queue.map(l=>l.speaker),speakers);
    }
    if (a.node==='M3-04' && a.index===0) {
      const legacy=structuredClone(s);
      const oldQuestion={speaker:'Психолог',text:'На сегодня у нас ещё немного времени. На чём вам сейчас хотелось бы остановиться?'};
      if (a.phase==='lines') {
        assert.deepEqual(a.queue.map(line=>line.speaker),['Психолог','Марина']);
        legacy.active.queue=[oldQuestion];
      } else {
        assert.equal(a.context.speaker,'Марина');
        legacy.active.context=oldQuestion;
        if (a.pending==='specific') legacy.active.queue[0].text='С кем вам в ближайшее время хотелось бы это обсудить?';
      }
      assert.deepEqual(migrate(legacy),s);
    }
    if(a.node==='M3-X4' && a.phase==='lines' && a.index===0){
      const specialist=focus==='contact'?/звонок маме/:focus==='feedback'?/неловко/i:plan==='home'?/ужин/:/начальник/;
      assert.match(line.text,specialist);
    }
    if (a.node==='M3-04' && a.phase==='choice') {
      for (const id of a.options) {
        const reply=apply(s,{type:'choose',id});
        assert.deepEqual(reply.active.queue.map(line=>line.speaker),['Психолог','Марина']);
        followUps.add(id);
      }
    }
    if (a.node==='M3-04' && a.pending==='explore' && a.index===1) {
      assert.match(a.queue[0].text,plan==='home'?/Илья/:/подмену/);
    }
    if (a.node==='M3-R-commitment' && a.phase==='dialogue' && a.index===1) {
      assert.match(line.text,{home:/уйду с кухни/, work:/выйду на подмену/,none:/я согласилась/}[plan]);
      assert.equal(characterFor(a).look,'explaining');
    }
    if (a.node==='M3-END') assert.equal(characterFor(a).look,'standing');
    const answer=picks[a.node]??a.options[0];
    s=apply(s,a.phase==='choice'?{type:'choose',id:answer}:{type:'next'});
  }
  const state=s.history.M3;
  assert.equal(state.pressure_pending,true,'An exercise cannot retract earlier advice');
  assert.equal(s.receipt.income,1000);
  if (focus==='explore') assert.equal(state.plan,plan==='home'?'home_focus':'work_focus');
  if (focus==='point') assert.ok(visited.has('M3-R-commitment'));
  if (focus==='contact') assert.ok(visited.has('M3-U-ambivalence'));
  if (focus==='feedback') assert.ok(visited.has('M3-R-feedback'));
  if (plan==='home' && focus==='specific') {
    assert.equal(state.plan,'continue');
    const notes=s.notebook.filter(n=>n.source==='M3-05');
    assert.ok(notes.some(n=>/с Ильёй/.test(n.text)));
    assert.ok(notes.every(n=>!n.text.includes('подмен')));
  }
  if (plan==='home' && focus==='explore') {
    const notes=s.notebook.filter(n=>n.source==='M3-X4');
    assert.ok(notes.some(n=>n.text.includes('проверить Илью')));
    assert.ok(notes.every(n=>!n.text.includes('подмен')));
  }
}
assert.deepEqual([...followUps].sort(),['contact','explore','feedback','general','point','specific']);
console.log('M3: three M2 agreements, basic and trained paths, rehearsal, pressure, notebook, legacy save and phone continuity passed.');
