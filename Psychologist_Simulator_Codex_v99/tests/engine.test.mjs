import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DATA,apply,fresh,validSave,currentScreen,choices,result} from '../dist/engine.js';
const fixtures=JSON.parse(fs.readFileSync(new URL('./fixtures.json',import.meta.url)));
let steps=0,meetings=0;
function tutorial(s){for(const a of [{type:'tutorialVisit',page:'library'},{type:'tutorialNext'},{type:'tutorialVisit',page:'notebook'},{type:'tutorialNext'}])s=apply(s,a);return s;}
for(const fixture of fixtures){
 let s=apply(fresh(),{type:'setup',gender:fixture.seed%2?'female':'male',name:'Тест'});
 s=tutorial(s);assert.throws(()=>result(s));assert.throws(()=>apply(s,{type:'buy',id:'scaling'}));
 for(const stage of fixture.stages){
  for(const id of stage.purchases)s=apply(s,{type:'buy',id});
  s=apply(s,{type:'start'});assert.equal(s.active.meeting,stage.meeting);
  assert.throws(()=>apply(s,{type:'read',id:'B01'}));assert.throws(()=>apply(s,{type:'buy',id:'L01'}));assert.throws(()=>apply(s,{type:'start'}));
  let guard=0;
  while(s.active){
   assert.ok(++guard<600);steps++;
   if(s.active.phase==='choice'){
    const id=stage.picks[s.active.node];assert.ok(choices(s).some(c=>c.id===id),s.active.node+'/'+id);
    s=apply(s,{type:'choose',id});
    if(s.active?.phase==='dialogue')assert.throws(()=>apply(s,{type:'choose',id}));
   }else s=apply(s,{type:'next'});
   if(guard%9===0){const copy=JSON.parse(JSON.stringify(s));assert.ok(validSave(copy));assert.deepEqual(currentScreen(copy),currentScreen(s));s=copy;}
  }
  for(const [k,v] of Object.entries(stage.state))assert.deepEqual(s.history[stage.meeting][k],v,stage.meeting+'.'+k);
  for(const text of stage.notes)assert.ok(s.notebook.some(n=>n.client===stage.meeting[0]&&n.text===text),'Missing notebook '+text);
  assert.equal(s.receipt.income,1000);const balance=s.balance;assert.throws(()=>apply(s,{type:'next'}));assert.equal(s.balance,balance);s=apply(s,{type:'dismissReceipt'});meetings++;
 }
 assert.equal(s.balance,fixture.balance);assert.equal(result(s),fixture.result);assert.throws(()=>apply(s,{type:'start'}));assert.ok(validSave(s));
}
let s=apply(fresh(),{type:'setup',gender:'female'});s=tutorial(s);s=apply(s,{type:'start'});
assert.equal(s.notebook.filter(n=>n.source==='M1-01').length,0,'No not-yet-read disclosures');
const out={campaigns:fixtures.length,meetings,screenTransitions:steps,referenceParity:true,notebookParity:true,reloadSnapshots:true,purchaseGuards:true,finalOnlyOutcome:true,noReplay:true};
fs.writeFileSync(new URL('./results.json',import.meta.url),JSON.stringify(out,null,2));console.log(out);
