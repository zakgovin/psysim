import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {apply, DATA, fresh, currentScreen} from '../dist/engine.js';
import {characters, characterFor} from '../dist/characters.js';

for (const look of Object.values(characters.V.looks)) {
  assert.ok(existsSync('dist/client/' + look.src), look.src);
}

// Every text cue is tied to a displayed line, including conditional replies.
const nodes = DATA.nodes.filter(node => node.id.startsWith('V1-'));
for (const [text, look] of Object.entries(characters.V.textLooks)) {
  const node = nodes.find(node => [
    ...node.lines,
    ...node.choices.flatMap(choice => choice.dialogue)
  ].some(line => line.text === text));
  assert.ok(node, text);
  const line = [...node.lines, ...node.choices.flatMap(choice => choice.dialogue)].find(line => line.text === text);
  const active = {meeting:'V1', node:node.id, phase:'lines', index:0, queue:[line]};
  assert.equal(characterFor(active).look, look);
  assert.deepEqual(characterFor(JSON.parse(JSON.stringify(active))), characterFor(active));
  assert.equal(characterFor({...active, phase:'choice', context:line}).look, look);
}

let save = apply(fresh(), {type:'setup', name:'Тест', gender:'female'});
save.tutorial.stage = 'done';
for (let i = 0; i < 2; i++) {
  save = apply(save, {type:'start'});
  while (save.active) save = apply(save, save.active.phase === 'choice'
    ? {type:'choose', id:save.active.options[0]} : {type:'next'});
  save = apply(save, {type:'dismissReceipt'});
}
save = apply(save, {type:'start'});
const seen = new Set();
while (save.active) {
  const portrait = characterFor(save.active);
  if (save.active.node === 'V1-END') {
    assert.equal(portrait, null);
  } else {
    assert.equal(portrait.id, 'V');
    assert.equal(portrait.phoneOnArmrest, false);
    assert.ok(existsSync('dist/client/' + portrait.src));
    seen.add(portrait.look);
  }
  const line = currentScreen(save);
  if (line?.portrait) assert.ok(characters.V.looks[line.portrait]);
  save = apply(save, save.active.phase === 'choice'
    ? {type:'choose', id:save.active.options[0]} : {type:'next'});
}
assert.ok(seen.has('attentive') && seen.has('thoughtful'));
for (const meeting of ['V1','V2','V3']) {
  assert.equal(characterFor({meeting, node:meeting+'-END', queue:[], phase:'lines', index:0}), null);
}
assert.equal(characterFor({meeting:'V1', node:'V1-00', queue:[], phase:'lines', index:0}), null);
console.log('Vera assets, line cues, saved queues, choice context, full first meeting, departure and phone isolation passed.');
