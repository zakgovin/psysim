import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {DATA, fresh, apply, migrate, currentScreen} from '../dist/engine.js';
import {characterFor} from '../dist/characters.js';

// Previously started consultations retain their original nodes and dialogue on reload.
DATA.meeting_starts.A3='A3-00';
const histories=JSON.parse(readFileSync(new URL('./fixtures.json',import.meta.url)));
const deals={short:/велосипед/,ask:/ролик/,none:/ничего нового/,fixed:/субботу в два/};
const contactScenes = {short:/велосипед/, ask:/как монтировал ролик/, none:/пока не предлагали/, fixed:/опять за меня решил/};
for (const [plan,method,application] of [
  ['short','values','repair_value'], ['ask','exceptions','absence'],
  ['none','episodes','second_message'], ['fixed','listen',''], ['none','values','standard']
]) {
  const stages=histories.find(f=>f.stages.find(h=>h.meeting==='A2').state.plan===plan).stages;
  let s=apply(fresh(),{type:'setup',name:'Тест',gender:'female'});
  s.tutorial.stage='done';
  s.completed=DATA.order.slice(0,7);
  s.history=Object.fromEntries(stages.slice(0,7).map(h=>[h.meeting,h.state]));
  s.balance=7000;
  if (application) s=apply(s,{type:'buy',id:method});
  s=apply(s,{type:'start'});
  const opening=s.active.queue;
  assert.ok(opening.some(l=>l.when?.a2_plan===plan && deals[plan].test(l.text)));
  assert.equal(opening.some(l=>l.portrait==='reading'),plan!=='none');
  const selected={
    'A3-02B':'limit','A3-02T':'calls','A3-03':method,
    'A3-03V':application,'A3-03E':application,'A3-03P':application,
    ['A3-T-'+method]:'prepare','A3-04':'choice','A3-04S':'extend',
    'A3-04T':application && application!=='standard'?'trained_'+method:'cue'
  };
  let observedWatch=false, observedReview=false;
  while(s.active) {
    const a=s.active, l=currentScreen(s), portrait=characterFor(a);
    if (portrait) {
      assert.equal(portrait.phoneOnArmrest,false);
      assert.ok(existsSync(new URL('../dist/client/'+portrait.src,import.meta.url)));
    }
    if (a.node==='A3-03' && a.phase==='lines') {
      const handoff=a.queue.find(x=>x.when?.a2_plan);
      assert.equal(handoff.when.a2_plan,plan);
      if (plan==='ask' && l===handoff) {
        assert.doesNotMatch(l.text,/полчаса/);
        const legacy=structuredClone(s);
        legacy.active.queue[a.index].text='А с этим роликом я ведь опять за своё. Он мне предложил показать монтаж, а у меня первый вопрос: «Мы хоть целый вечер проведём вместе?»';
        assert.deepEqual(migrate(legacy),s);
      }
    }
    if (a.node==='A3-03V' && a.phase==='choice') {
      assert.equal(a.context.speaker,'Антон');
      const legacy=structuredClone(s);
      legacy.active.context={speaker:'Психолог',text:'Что из того, как он с вами обращался, вам самому хотелось бы взять для разговоров с Кириллом?'};
      assert.deepEqual(migrate(legacy),s);
      legacy.active.context={...a.context,text:'Хочу, чтобы и Кирилл мог ко мне так прийти. Только он ещё не договорил, а у меня уже совет готов.'};
      assert.deepEqual(migrate(legacy),s);
      for (const id of a.options) {
        const next=apply(s,{type:'choose',id});
        assert.deepEqual(next.active.queue.map(line=>line.speaker),['Психолог','Антон']);
      }
    }
    if (a.node==='A3-04S' && a.phase==='lines' && a.index===0) {
      assert.equal(l.when.a2_plan,plan);
      assert.match(l.text,contactScenes[plan]);
      assert.deepEqual(a.queue.map(line=>line.speaker),['Психолог','Антон','Психолог','Антон']);
    }
    if (a.node==='A3-04S' && a.phase==='choice') {
      for (const id of a.options) {
        const answers=apply(s,{type:'choose',id}).active.queue;
        assert.equal(answers.length,2);
        assert.equal(answers[1].when.a2_plan,plan);
      }
    }
    if (a.node==='A3-05' && a.phase==='choice') {
      assert.equal(a.context.when.a2_plan,plan);
    }
    if (a.node==='A3-06' && a.state.goal && a.phase==='lines') {
      assert.ok(a.queue.some(row=>row.when?.a2_plan===plan && row.when.goal));
      const legacy=structuredClone(s);
      legacy.active.contentRevision=1;
      for (const row of legacy.active.queue.filter(row=>row.when?.goal)) {
        row.text=row.when.a2_plan
          ? 'По Кириллу я всё равно скучаю. Но хотя бы могу не бросать ему вслед, что у него на отца времени нет.'
          : 'Да. Хочу вернуться и рассказать вам, как у нас с ним получится в разговоре.';
        row.when={goal:true};
      }
      assert.deepEqual(currentScreen(migrate(legacy)),l);
    }
    if (a.node==='A3-04T' && l?.portrait==='watch') {
      assert.equal(portrait.look,'watch');
      observedWatch=true;
    }
    if (a.node==='A3-END') assert.equal(portrait,null);
    if (a.node==='A3-04R' && a.phase==='choice') {
      assert.deepEqual(a.options,a.state.pressure_open?['revise','retain']:['words','wait']);
      observedReview=true;
    }
    if (a.phase==='choice' && a.node==='A3-R-'+method) {
      const legacy=structuredClone(s);
      delete legacy.active.contentRevision;
      legacy.active.context={speaker:'Антон',text:'Прежняя реплика'};
      assert.deepEqual(migrate(legacy).active.context,a.context);
    }
    if (a.node==='A3-00' && l?.when?.a2_plan) {
      const legacy=structuredClone(s);
      delete legacy.active.contentRevision;
      legacy.active.queue=opening.filter(x=>x.speaker!=='Ремарка').map(x=>({...x,text:x.when?.a2_plan?'Старая формулировка':x.text}));
      legacy.active.index=legacy.active.queue.findIndex(x=>x.when?.a2_plan);
      assert.deepEqual(currentScreen(migrate(legacy)),l);
    }
    const id=selected[a.node]??a.options[0];
    s=apply(s,a.phase==='choice'?{type:'choose',id}:{type:'next'});
  }
  assert.ok(observedWatch && observedReview);
  assert.equal(s.receipt.income,1000);
  assert.ok(s.notebook.some(n=>n.source==='A3-02S' && /не звонил/.test(n.text)));
  assert.ok(s.notebook.some(n=>n.source==='A3-02V' && /репетиции/.test(n.text)));
}
console.log('A3: four prior plans, paid branches, neutral and outstanding questions, legacy queues and visual continuity passed.');
