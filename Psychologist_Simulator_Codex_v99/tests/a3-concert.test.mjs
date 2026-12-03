import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DATA, fresh, apply, currentScreen, visibleChoices, validSave, migrate} from '../dist/engine.js';
import {characterFor} from '../dist/characters.js';
import {concertCohort} from '../dist/comparison.js';

const histories=JSON.parse(readFileSync(new URL('./fixtures.json',import.meta.url)));
const weekend={short:/тормоз/,ask:/видеосвязи/,none:/котёнок/,fixed:/погорячился/};
const returns={short:'bike',ask:'music',none:'monday',fixed:'sunday'};
const callbacks={episodes:/опять про микрофон/,observation:/а Кириллу так и не сказал/,values:/про кабель рассказал/,exceptions:/фото с платформы/,ambivalence:/Боялся, что он больше не позвонит/,scaling:/начинал с четырёх/};
const firstGroup=['episodes','observation','values'];
const methods=[...firstGroup,'exceptions','ambivalence','scaling'];
const baselineChoices={'A3-11B':'clarify','A3-12':'withdraw','A3-13':'name','A3-15':'reconsider','A3-16':'promise','A3-17':'cost','A3-18':'say','A3-20':'relationship'};
function before(f,course){
  let s=apply(fresh(),{type:'setup',name:'Тест',gender:f.seed%2?'male':'female'});
  s.settings.developer=true;
  s.tutorial.stage='done';
  s.completed=DATA.order.slice(0,7);
  s.history=Object.fromEntries(f.stages.slice(0,7).map(stage=>[stage.meeting,stage.state]));
  s.balance=7000;
  if(course) s=apply(s,{type:'buy',id:course});
  return s;
}
function play(f,course,picks={}){
  let s=apply(before(f,course),{type:'start'});
  const seen=[],text=[],opportunities=[],offered={},ref=f.stages[4].state.plan, decisions={...baselineChoices,...picks};
  while(s.active){
    const a=s.active,l=currentScreen(s);
    if(l){
      text.push(l.text);
      if(a.node==='A3-10' && l.when?.a2_plan)assert.match(l.text,weekend[ref]);
      if(l.portrait)assert.equal(characterFor(a).look,l.portrait);
    }
    if(a.phase==='choice'){
      offered[a.node]=[...a.options];
      const offers=visibleChoices(s);
      for(const offer of offers.filter(o=>o.course))assert.equal(offer.locked,offer.course.id!==course);
      const skill=offers.find(o=>o.course?.id===course && !o.locked && course);
      if(skill)opportunities.push(a.node);
      const choice=decisions[a.node]??skill?.choice.id;
      const pick=a.options.includes(choice)?choice:(skill?.choice.id??a.options[0]);
      seen.push([a.node,pick]);
      s=apply(s,{type:'choose',id:pick});
    }else s=apply(s,{type:'next'});
  }
  assert.equal(s.receipt.income,1000);assert.ok(validSave(s));
  assert.equal(s.comparison.meetings.A3.version,concertCohort);
  assert.ok(/служебному входу/.test(text.join(' ')));
  assert.equal(text.filter(t=>Object.values(weekend).some(re=>re.test(t)) && /суббот|выходны/iu.test(t) && weekend[ref].test(t)).length>=1,true);
  assert.ok(s.notebook.some(n=>n.source==='A3-15' && /пригласил/.test(n.text)));
  return {s,seen,opportunities,text,offered};
}
for (const plan of Object.keys(weekend)) {
  const f=histories.find(f=>f.stages[4].state.plan===plan);
  for (const skill of methods) {
    const [first,second]=firstGroup.includes(skill)?['A3-13','A3-17']:['A3-14','A3-19'];
    const r=play(f,skill,{[first]:skill,[second]:skill});
    assert.deepEqual(r.opportunities,[first,second]);
    assert.ok(r.seen.some(([node,id])=>node===first && id===skill));
    assert.ok(r.seen.some(([node,id])=>node===second && id===skill));
    assert.ok(r.s.history.A3.goal);
    assert.ok(r.text.some(t=>callbacks[skill].test(t)),skill+' callback');
    if (skill==='values') {
      const question=r.text.indexOf('А что вы ему там рассказали такого, чего обычно не рассказываете?');
      assert.ok(question>0 && r.text.slice(0,question).some(t=>/в техникуме.*микрофон завыл.*первый класс.*фонограмма заела/.test(t)));
      const reply=r.text[question+1];
      assert.match(reply,/микрофон.*мы кабель/);
      assert.doesNotMatch(reply,/первый класс|фонограмм/);
      assert.match(r.s.notebook.find(n=>n.source==='A3-13V/allow').text,/своей ошибке при подключении микрофона/);
    }
  }
  const plain=play(f,undefined,{'A3-17':returns[plan]});
  assert.ok(plain.seen.some(([node,id])=>node==='A3-17' && id===returns[plan]));assert.equal(plain.opportunities.length,0);assert.ok(plain.s.history.A3.goal);
  const paused=play(f,undefined,{'A3-20':'arrange'});assert.equal(paused.s.history.A3.goal,false);
}
const f=histories[0];
// Recalling the sleeve before using Observation changes both what Anton says and
// which question is still worth asking later. The new message quotes its preview.
const openVisit=histories.find(h=>!h.stages[1].state.authority_weapon);
for (const gate of ['silence','own']) {
  for (const reaction of ['ask','interpret']) {
    const route=play(openVisit,'observation',{
      'A3-12':gate,'A3-13':'observation','A3-13O':reaction,
      'A3-13X':'check','A3-17':'observation','A3-18':'delay','A3-20':'arrange'
    });
    assert.ok(route.seen.some(([node,id])=>node==='A3-12' && id===gate));
    assert.equal(route.text.filter(t=>t.includes('за рукав')).length,1);
    assert.equal(route.text.filter(t=>t.includes('Пап, а дальше-то что?')).length,1);
    assert.equal(route.offered['A3-13X'].includes('ask'),gate==='own');
    assert.ok(route.offered['A3-13X'].length>=2);
    assert.ok(route.text.some(t=>t.startsWith('Вот: «Пап, сможешь в пятницу')));
    assert.ok(route.text.some(t=>t.startsWith('Лёше звонить не буду.')));
  }
}
const firmPlan=play(openVisit,undefined,{'A3-18':'say','A3-20':'arrange'});
assert.ok(!firmPlan.text.some(t=>t.includes('Лёше')));
// The same three intentions are shown after each method. A question about Kirill must lead straight to that question.
for (const [course,stage,earlier,revisit,topic] of [
  ['scaling','A3-14S',['ten','small'],'revisit_draft',['требования десяти баллов','четырём баллам']],
  ['ambivalence','A3-14A',['rank','keep'],'explain_shift',['выбирать между сыном и работой','нужно знать про смену']],
  ['exceptions','A3-14E',['predict','different'],'revisit_train',['поездкой на дачу','поездкой на дачу']]
]) {
  for (const [index,choice] of earlier.entries()) {
    let s=apply(before(f,course),{type:'start'});
    while (s.active.node!=='A3-14X' || s.active.phase!=='choice') {
      const a=s.active;
      const id=({'A3-14':course,[stage]:choice})[a.node]??a.options[0];
      s=apply(s,a.phase==='choice'?{type:'choose',id}:{type:'next'});
    }
    const offers=visibleChoices(s).map(row=>row.choice);
    assert.equal(offers.length,3);
    const facts=offers.find(c=>c.id===(index ? 'time' : 'facts'));
    const method=offers.find(c=>c.id===(index ? revisit : 'time'));
    const fee=offers.find(c=>c.id==='fee');
    assert.equal(facts.label,'Уточнить, на что рассчитывает Кирилл');
    assert.ok(method.label.includes(topic[index]), [stage,choice,method.label,topic[index]].join(" / "));
    assert.equal(fee.id,'fee');
    assert.equal(method.id,index ? revisit : 'time');
    const direct=apply(s,{type:'choose',id:facts.id});
    assert.match(currentScreen(direct).text,/чего Кирилл теперь ждёт/);
    assert.equal(direct.active.queue.length,2);
    let review=apply(s,{type:'choose',id:method.id});
    assert.ok(!currentScreen(review).text.includes('чего Кирилл теперь ждёт'));
    while(review.active.node==='A3-14X') review=apply(review,{type:'next'});
    assert.equal(review.active.state.friday_misread,false);
    let done=direct;
    while(done.active.node==='A3-14X') done=apply(done,{type:'next'});
    assert.equal(done.active.state.friday_misread,index===0);
    const older=structuredClone(s);older.active.options=['time','fee'];
    assert.deepEqual(apply(older,{type:'choose',id:facts.id}).active.queue,direct.active.queue);
  }
}
// The fear Anton voices on keep is different from a counsellor asking his son
// for reassurance. Only the latter has this specific repair.
for (const [prior, wanted, expectedMisread] of [
  ['keep', 'explain_shift', false],
  ['rank', 'time', true],
  ['next_call', 'revisit_next_call', true],
]) {
  let game = apply(before(f, 'ambivalence'), {type:'start'});
  while (game.active.node !== 'A3-14X' || game.active.phase !== 'choice') {
    const a = game.active;
    const id = ({'A3-14':'ambivalence','A3-14A':prior})[a.node] ?? a.options[0];
    game = apply(game, a.phase === 'choice' ? {type:'choose',id} : {type:'next'});
  }
  const choices = visibleChoices(game).map(({choice})=>choice.id);
  assert.equal(choices.length,3);
  assert.equal(choices.includes('revisit_next_call'),prior==='next_call');
  assert.equal(choices.includes('explain_shift'),prior==='keep');
  assert.equal(game.active.state.friday_misread,expectedMisread);
  for (const option of choices) {
    let branch = apply(game, {type:'choose',id:option});
    const text = branch.active.queue.map(line=>line.text).join(' ');
    assert.equal(text.includes('Я {{предложил|предложила}} спросить, позвонит ли он вам ещё'),option==='revisit_next_call');
    while(branch.active.node==='A3-14X') branch=apply(branch,{type:'next'});
    assert.equal(branch.active.state.friday_misread,expectedMisread && option!==wanted);
  }
}
// Distinguish what Kirill asked from the counsellor revisiting an earlier recommendation.
const pressureHistories = new Set();
for (const fixture of histories) {
  let game = apply(before(fixture), {type:'start'});
  while (game.active.node !== 'A3-15' || game.active.phase !== 'choice') {
    const a = game.active;
    game = apply(game, a.phase === 'choice' ? {type:'choose',id:a.options[0]} : {type:'next'});
  }
  const {demands_open, apology_open, pressure_open} = game.active.state;
  const key = [demands_open, apology_open].join('/');
  if (pressureHistories.has(key)) continue;
  pressureHistories.add(key);
  const offers = visibleChoices(game).map(row => row.choice);
  if (!pressure_open) {
    assert.deepEqual(new Set(offers.map(c => c.id)), new Set(game.active.state.a2_apology_wanted ? ['invite','work','his_apology'] : ['invite','work']));
    continue;
  }
  const old = structuredClone(game);
  old.active.options = ['reconsider','reciprocal'];
  const direct = apply(old, {type:'choose',id:'request'});
  assert.equal(offers.find(c=>c.id==='request').label,'Уточнить, когда Кирилл попросил отвезти колонки');
  assert.match(currentScreen(direct).text,/во вторник.*кто повезёт колонки обратно/);
  const response = apply(direct,{type:'next'});
  assert.match(currentScreen(response).text,/только вчера написал/);
  const next = apply(response,{type:'next'});
  assert.equal(next.active.node,'A3-16');
  assert.ok(next.active.state.invite_seen && !next.active.state.pressure_repaired);
  const review = apply(old, {type:'choose',id:'reconsider'});
  assert.match(offers.find(c=>c.id==='reconsider').label, demands_open ? /встречном шаге/ : /взаимных извинениях/);
  assert.match(currentScreen(review).text, demands_open && apology_open ? /шага навстречу и ответных извинений/ : demands_open ? /должен в ответ/ : /взаимных извинениях/);
  assert.ok(apply(apply(review,{type:'next'}),{type:'next'}).active.state.pressure_repaired);

  const pending = structuredClone(review);
  pending.active.queue[0].text = 'Я зря {{поддержал|поддержала}} мысль, что Кирилл вам что-то должен в ответ. Что он сам предложил во вторник?';
  pending.active.decisions.at(-1).options = ['reconsider','reciprocal'];
  const restored = migrate(pending);
  assert.equal(restored.active.pending,'request');
  assert.equal(restored.active.decisions.at(-1).choice,'request');
  assert.deepEqual(restored.active.queue, direct.active.queue);
  pending.active.index = 1;
  assert.ok(apply(pending,{type:'next'}).active.state.pressure_repaired);
  if (pressureHistories.size === 4) break;
}
assert.equal(pressureHistories.size,4);
const unaddressed=play(f,'values',{'A3-13':'values','A3-13V':'role','A3-13X':'next'});
assert.ok(unaddressed.s.history.A3.trip_misread && !unaddressed.s.history.A3.goal);
const repaired=play(f,'values',{'A3-13':'values','A3-13V':'role','A3-13X':'check'});
assert.ok(!repaired.s.history.A3.trip_misread && repaired.s.history.A3.goal);

// A player can finish an old consultation, or select its opening in developer settings to take the new route.
DATA.meeting_starts.A3='A3-00';
let old=apply(before(f,'values'),{type:'start'});
while(old.active.node==='A3-00')old=apply(old,{type:'next'});
DATA.meeting_starts.A3='A3-10';
const kept=apply(old,{type:'prepareSceneReset'});
assert.deepEqual(kept.active,old.active);
const reset=apply(kept,{type:'resetScene',node:'A3-00'});
assert.equal(reset.active.node,'A3-10');assert.ok(reset.comparison.excluded);
assert.deepEqual(reset.history,old.history);assert.deepEqual(reset.courses,old.courses);
assert.ok(reset.notebook.every(n=>n.meeting!=='A3'));
const noCheckpoints=structuredClone(old);noCheckpoints.sceneCheckpoints=[];
const recovered=apply(noCheckpoints,{type:'prepareSceneReset'});
assert.deepEqual(recovered.active,old.active);
assert.equal(apply(recovered,{type:'resetScene',node:'A3-10'}).active.node,'A3-10');
while(old.active) old=apply(old,old.active.phase==='choice'?{type:'choose',id:old.active.options[0]}:{type:'next'});
assert.equal(old.receipt.income,1000);
assert.notEqual(old.comparison.meetings.A3.version,concertCohort);
console.log('A3 concert: four histories, six courses used twice, untrained routes, repair, outcomes, prior saves and developer reset passed.');
