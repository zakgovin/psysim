// Replay choices from player-visible journals against the current game modules.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {speakerName, DATA, apply, fresh, form, currentScreen, dialogueReference, visibleChoices, clientOutcomes} from '../dist/engine.js';
import {characterFor} from '../dist/characters.js';
import {cardsFor, closing, endings} from '../dist/comparison.js';
import {earnedAchievements} from '../dist/achievements.js';

const {values, positionals} = parseArgs({
  allowPositionals: true,
  options: {
    baseline: {type: 'boolean'},
    node: {type: 'string', multiple: true, default: []},
    notebook: {type: 'string'}
  }
});
const runs = Array.from({length: 10}, (_, i) => 'q' + String(i + 1).padStart(2, '0'));
const people = {M: 'Марина', A: 'Антон', V: 'Вера'};
if (positionals.length !== 1 || ![...runs,'all'].includes(positionals[0])) {
  throw new Error('Использование: node handoff/replay.mjs q03|all [--node V2-00] [--node V3-07] [--notebook V] [--baseline]');
}
if (values.notebook && !Object.hasOwn(people, values.notebook)) throw new Error('Клиент: M, A или V');
const read = path => readFileSync(new URL('./playtest-v99/' + path, import.meta.url), 'utf8');

function replay(id) {
  const journal = read('transcripts/' + id + '.jsonl').trim().split(/\r?\n/).map(row => JSON.parse(row));
  const oldLines = journal.filter(row => row.ref && row.speaker && !row.screen && !row.action);
  let state = fresh(), decisions = 0, lineCount = 0, initialized = false;
  const seenNodes = new Set();
  const change = action => { state = apply(state, action); };
  const say = text => form(text, state.profile.gender);

  function readToChoice() {
    while (state.active && state.active.phase !== 'choice') {
      const {speaker, text} = currentScreen(state);
      const ref = dialogueReference(state);
      const node = ref.split(' /')[0];
      const portrait = characterFor(state.active);
      const line = {ref, speaker: speakerName(speaker,state), text: say(text)};
      if (portrait) line.image = 'client/' + portrait.src.replace(/^\.\//, '');
      if (values.baseline) assert.deepEqual(line, oldLines[lineCount], id + ': ' + ref);
      if (values.node.includes(node)) {
        seenNodes.add(node);
        console.log(line.ref, '|', line.speaker, '—', line.text);
      }
      lineCount++;
      change({type:'next'});
    }
  }

  for (const row of journal) {
    if (!row.action) continue;
    switch (row.action) {
      case 'new':
        assert.equal(initialized,false); initialized = true;
        change({type:'setup',...row.profile});
        break;
      case 'library': case 'training': case 'notebook':
        if (!state.active && !state.tutorial[row.action+'Visited']) change({type:'tutorialVisit',page:row.action});
        break;
      case 'methods': case 'answer':
        break; // Reading these panels does not mutate the story.
      case 'buy': case 'read':
        change({type:row.action,id:row.id}); break;
      case 'continue':
        change({type:state.receipt ? 'dismissReceipt' : 'tutorialNext'}); break;
      case 'start':
        change({type:'start'}); assert.equal(state.active.meeting,row.meeting,id);
        readToChoice(); break;
      case 'choose': {
        const ref = dialogueReference(state);
        assert.equal(ref,row.ref,id + ': поменялся узел на маршруте к ' + row.ref);
        const match = visibleChoices(state).find(({choice,locked}) => choice.id === row.id && !locked);
        assert.ok(match, id + ': недоступен прежний выбор ' + row.ref + '/' + row.id);
        if (values.baseline) assert.equal(say(match.choice.label),row.label,id + ': ' + ref);
        if (values.node.includes(state.active.node)) {
          seenNodes.add(state.active.node);
          console.log(ref,'| Выбор',row.id,'—',say(match.choice.label));
        }
        change({type:'choose',id:row.id}); decisions++; readToChoice(); break;
      }
      default: throw new Error('Неизвестное действие журнала: ' + row.action);
    }
  }
  assert.equal(state.completed.length,9);
  assert.ok(!state.active && !state.receipt && initialized);
  const outcomes = clientOutcomes(state).map(({meeting,achieved,detail}) => ({
    client:people[meeting[0]],meeting,achieved,detail,ending:endings[meeting][closing(meeting,state.history[meeting])]
  }));
  const cards = cardsFor(state,DATA).map(({meeting,node,choice,title,label}) => ({meeting,node,choice,title,label:say(label)}));
  const notes = state.notebook.map(({client,meeting,text}) => ({client:people[client],meeting,text:say(text)}));
  if (values.baseline) {
    const original = JSON.parse(read('outcomes/' + id + '.end.json'));
    assert.equal(lineCount,oldLines.length,id + ': длина диалога');
    assert.deepEqual(outcomes,original.outcomes,id + ': исходы');
    assert.deepEqual(cards,original.decisions,id + ': карточки решений');
    const badges = earnedAchievements(state,DATA).map(({id,title,joke,condition,used,offered})=>({id,title,joke,condition,used,offered}));
    assert.deepEqual(badges,original.achievements,id + ': достижения');
    assert.deepEqual(notes,JSON.parse(read('notebooks/' + id + '.json')).entries,id + ': Блокнот');
  }
  for (const node of values.node) {
    if (!seenNodes.has(node)) console.log(id, '| На этом пути нет реплики или выбора',node);
  }
  if (values.notebook) for (const note of notes.filter(n => n.client === people[values.notebook])) console.log(note.meeting,'| Блокнот |',note.text);
  console.log(id, '| 9 встреч |', decisions, 'решений |', lineCount, 'реплик |', outcomes.filter(o => o.achieved).length + '/3');
  if (positionals[0] !== 'all') {
    for (const o of outcomes) console.log(o.client,'| Итог |',o.detail,'|',o.ending);
    for (const c of cards) console.log(c.node,c.choice,'| Решение |',c.label);
  }
}
for (const id of positionals[0] === 'all' ? runs : positionals) replay(id);
