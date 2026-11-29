import assert from 'node:assert/strict';import {characterFor} from '../dist/characters.js';import {DATA} from '../dist/engine.js';import {existsSync} from 'node:fs';
const pose=(node,index=0,phase='lines')=>characterFor({meeting:'M1',node,index,phase,queue:DATA.nodes.find(n=>n.id===node).lines});
assert.equal(characterFor(null),null);assert.equal(pose('M1-01').look,'seated-attentive');assert.equal(pose('M1-02',0).look,'phone-reading');assert.equal(pose('M1-02',1).look,'phone-reading');assert.equal(pose('M1-02',2).look,'phone-lap');assert.equal(pose('M1-02',0,'choice').look,'phone-lap');assert.equal(pose('M1-03A').look,'phone-lap');
const phoneScene = DATA.nodes.find(node => node.id === 'M1-02').lines;
const resting = phoneScene.findIndex(line => line.speaker === 'Ремарка' && line.text.includes('на колени'));
assert.ok(resting > 0, 'Марина сначала читает с телефона и лишь затем кладёт его на колени');
assert.match(phoneScene[resting - 1].text, /Смотрю на свои записи/);
assert.equal(pose('M1-02', resting - 1).look, 'phone-reading');
assert.equal(pose('M1-02', resting).look, 'phone-lap');
for(const node of ['M1-06R','M1-11L']){assert.equal(pose(node).look,'phone-reading');assert.equal(pose(node,0,'choice').look,'phone-reading');assert.equal(pose(node,0,'dialogue').look,'phone-lap');}
assert.equal(pose('M1-11T').look,'phone-lap');assert.equal(pose('M1-14',2).look,'phone-lap');assert.equal(pose('M1-14',3).look,'standing');assert.equal(characterFor({meeting:'M2',node:'M2-01',queue:[],index:0,phase:'lines'}).look,'seated-attentive');
for(const [node,index] of [['M1-02',0],['M1-02',2],['M1-14',3]]){const a={meeting:'M1',node,index,phase:'lines',queue:DATA.nodes.find(n=>n.id===node).lines};assert.deepEqual(characterFor(JSON.parse(JSON.stringify(a))),characterFor(a));assert.ok(existsSync('dist/client/'+characterFor(a).src));}
console.log('Phone poses, branches, departure, reload, asset paths and meeting isolation passed.');
