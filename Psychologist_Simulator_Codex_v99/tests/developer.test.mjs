import assert from 'node:assert/strict';
import {fresh,apply,DATA,dialogueReference,migrate} from '../dist/engine.js';
let s=fresh();assert.equal(s.settings.developer,false);s=apply(s,{type:'settings',large:true});s=apply(s,{type:'settings',developer:true});assert.deepEqual(s.settings,{large:true,developer:true});s=apply(s,{type:'settings',large:false});assert.equal(s.settings.developer,true);
const node=DATA.nodes.find(n=>n.id==='M1-12'), i=node.lines.findIndex(l=>l.when?.focus==='load');
s.active={meeting:'M1',node:node.id,phase:'lines',queue:[node.lines[i]],index:0};assert.equal(dialogueReference(s),'M1-12 / реплика '+(i+1));assert.equal(dialogueReference(migrate(JSON.parse(JSON.stringify(s)))),dialogueReference(s));
const choice=DATA.nodes.find(n=>n.id==='M1-01').choices.find(c=>c.id==='outline');s.active={meeting:'M1',node:'M1-01',phase:'dialogue',pending:'outline',queue:choice.dialogue,index:1};assert.equal(dialogueReference(s),'M1-01/outline / реплика 2');s.active.phase='choice';assert.equal(dialogueReference(s),'M1-01 / выбор');
s=apply(s,{type:'reset'});assert.equal(s.settings.developer,false);assert.equal(dialogueReference(s),'');
console.log('Developer setting, independent text size, stable conditional/branch references, reload and reset passed.');
