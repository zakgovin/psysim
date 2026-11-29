// Replay a recorded campaign up to a target in the current game's own dialogue engine.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const [repo, block, number, ...args] = process.argv.slice(2);
const lineNumber = Number(number);
if (!repo || !block || !Number.isInteger(lineNumber) || lineNumber < 1) {
  throw Error('replay.mjs REPO NODE[/choice] LINE [--seed N] [--before N] [--pick NODE=choice] …');
}
const picks = new Map();
let seed, before = 5;
for (let i = 0; i < args.length; i += 2) {
  const key = args[i], value = args[i+1];
  if (key === '--seed' && /^\d+$/.test(value)) seed = Number(value);
  else if (key === '--before' && /^[1-9]\d*$/.test(value)) before = Number(value);
  else if (key === '--pick' && /^[^=]+=[^=]+$/.test(value)) picks.set(...value.split('='));
  else throw Error('Некорректный аргумент ' + key);
}
const absolute = path.resolve(repo);
const {DATA, fresh, apply, form, currentScreen, dialogueReference} =
  await import(pathToFileURL(path.join(absolute, 'dist/engine.js')).href);
const fixtures = JSON.parse(fs.readFileSync(path.join(absolute, 'tests/fixtures.json'), 'utf8'));
const [nodeID, choiceID] = block.split('/');
const node = DATA.nodes.find(n => n.id === nodeID);
const source = choiceID ? node?.choices.find(c => c.id === choiceID)?.dialogue : node?.lines;
if (!source?.[lineNumber-1]) throw Error('Неизвестный адрес реплики.');
const meeting = nodeID.split('-')[0], stageIndex = DATA.order.indexOf(meeting);
for (const [id, pick] of picks) {
  if (!id.startsWith(meeting+'-') || !DATA.nodes.find(n=>n.id===id)?.choices.some(c=>c.id===pick))
    throw Error('Неизвестный выбор в этой встрече: ' + id + '=' + pick);
}
const target = block + ' / реплика ' + lineNumber;
const contexts = new Map();
let tried = 0, witnessed = 0;
for (const f of fixtures) {
  if (seed !== undefined && f.seed !== seed) continue;
  tried++;
  const stage = f.stages[stageIndex], prior = f.stages.slice(0, stageIndex);
  const gender = f.seed % 2 ? 'female' : 'male';
  let game = apply(fresh(), {type:'setup', name:'Тест', gender});
  game.tutorial.stage = 'done';
  game.history = Object.fromEntries(prior.map(h=>[h.meeting,h.state]));
  game.completed = prior.map(h=>h.meeting);
  game.courses = f.stages.slice(0,stageIndex+1).flatMap(h=>h.purchases);
  game.balance = prior.length*1000 - DATA.courses.filter(c=>game.courses.includes(c.id)).reduce((sum,c)=>sum+c.price,0);
  game = apply(game,{type:'start'});
  const tail = [], used = new Set(), route = [];
  while (game.active) {
    const a = game.active;
    if (a.phase === 'choice') {
      const pick = picks.get(a.node) ?? stage.picks[a.node] ?? a.options[0];
      if (!a.options.includes(pick)) break;
      if (picks.has(a.node)) used.add(a.node);
      route.push(a.node+'/'+pick);
      game = apply(game,{type:'choose',id:pick});
    } else {
      const row = currentScreen(game), ref = dialogueReference(game);
      const text = ref+' | '+row.speaker+' | '+form(row.text,gender);
      if (ref === target) {
        if (used.size !== picks.size) break;
        witnessed++;
        const context = [...tail, '▷ '+text].join('\n');
        if (!contexts.has(context)) contexts.set(context,{seed:f.seed,route:route.join(' → ')});
        break;
      }
      tail.push(text);
      if (tail.length > before) tail.shift();
      game = apply(game,{type:'next'});
    }
  }
}
if (!tried) throw Error('Нет таких историй в fixtures.json.');
for (const [text, witness] of contexts) {
  console.log('\nИстория '+witness.seed+' | '+witness.route+'\n'+text);
}
console.log('\nДостигли реплики: '+witnessed+' из '+tried+' историй. Различных видимых контекстов в выборке: '+contexts.size+'.');
