import assert from 'node:assert/strict';
import {test} from 'node:test';
import {clientOutcomes, DATA} from '../dist/engine.js';
import {cardsFor} from '../dist/comparison.js';
import {playJournal} from './replay-journal.mjs';

const variants = [
  ['q03', {}, 'V2-00', false],
  ['формальная договорённость', {'V1-10':'keep'}, 'V2-00', false],
  ['отложенное обсуждение', {'V1-08':'deadline','V1-10':'keep','V1-12':'defer','V2-01':'clarify'}, 'V2-02', false],
  ['вопрос о вакансии без критерия', {'V1-09':'none'}, null, false],
  ['критерий впервые назван в V3', {'V1-09':'none','V3-04A':'day'}, 'V3-04A/day', true]
];
for (const [title, picks, source, achieved] of variants) test(title, () => {
  const {save,lines} = playJournal('q03',picks);
  const said = lines.filter(l => l.speaker === 'Вера');
  const evidence = said.filter(l => /с авторами там почти не работаешь|в основном придётся следить за сроками|только распределять задачи/.test(l.text));
  assert.deepEqual(evidence.map(l => l.source), source ? [source] : []);
  const notes = save.notebook.filter(n => n.client === 'V' && /если на новой должности|или придётся в основном следить|назвала критерии содержания работы/.test(n.text));
  assert.deepEqual(notes.map(n => n.source), source ? [source] : []);
  const ending = said.filter(l => l.source === 'V3-07').map(l => l.text).join(' ');
  assert.equal(ending.includes('сказать не могу'), !source);
  assert.equal(ending.includes('оставалось время на авторов'), Boolean(source));
  const response=lines.filter(l=>l.source==='V3-07/next').map(l=>l.text).join(' ');
  if (source) assert.match(response,/важно, чтобы оставалось время на авторов/);
  else assert.match(response,/подходит ли вам сама работа.*открытый вопрос/);
  const vera = clientOutcomes(save).find(o => o.meeting === 'V3');
  assert.equal(vera.detail.includes('Вы пока не обсудили'), !source);
  if (source?.startsWith('V2')) assert.match(vera.detail,/осталось время на работу с авторами/);
  assert.equal(vera.achieved,achieved);
  if (achieved) assert.match(vera.detail,/определила, что хочет выяснить дальше/);
  assert.equal(clientOutcomes(save).filter(result => result.achieved).length, achieved ? 2 : 1);
  assert.equal(cardsFor(save, DATA).find(card => card.node === 'V3-ending').choice, 'vacancy');
  if (source) assert.ok(!save.notebook.some(n => n.text.includes('Какие обязанности ей интересны, ещё нужно выяснить')));
});
