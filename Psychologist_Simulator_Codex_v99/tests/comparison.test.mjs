import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {DATA,fresh,apply} from '../dist/engine.js';
import {cohort,cardsFor,highlights,minPeers,closing} from '../dist/comparison.js';
import {comparisonSync} from '../dist/comparison-sync.js';
import '../scripts/build.mjs';
const {default:worker}=await import('../dist/server/index.js');
const fixtures=JSON.parse(readFileSync(new URL('./fixtures.json',import.meta.url)));
let save=apply(fresh(),{type:'setup',name:'Личное имя',gender:'female'});
save.tutorial.stage='done';
for (const stage of fixtures.find(f=>f.stages.some(stage=>stage.picks['M2-04']==='scale')).stages) {
  for (const id of stage.purchases) save=apply(save,{type:'buy',id});
  save=apply(save,{type:'start'});
  while (save.active) {
    const a=save.active;
    save=apply(save,a.phase==='choice'?{type:'choose',id:stage.picks[a.node]}:{type:'next'});
  }
  save=apply(save,{type:'dismissReceipt'});
}
const cards=cardsFor(save,DATA);
assert.equal(cards.length,Object.keys(highlights).length+3);
assert.ok(!cards.some(card=>card.node==='M2-04'));
for(const [node,title] of Object.entries(highlights)){
  const entry=DATA.nodes.find(n=>n.id===node);
  for(const choice of entry.choices){
    const meeting=node.split('-')[0];
    const record={completed:[meeting],history:save.history,
      comparison:{meetings:{[meeting]:{...save.comparison.meetings[meeting],decisions:[{node,choice:choice.id}]}}}};
    const card=cardsFor(record,DATA).find(c=>c.node===node);
    if (node==='M3-05') {
      for (const line of choice.dialogue.filter(l=>l.speaker==='Марина')) assert.ok(line.decisionSummary);
      assert.equal(card.title, choice.id==='repeat'
        ? 'Что происходит, когда Марина ищет слова, которые точно никого не обидят?'
        : 'Что Марина хочет выяснить, прежде чем дать ответ?');
    } else if (node==='V2-06' && ['speak','limited_trial'].includes(choice.id)) {
      assert.equal(card.title,'Кто представит примеры Веры на презентации?');
    } else assert.equal(card.title,title);
    assert.notEqual(card.label,choice.label,node+'/'+choice.id);
  }
}
const {run,meetings}=save.comparison;
assert.equal(Object.keys(meetings).length,9);
assert.equal(meetings.M2.decisions.find(d=>d.node==='M2-04').choice,'scale');
assert.ok(!JSON.stringify(meetings).includes('Личное имя'));
const legacy=structuredClone(save);delete legacy.comparison;
assert.deepEqual(cardsFor(legacy,DATA),cards);
const testRun=apply(apply(save,{type:'settings',developer:true}),{type:'resetScene',node:'M2-04'});
assert.ok(testRun.comparison.excluded);
assert.deepEqual(Object.keys(testRun.comparison.meetings),['M1','A1','V1']);
assert.deepEqual(closing('M3',{goal:true,pressure_pending:false,old_doubt_pending:false,guarantee_pending:true}),'doubt');

const db=new DatabaseSync(':memory:');
for (const migration of ['0000_shared_decisions','0001_playtest']) db.exec(readFileSync(new URL('../drizzle/'+migration+'.sql',import.meta.url),'utf8'));
// D1's batch contract is atomic. Exercise the actual Worker SQL against SQLite.
const binding={
  prepare(sql){return {bind(...values){return {sql,values,run:()=>db.prepare(sql).run(...values)};}};},
  async batch(statements){
    db.exec('BEGIN');
    try {
      const out=statements.map(({sql,values})=>({results:db.prepare(sql).all(...values)}));
      db.exec('COMMIT');return out;
    } catch(e){db.exec('ROLLBACK');throw e;}
  }
};
async function call(action,body,status=200) {
  const req=new Request('https://example.test/api/comparison/'+action,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const res=await worker.fetch(req,{DB:binding});assert.equal(res.status,status);return res.json();
}
const pack=(id,key)=>({run:id,...structuredClone(meetings[key])});
// Simulate the installed database, including a tester who still has queued reports.
const prelaunch=crypto.randomUUID();
const milestone={run:prelaunch,version:cohort,events:[{kind:'game',target:'started',occurred:1}]};
const feedbackRows=()=>db.prepare('SELECT * FROM playtest_feedback ORDER BY id').all();
for(const meeting of ['M1','M2','M3']) await call('meeting',pack(prelaunch,meeting));
await call('events',milestone);
db.exec(readFileSync(new URL('../drizzle/0003_survey_results.sql',import.meta.url),'utf8'));
await call('feedback',{id:crypto.randomUUID(),run:prelaunch,version:cohort,kind:'survey',purchase:'yes',
  completed:3,testRun:false,detail:'',review:'Отзыв из плейтеста'});
await call('feedback',{id:crypto.randomUUID(),run:prelaunch,version:cohort,kind:'issue',page:'home',
  reason:'text',context:[],completed:3,testRun:false,detail:'Сообщение из плейтеста',review:''});
const feedbackBefore=feedbackRows();
const statsTables=['meeting_reports','comparison_votes','playtest_events'];
function statsCounts(){return statsTables.map(table=>db.prepare('SELECT COUNT(*) AS n FROM '+table).get().n);}
assert.ok(statsCounts().every(count=>count>0));
db.exec(readFileSync(new URL('../drizzle/0004_public_launch.sql',import.meta.url),'utf8'));
assert.deepEqual(statsCounts(),[0,0,0]);
for(const id of [prelaunch, crypto.randomUUID()]){
  for(const meeting of ['M1','M2','M3']) await call('meeting',pack(id,meeting));
  await call('events',{...milestone,run:id});
}
assert.deepEqual(statsCounts(),[0,0,0]);
assert.deepEqual(feedbackRows(),feedbackBefore);
await call('events',{...milestone,run});
assert.deepEqual(statsCounts(),[0,0,1]);

const skill={version:cohort,node:'M2-04',choice:'scale'};
const last=cards.find(r=>r.node==='M3-ending');
const counts=async(id=null)=>(await call('summary',{run:id,rows:[skill,last]})).samples;
await call('meeting',pack(run,'M2'));await call('meeting',pack(run,'M2'));
assert.deepEqual(await counts(),[null,null]);
// The final client cards count all eligible runs, including the first player's own run.
const outcomeCounts=async (...rows)=>(await call('outcomes',{rows})).samples;
assert.deepEqual(await outcomeCounts(last),[null]);
await call('outcomes',{rows:[skill]},400);
const first='release-'+crypto.randomUUID();
const otherEnding={...last,choice:last.choice==='pause'?'continue':'pause'};
await call('meeting',pack(first,'M3'));
await call('meeting',pack(first,'M1'));
assert.deepEqual(await outcomeCounts(last),[null]);
await call('meeting',pack(first,'M2'));
await call('meeting',pack(first,'M2'));
assert.deepEqual(await outcomeCounts(last,otherEnding),[{matched:1,total:1},{matched:0,total:1}]);
await call('exclude',{run:first});
assert.deepEqual(await outcomeCounts(last),[null]);
const peers=[];
for (let i=0;i<minPeers;i++) {
  const id='release-'+crypto.randomUUID();peers.push(id);
  const p=pack(id,'M2');
  if (i%2) p.decisions.find(d=>d.node===skill.node).choice='base';
  await call('meeting',p);
  // An outcome arrives before its first two meetings, and joins its cohort later.
  await call('meeting',pack(id,'M3'));await call('meeting',pack(id,'M1'));
}
assert.deepEqual(await counts(run),[{matched:5,total:10},{matched:10,total:10}]);
// Rebuild the new charts from earlier reports without adding repeat votes.
const decision=cards.find(c=>c.node==='M2-06');
const samples=async()=>(await call('summary',{run,rows:[decision]})).samples;
const storyCounts=await samples();
assert.deepEqual(storyCounts,[{matched:10,total:10}]);
db.exec("DELETE FROM comparison_votes WHERE node IN ('M2-06','M3-05')");
assert.deepEqual(await samples(),[null]);
const backfill=readFileSync(new URL('../drizzle/0002_story_decisions.sql',import.meta.url),'utf8');
db.exec(backfill);db.exec(backfill);
assert.deepEqual(await samples(),storyCounts);
const modernA3=pack(run,'A3');
const modernVersion=modernA3.version;
const oldA3={...modernA3,version:cohort,run:'release-'+crypto.randomUUID(),decisions:[{node:'A3-04',choice:'choice',options:['choice','condition']}]};
await call('meeting',modernA3);await call('meeting',oldA3);
await call('meeting',{...modernA3,version:cohort},400);
await call('meeting',{...oldA3,version:modernVersion},400);
for(const id of [run,oldA3.run]){await call('meeting',pack(id,'A2'));await call('meeting',pack(id,'A1'));}
const antonVotes=db.prepare("SELECT version,node FROM comparison_votes WHERE node LIKE 'A3-%' GROUP BY version,node").all();
assert.deepEqual(antonVotes.map(v=>[v.version,v.node]),[[modernVersion,'A3-18'],[modernVersion,'A3-ending'],[cohort,'A3-04'],[cohort,'A3-ending']]);
const conflicting=pack(peers[0],'M2');
conflicting.decisions.find(d=>d.node===skill.node).choice='body';
await call('meeting',conflicting);
assert.deepEqual((await counts(run))[0],{matched:5,total:10});
for (let i=0;i<3;i++) {
  const id='release-'+crypto.randomUUID(),p=pack(id,'M2'),d=p.decisions.find(d=>d.node===skill.node);
  d.choice='base';d.options=['base','body'];
  await call('meeting',p);
}
assert.deepEqual((await counts(run))[0],{matched:5,total:10});
await call('exclude',{run:peers[2]});await call('meeting',pack(peers[2],'M2'));await call('exclude',{run:peers[2]});
assert.deepEqual(await counts(run),[null,null]);
assert.equal(db.prepare('SELECT count(*) n FROM meeting_reports WHERE run=?').get(peers[2]).n,0);
assert.equal(db.prepare('SELECT count(*) n FROM comparison_votes WHERE run=?').get(peers[2]).n,0);
await call('meeting',{...pack(run,'M2'),decisions:[]},400);
await call('summary',{run,rows:[{...skill,node:'M1-no'}]},400);
const storage=Object.create({
  getItem(k){return this[k]??null;},setItem(k,v){this[k]=v;},removeItem(k){delete this[k];}
});
let online=false,current=run;
const sent=[];
const sync=comparisonSync(storage,()=>current,async(action,body)=>{
  if(!online) throw new Error('offline');
  sent.push([action,body.run]);
});
sync.stage(save);await sync.flush();assert.equal(Object.keys(storage).length,9);
current=null;sync.forgetSent(run);online=true;await sync.flush();
assert.equal(sent.length,9);assert.equal(Object.keys(storage).length,0);
current=run;sync.stage(save);await sync.flush();sync.stage(save);await sync.flush();
assert.equal(sent.length,18);sync.stage(testRun);await sync.flush();
assert.deepEqual(sent.at(-1),['exclude',run]);assert.equal(Object.keys(storage).length,1);
console.log('Verified all nine packets, story decisions and endings, old saves, sample denominators, retries, late exclusions and offline reset.');
