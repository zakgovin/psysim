import assert from 'node:assert/strict';import fs from 'node:fs';import * as now from '../dist/engine.js';
const step=(api,s)=>api.apply(s,s.active.phase==='choice'?{type:'choose',id:s.active.options[0]}:{type:'next'});
let s=JSON.parse(fs.readFileSync(new URL('./a1-legacy-save.json',import.meta.url)));
const original=structuredClone(s);const prepared=now.apply(s,{type:'prepareSceneReset'});
assert.deepEqual(prepared.active.queue,now.migrate(original).active.queue);assert.equal(prepared.active.index,original.active.index);assert.deepEqual(prepared.notebook,original.notebook);assert.equal(prepared.balance,original.balance);
assert.deepEqual(prepared.sceneCheckpoints.filter(c=>c.active.meeting==='A1').map(c=>c.active.node),['A1-00I']);
let reset=now.apply(prepared,{type:'resetScene',node:'A1-00I'});assert.equal(reset.active.contentRevision,2);assert.equal(reset.balance,1000);assert.equal(reset.active.index,0);assert.deepEqual(reset.history,s.history);assert.deepEqual(reset.profile,s.profile);assert.ok(reset.active.queue.some(l=>l.text.includes('Кирилл, ему четырнадцать')));assert.ok(!reset.notebook.some(n=>n.meeting==='A1'));assert.ok(now.validSave(reset));
// Direct reset from a previously recorded old checkpoint also starts the new introduction.
const direct=now.apply(s,{type:'resetScene',node:'A1-00I'});assert.equal(direct.active.contentRevision,2);assert.equal(direct.revision,s.revision+1);
// A pre-checkpoint save must get the same restart opportunity.
const legacy=structuredClone(s);delete legacy.sceneCheckpoints;assert.ok(now.apply(legacy,{type:'prepareSceneReset'}).sceneCheckpoints.some(c=>c.active.node==='A1-00I'));
// Continuing an in-progress legacy dialogue is still possible, without a forced reset.
let continued=now.migrate(s);while(continued.active)continued=step(now,continued);assert.equal(continued.completed.at(-1),'A1');
assert.deepEqual(s,original);console.log('Real prior-version save: uninterrupted continuation, A1 restart with/without checkpoints, profile/M1/payment preserved.');
