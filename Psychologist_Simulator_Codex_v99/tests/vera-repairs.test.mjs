import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DATA,apply,currentScreen,fresh} from '../dist/engine.js';

const fixtures = JSON.parse(readFileSync(new URL('./fixtures.json',import.meta.url)));
const previous = fixtures.find(fixture => {
  const state = fixture.stages.find(s => s.meeting === 'V2').state;
  return state.strain && !state.expectation_open && state.blame_retained && !state.course_unresolved;
}).stages.slice(0,-1);

function play(closing, followup, course, route={}) {
  let save = apply(fresh(),{type:'setup',name:'Тест',gender:'female'});
  save.tutorial.stage = 'done';
  save.completed = previous.map(s=>s.meeting);
  save.history = Object.fromEntries(previous.map(s=>[s.meeting,s.state]));
  save.balance = 8000;
  if (course) save = apply(save,{type:'buy',id:course});
  save = apply(save,{type:'start'});
  const picks = {'V3-01':'motive','V3-04':'leave','V3-05':'habit','V3-06':closing,'V3-07':followup,...route};
  const lines = new Map();
  while (save.active) {
    const a = save.active;
    if (a.phase === 'choice') {
      save = apply(save,{type:'choose',id:picks[a.node] ?? a.options[0]});
    } else {
      if (!lines.has(a.node)) lines.set(a.node,[]);
      lines.get(a.node).push(currentScreen(save).text);
      save = apply(save,{type:'next'});
    }
  }
  return {state:save.history.V3, lines};
}

const cases = [
  {first:'retain', second:'employment', pressure:false, bias:true, tail:/руководительницу/, ending:'N'},
  {first:'take_back', second:'motives', pressure:false, bias:false, tail:/отправлять письмо/, ending:'N'},
  {first:'retain', second:'motives', pressure:true, bias:false, ending:'I'},
  {first:'take_back', second:'next', pressure:false, bias:true, ending:'N'}
];
for (const item of cases) {
  const {state,lines} = play(item.first,item.second);
  assert.equal(state.pressure_unrepaired,item.pressure);
  assert.equal(state.bias_retained,item.bias);
  assert.equal(state.discipline_proposed,true);
  assert.ok(lines.has('V3-07'+item.ending));
  const tail = lines.get('V3-07D') ?? [];
  if (item.tail) {
    assert.equal(tail.length,2);
    assert.match(tail[0],item.tail);
  } else assert.deepEqual(tail,[]);
}
console.log('With three unresolved objections a second repair only withdraws the selected advice.');

for (const [course,method,node,action,review,objection,answer] of [
  ['scaling','scale','S','target','continue',/шкалу.*экзамене/,/какую цифру/],
  ['exceptions','exceptions','E','repeat','continue',/слайд можно заменить/,/пример для письма/],
  ['observation','observation','O','name','ask',/вашей паузе.*неловко остаться/,/нравится работать с авторами/],
  ['scaling','scale','S','target','check']
]) {
  const {state,lines} = play('retain','motives',course,{
    'V3-01':'facts','V3-03':method,['V3-03'+node]:action,['V3-R-'+node]:review,
    'V3-04':'current','V3-05':'open'
  });
  const reply = lines.get('V3-07D') ?? [];
  assert.equal(state.course_unresolved,Boolean(objection));
  if (objection) {
    assert.equal(reply.length,2);
    assert.match(reply[0],objection);
    assert.match(reply[1],answer);
  } else assert.deepEqual(reply,[]);
}
