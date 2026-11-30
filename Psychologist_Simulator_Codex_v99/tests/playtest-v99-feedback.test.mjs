import assert from 'node:assert/strict';
import {test} from 'node:test';
import {clientOutcomes, DATA} from '../dist/engine.js';
import {cardsFor} from '../dist/comparison.js';
import {playJournal} from './replay-journal.mjs';

for (const id of ['q02','q03','q07','q08','q10']) test(id+' — обратная связь по состоявшемуся разговору', () => {
  const {save,lines} = playJournal(id);
  const cards = cardsFor(save, DATA);
  const card = cards.find(c => c.node === 'M3-05');
  const spoken = lines.filter(l => l.source === 'M3-05/'+card.choice);
  const reply = spoken.findLast(l => l.speaker === 'Марина');
  assert.ok(reply.decisionSummary);
  assert.ok(card.label.endsWith(reply.decisionSummary));
  assert.ok(!card.label.includes('Марина:'));
  if (reply.text.startsWith('Сказать, сколько')) assert.match(card.label,/сказать начальнику, сколько у неё уже работы/);
  assert.equal(card.label.includes('взяли назад обещание'), spoken.some(l => l.text.includes('зря {{пообещал')));
  const marina = clientOutcomes(save).find(o => o.meeting === 'M3');
  if (id === 'q02') {
    assert.match(marina.detail,/снова предложили/);
    assert.equal(marina.achieved,false);
    const note = save.notebook.find(n => n.source === 'A1-10/push');
    assert.match(note.text,/не собираюсь неделями ждать/);
    assert.match(cards.find(c => c.node === 'A3-18').label,/предупредить Кирилла/);
  }
  if (['q07','q10'].includes(id)) assert.match(marina.detail,/хватит ли у неё сил/);
});

test('Антон может задержаться на возражении в A3-21', () => {
  const {save,lines} = playJournal('q05',{'A3-21':'hear_concern'});
  assert.ok(lines.some(l => l.source === 'A3-21/hear_concern' && l.speaker === 'Антон'));
  assert.ok(save.notebook.some(n => n.source === 'A3-21/hear_concern'));
  assert.equal(clientOutcomes(save).find(o => o.meeting === 'A3').achieved,false);
});
