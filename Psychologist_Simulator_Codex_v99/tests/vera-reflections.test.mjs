import assert from 'node:assert/strict';
import {DATA, matches} from '../dist/engine.js';

const close = DATA.nodes.find(node => node.id === 'V3-07');
const next = close.choices.find(choice => choice.id === 'next');
const storyState = DATA.state_defaults_by_meeting.V3;
const cases = [
  [{understanding:true, role_criteria:true}, /момент я теперь узнаю/, /абзац про авторов/i],
  [{understanding:true}, /подойдёт ли мне эта должность/, /подходит ли вам сама работа/],
  [{summary_attempted:true}, /вспомню другой случай/, /другом примере/],
  [{v2_understanding:true}, /просто подбираю слова/, /нужное слово/],
  [{sending_retracted:true}, /не обещаю вам письмо/, /можно пока не отправлять письмо/],
  [{}, /что меня там держит/i, /начало письма/],
  [{blame_repaired:true, course_repaired:true}, /не стали решать за руководительницу/, /почему она так поступила/i],
  [{course_repaired:true}, /смогли передумать/, /возразили/],
  [{discipline_proposed:true, expectation_unresolved:true}, /пора уже что-нибудь отправить/, /ещё одно задание/],
  [{expectation_unresolved:true, course_unresolved:true}, /остался открытым/, /всё ещё важен/],
  [{course_unresolved:true}, /сомнение насчёт того способа/, /возражение/],
  [{bias_retained:true, discipline_proposed:true}, /боюсь услышать только одно/, /слова о руководительнице/],
  [{pressure_unrepaired:true, bias_retained:true}, /пора писать заявление/, /указание/]
];

for (const [route, lastStatement, response] of cases) {
  const state = {...storyState, v2_understanding:false, ...route};
  const visible = close.lines.filter(line => matches(line.when, state));
  assert.equal(visible.at(-1).speaker, 'Вера');
  assert.match(visible.at(-1).text, lastStatement);
  const replies = next.dialogue.filter(line => matches(line.when, state));
  assert.equal(replies.length, 1, visible.at(-1).text);
  assert.equal(replies[0].speaker, 'Психолог');
  assert.match(replies[0].text, response);
}
console.log('Vera receives one acknowledgment of her last statement, including overlapping concerns.');
