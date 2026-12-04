import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {DATA,apply,fresh,dialogueReference,currentScreen} from '../dist/engine.js';
import {cohort} from '../dist/comparison.js';
import {trackScreen,playtestEvents} from '../dist/playtest.js';
import {comparisonSync} from '../dist/comparison-sync.js';
import '../scripts/build.mjs';
const {default:worker}=await import('../dist/server/index.js');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const db=new DatabaseSync(':memory:');
for(const f of ['0000_shared_decisions','0001_playtest','0003_survey_results','0004_public_launch'])db.exec(read('../drizzle/'+f+'.sql'));
const binding={
  prepare(sql){return {bind(...args){const statement=db.prepare(sql);return {
    run:()=>statement.run(...args),all:()=>statement.all(...args)
  };}};},
  async batch(statements){
    db.exec('BEGIN');
    try {const results=statements.map(s=>({results:s.all()}));db.exec('COMMIT');return results;}
    catch(e){db.exec('ROLLBACK');throw e;}
  }
};
async function post(action,body,status=200){
  const req=new Request('https://test.local/api/comparison/'+action,{method:'POST',
    headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const res=await worker.fetch(req,{DB:binding});assert.equal(res.status,status,JSON.stringify(body).slice(0,200));
}
const packets=[];
let save=fresh(),screens=[];
function step(action){const next=apply(save,action);packets.push(...playtestEvents(save,next,action));save=next;}
step({type:'setup',name:'Имя для теста',gender:'female'});
const run=save.comparison.run;
for(const page of ['library','notebook']){step({type:'tutorialVisit',page});step({type:'tutorialNext'});}
step({type:'start'});
let chose=false;
while(save.active.meeting==='M1'){
  const a=save.active, line=a.phase==='choice'?a.context:currentScreen(save);
  const screen={node:a.node,ref:dialogueReference(save),text:line?.text??'',speaker:line?.speaker??'Интерфейс',
    options:a.phase==='choice'?[...a.options]:[],choice:a.pending};
  screens=trackScreen(screens,screen);assert.equal(trackScreen(screens,screen),screens);
  if(chose) break;
  const action=a.phase==='choice'?{type:'choose',id:a.options[0]}:{type:'next'};
  if(action.type==='choose'&&a.node==='M1-02')chose=true;
  step(action);
}
assert.deepEqual(packets.filter(e=>e.kind==='game').map(e=>e.target),['started','tutorial_done','first_choice']);
assert.ok(packets.some(e=>e.target==='M1-02'));
assert.equal(screens.length,5);
assert.ok(!JSON.stringify(screens).includes('Имя для теста'));
await post('events',{run,version:cohort,events:packets});
await post('events',{run,version:cohort,events:packets.toReversed()});
assert.equal(db.prepare('SELECT count(*) n FROM playtest_events').get().n,packets.length);
await post('events',{run,version:cohort,events:[{...packets[0],target:'garbage'}]},400);
const base={run,version:cohort,kind:'survey',purchase:null,completed:0,testRun:false,reason:null,detail:'',review:'',context:[]};
for(const purchase of ['yes','no','unsure',null]){
  const form={...base,id:crypto.randomUUID(),purchase,review:purchase?'':'Хочу больше историй'};
  await post('feedback',form);await post('feedback',form);
}
const problem={...base,id:crypto.randomUUID(),kind:'issue',reason:'continuity',context:screens};
await post('feedback',problem);await post('feedback',{...problem,context:[{...screens.at(-1),node:'X9-00'}]},400);
await post('feedback',{...base,id:crypto.randomUUID()},400);
assert.equal(db.prepare('SELECT count(*) n FROM playtest_feedback').get().n,5);
const row=db.prepare("SELECT * FROM playtest_feedback WHERE kind='issue'").get();
assert.equal(row.location,screens.at(-1).ref);assert.deepEqual(JSON.parse(row.context),screens);
// A report from the office must work even before the first meeting; a section
// visited mid-session must not inherit the previous line of dialogue.
for(const [page,expected] of [['home','Кабинет'],['notebook','Блокнот']]){
  const report={...base,id:crypto.randomUUID(),kind:'issue',page,reason:'technical',context:[]};
  await post('feedback',report);
  const savedReport=db.prepare('SELECT location,context FROM playtest_feedback WHERE id=?').get(report.id);
  assert.equal(savedReport.location,expected);assert.deepEqual(JSON.parse(savedReport.context),[]);
  await post('feedback',{...report,page:'session'},400);
  await post('feedback',{...report,context:screens},400);
  await post('feedback',{...report,page:'unknown'},400);
}
db.exec(read('../docs/playtest-metrics.sql'));
await post('exclude',{run});await post('events',{run,version:cohort,events:packets});
await post('feedback',{...problem,id:crypto.randomUUID()});
assert.equal(db.prepare('SELECT count(*) n FROM playtest_events').get().n,0);
assert.equal(db.prepare('SELECT sum(test_run) n FROM playtest_feedback').get().n,8);
for (const report of [{page:'home',context:[]},{page:'session',context:screens}]) {
  const id=crypto.randomUUID();
  await post('feedback',{...base,...report,id,kind:'issue',reason:'text'});
  assert.equal(db.prepare('SELECT reason FROM playtest_feedback WHERE id=?').get(id).reason,'text');
}
const survey={name:'Мира',stage:'Во время первой встречи с Мариной'};
const draft={...base,id:crypto.randomUUID(),page:'settings',survey,review:'Мой отзыв'};
await post('feedback',draft);
const surveyRow=id=>db.prepare('SELECT * FROM playtest_feedback WHERE id=?').get(id);
assert.equal(surveyRow(draft.id).player_name,'Мира');
assert.equal(surveyRow(draft.id).stage,survey.stage);
assert.equal(surveyRow(draft.id).location,'Настройки');
assert.equal(surveyRow(draft.id).final_results,null);
const results={clients:[
  {meeting:'M3',achieved:true,detail:'Первая развязка',ending:'continue'},
  {meeting:'A3',achieved:false,detail:'Вторая развязка',ending:'pause'},
  {meeting:'V3',achieved:false,detail:'Третья развязка',ending:null}
],awards:['one-example']};
const finalReview={...draft,id:crypto.randomUUID(),page:'final',completed:9,survey:{...survey,stage:'Прохождение завершено',results}};
await post('feedback',finalReview);
const final=JSON.parse(surveyRow(finalReview.id).final_results);
assert.deepEqual(final.clients.map(c=>c.achieved),[true,false,false]);
assert.equal(final.clients[0].ending,'Марина хочет продолжить встречи.');
assert.equal(final.clients[2].ending,null);
assert.deepEqual(final.awards,['Возьмём вторник']);
await post('feedback',{...finalReview,page:'settings'},400);
await post('feedback',{...finalReview,completed:8},400);
await post('feedback',{...finalReview,survey:{...survey,results:{...results,clients:[]}}},400);
assert.equal(surveyRow(problem.id).player_name,null);
const storage=Object.create({getItem(k){return this[k]??null;},setItem(k,v){this[k]=v;},removeItem(k){delete this[k];}});
let online=false;
const delivered=[];
const sync=comparisonSync(storage,()=>run,async(action,body)=>{
  if(!online)throw Error('offline');assert.equal(action,'events');delivered.push(...body.events);
});
const additions=DATA.nodes.slice(0,31).map(n=>({kind:'scene',target:n.id,occurred:12345}));
sync.events({run},cohort,additions);sync.events({run},cohort,additions);await sync.flush();
assert.ok(Object.keys(storage).length);online=true;await sync.flush();
assert.deepEqual(delivered,additions);assert.equal(Object.keys(storage).length,0);
console.log('Verified scene context, survey branches, first substantive choice, SQL reports, deduplication, offline batching and exclusion.');
