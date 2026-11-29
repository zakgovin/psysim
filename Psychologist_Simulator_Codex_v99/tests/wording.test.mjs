import assert from 'node:assert/strict';
import {fresh,migrate} from '../dist/engine.js';
import updates from '../dist/wording-updates.js';
const [oldText,newText]=Object.entries(updates).find(([old])=>old.startsWith('Можно рассказать один случай'));
const s=fresh();s.active={meeting:'M1',node:'M1-01',phase:'dialogue',index:0,queue:[{speaker:'Психолог',text:oldText,when:{test:true}}],context:{speaker:'Психолог',text:oldText},state:{strain:true},pending:'outline'};
const expected=structuredClone(s);expected.active.queue[0].text=newText;expected.active.context.text=newText;
assert.deepEqual(migrate(s),expected);assert.equal(s.active.queue[0].text,oldText);assert.deepEqual(migrate(migrate(s)),expected);
s.active.meeting='A1';assert.deepEqual(migrate(s),s);
console.log('Saved M1 wording updates without changing progress; other meetings and source save untouched.');
