import assert from 'node:assert/strict';
import {fresh,apply,validSave} from '../dist/engine.js';
let s=apply(fresh(),{type:'setup',name:'Тест',gender:'female'});
for(const action of [{type:'tutorialVisit',page:'library'},{type:'tutorialNext'},{type:'tutorialVisit',page:'notebook'},{type:'tutorialNext'},{type:'start'},{type:'next'}])s=apply(s,action);
const before=structuredClone(s);
const reset=apply(s,{type:'reset'});
assert.deepEqual(reset,{...fresh(),revision:s.revision+1});
assert.deepEqual(s,before);
assert.ok(validSave(reset));
assert.throws(()=>apply(reset,{type:'next'}));
assert.throws(()=>apply(reset,{type:'start'}));
let restart=apply(JSON.parse(JSON.stringify(reset)),{type:'setup',name:'Новый',gender:'male'});
assert.equal(restart.tutorial.stage,'library');
assert.equal(restart.profile.name,'Новый');
// A finished campaign must clear the same data, including all purchases/notes.
const finished={...s,active:null,completed:['M1','A1','V1'],balance:3000,history:{M1:{session_complete:true}},courses:['test'],ownedNotes:['test'],reading:{test:{read:true}},notebook:[{text:'old'}],receipt:{income:1000},settings:{large:true}};
assert.deepEqual(apply(finished,{type:'reset'}),{...fresh(),revision:finished.revision+1});
console.log('Reset during session, full clear, revision, reload and restart passed.');
