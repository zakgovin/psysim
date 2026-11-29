import assert from 'node:assert/strict';import {DATA,migrate,fresh} from '../dist/engine.js';import {characterFor} from '../dist/characters.js';import changes from '../dist/anton-wording-updates.js';import {existsSync} from 'node:fs';
const state=(node,index=0,phase='lines',pending=null)=>({meeting:'A1',node,index,phase,pending,queue:DATA.nodes.find(n=>n.id===node).lines});
assert.equal(characterFor(state('A1-00I')).look,'seated');assert.equal(characterFor(state('A1-00I')).phoneOnArmrest,true);
assert.equal(characterFor(state('A1-03A',3)).look,'seated');assert.equal(characterFor(state('A1-03A',4)).look,'showing');assert.equal(characterFor(state('A1-03A',0,'choice')).look,'showing');assert.equal(characterFor(state('A1-03A',1,'dialogue','meaning')).look,'showing');
const reading=DATA.nodes.find(n=>n.id==='A1-04').lines.findIndex(l=>l.portrait==='reading'),putDown=DATA.nodes.find(n=>n.id==='A1-04').lines.findIndex(l=>l.portrait==='seated');assert.equal(characterFor(state('A1-04',reading)).look,'reading');assert.equal(characterFor(state('A1-04',reading)).phoneOnArmrest,false);assert.equal(characterFor(state('A1-04',putDown)).look,'seated');assert.equal(characterFor(state('A1-04',putDown)).phoneOnArmrest,true);
assert.equal(characterFor(state('A1-08',1,'dialogue','explore')).look,'thoughtful');assert.equal(characterFor(state('A1-END')),null);
for(const a of [state('A1-00I'),state('A1-03A',4),state('A1-04',reading),state('A1-08',1,'dialogue','explore')]){assert.deepEqual(characterFor(JSON.parse(JSON.stringify(a))),characterFor(a));assert.ok(existsSync('dist/client/'+characterFor(a).src));}
const [old,text]=Object.entries(changes)[0],s=fresh();s.active={...state('A1-00I'),queue:[{speaker:'Психолог',text:old}],context:{speaker:'Психолог',text:old},state:{strain:true,practice_result:''}};const expected=structuredClone(s);expected.active.queue[0].text=text;expected.active.context.text=text;assert.deepEqual(migrate(s),expected);assert.equal(s.active.queue[0].text,old);assert.deepEqual(migrate(migrate(s)),expected);
console.log('Anton poses, phone continuity, exit, reload and text-only saved queue migration passed.');
// The photo entry retains the phone; the other entries pick it up only once.
const {matches}=await import('../dist/engine.js');
for(const entry of ['trigger','meetings','expectations']){
 const queue=DATA.nodes.find(n=>n.id==='A1-04').lines.filter(l=>matches(l.when,{entry}));
 const views=queue.map((_,index)=>characterFor({meeting:'A1',node:'A1-04',phase:'lines',queue,index}));
 assert.equal(queue.filter(l=>l.text.includes('берёт телефон с подлокотника')).length,entry==='trigger'?0:1);
 assert.equal(queue.filter(l=>l.text.includes('поворачивает телефон к себе')).length,entry==='trigger'?1:0);
 if(entry==='trigger')assert.equal(views[0].look,'showing');
 const down=queue.findIndex(l=>l.text.includes('кладёт телефон обратно'));
 assert.ok(down>0);
 for(let i=1;i<down;i++)assert.equal(views[i].phoneOnArmrest,false);
 assert.equal(views[down].phoneOnArmrest,true);
}
const legacy=fresh();legacy.active={meeting:'A1',node:'A1-04',contentRevision:2,state:{entry:'trigger',practice_result:''},phase:'lines',index:1,queue:[{text:'Вот после этой фотографии я и написал. Сейчас прочитаю, как было.',portrait:'seated'},{text:'Антон берёт телефон с подлокотника и открывает переписку.',portrait:'reading'}]};legacy.sceneCheckpoints=[{active:structuredClone(legacy.active)}];
const migrated=migrate(legacy);
for(const active of [migrated.active,migrated.sceneCheckpoints[0].active]){assert.equal(active.queue[0].portrait,'showing');assert.equal(active.queue[1].text,'Антон поворачивает телефон к себе и открывает переписку.');assert.equal(active.index,1);}
assert.deepEqual(migrate(migrated),migrated);
console.log('All three A1-04 entries and saved/checkpoint phone continuity passed.');
