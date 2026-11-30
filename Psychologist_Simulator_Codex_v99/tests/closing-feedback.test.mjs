import assert from 'node:assert/strict';
import {DATA,clientOutcomes} from '../dist/engine.js';

function finalResult(meeting, changes, earlier = {}) {
  const history = Object.fromEntries(['M3', 'A3', 'V3'].map(id => [id, {...DATA.state_defaults_by_meeting[id]}]));
  Object.assign(history, earlier);
  Object.assign(history[meeting], changes);
  return clientOutcomes({completed: DATA.order, history}).find(row => row.meeting === meeting);
}

const vera = {plan:'vacancy', direction_named:true, evidence_ready:true, understanding:true};
const results = [
  [{...vera, pressure_unrepaired:true, bias_retained:true}, /решили/],
  [{...vera, bias_retained:true, discipline_proposed:true}, /руководительниц/],
  [{...vera, discipline_proposed:true}, /отправить письмо/],
  [{plan:'vacancy', sending_retracted:true}, /сняли требование/],
  [{evidence_ready:true, v2_understanding:true}, /другом примере/],
  [{v2_understanding:true}, /точнее выразиться/],
  [{summary_attempted:true}, /подолгу сидит/],
  [vera, /какой ответ поможет ей решить/]
];
const details = new Set();
for (const [state,expected] of results) {
  const outcome = finalResult('V3',state);
  assert.equal(outcome.achieved,false);
  assert.match(outcome.detail,expected);
  details.add(outcome.detail);
}
assert.equal(details.size,results.length);
assert.equal(finalResult('V3',{...vera,goal:true}).achieved,true);
const goalWithDisagreement = finalResult('V3',{...vera,goal:true,bias_retained:true});
assert.equal(goalWithDisagreement.achieved,true);
assert.match(goalWithDisagreement.detail,/определила/);
assert.match(goalWithDisagreement.detail,/руководительнице/);

const pressure = {pressure_pending:true,old_doubt_pending:false};
assert.match(finalResult('M3',pressure).detail,/признали/);
assert.doesNotMatch(finalResult('M3',{...pressure,old_doubt_pending:true}).detail,/признали/);
console.log('Closing feedback distinguishes unaddressed concerns, partial repairs and a named direction.');

const successfulAnton = {understanding:true, goal:true, support_ready:true};
const antonRoutes = [
  [{personal_words:true, chosen_action:true, reply_kind:'limit'}, /расспросить про музыку/],
  [{reply_kind:'both'}, /хотелось бы прийти на концерт/],
  [{small_words:true, reply_kind:'number'}, /их поездка/],
  [{shared_story:true, chosen_action:true}, /у школы/],
  [{direction_order:true, chosen_action:true, reply_kind:'practical'}, /предупредить Кирилла про машину/],
  [{personal_words:true, reply_kind:'number'}, /грузового такси/]
];
const summaries = new Set();
for (const [route,anchor] of antonRoutes) {
  const state = {...successfulAnton, ...route};
  const outcome = finalResult('A3',state);
  assert.equal(outcome.achieved,true);
  assert.match(outcome.detail,anchor);
  summaries.add(outcome.detail);
  const unresolved = finalResult('A3',{...state, ethics_open:true});
  assert.equal(unresolved.achieved,false);
  assert.match(unresolved.detail,/Ольг/);
}
assert.equal(summaries.size,antonRoutes.length);

const concertPlan = {meaning_checked:true, direction_order:true, reply_kind:'practical', support_ready:true};
const partialAnton = finalResult('A3',concertPlan);
assert.equal(partialAnton.achieved,false);
assert.match(partialAnton.detail,/ждал целого вечера.*про пятницу/);
assert.match(finalResult('A3',{...concertPlan,ethics_open:true}).detail,/Ольг/);
assert.match(finalResult('A3',{...concertPlan,guarantee_open:true}).detail,/обещанный результат/);
assert.match(finalResult('A3',{...concertPlan,pressure_open:true}).detail,/обязан ответить/);
assert.doesNotMatch(finalResult('A3',{direction_order:true}).detail,/колонками|пятницу/);

const callRoute = {...successfulAnton,reply_kind:'limit',own_goal_named:true,personal_words:true};
const rehearsedCall = finalResult('A3',callRoute,{A2:{prepared_ambivalence:true}});
assert.equal(rehearsedCall.achieved,true);
assert.match(rehearsedCall.detail,/попробовал вслух.*позвонить/);
const noRehearsal = finalResult('A3',callRoute,{A2:{prepared_ambivalence:false}});
assert.doesNotMatch(noRehearsal.detail,/попробовал вслух/);
assert.match(noRehearsal.detail,/у школьных ворот/);
assert.match(finalResult('A3',{...callRoute,ethics_open:true},{A2:{prepared_ambivalence:true}}).detail,/Ольг/);
