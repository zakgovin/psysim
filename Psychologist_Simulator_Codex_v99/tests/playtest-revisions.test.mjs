import assert from 'node:assert/strict';
import {DATA,apply,fresh,currentScreen,clientOutcomes,matches} from '../dist/engine.js';
import {readFileSync} from 'node:fs';

const fixtures=JSON.parse(readFileSync(new URL('./fixtures.json',import.meta.url)));
for(const fixture of fixtures){
  const history=Object.fromEntries(fixture.stages.map(s=>[s.meeting,s.state]));
  const outcomes=clientOutcomes({completed:DATA.order,history});
  assert.equal(outcomes.filter(r=>r.achieved).length,fixture.result);
  for(const item of outcomes)assert.ok(item.detail);
}
function visit(meeting,picks,inspect){
  let s=apply(fresh(),{type:'setup',name:'Игрок',gender:'female'});
  s.tutorial.stage='done';
  const previous=fixtures[0].stages.slice(0,DATA.order.indexOf(meeting));
  s.completed=previous.map(m=>m.meeting);s.balance=1000*previous.length;
  s.history=Object.fromEntries(previous.map(m=>[m.meeting,m.state]));
  s=apply(s,{type:'start'});
  while(s.active){
    const a=s.active;inspect(a,currentScreen(s));
    if(a.phase==='choice'){
      const id=picks[a.node]??a.options[0];
      assert.ok(a.options.includes(id));s=apply(s,{type:'choose',id});
    }else s=apply(s,{type:'next'});
  }
  return s;
}
const nodesSeen=new Set();
const anton=visit('A2',{'A2-06':'none'},a=>nodesSeen.add(a.node));
assert.ok(nodesSeen.has('A2-07')&&!nodesSeen.has('A2-06B'));
assert.ok(!anton.notebook.some(n=>n.source==='A2-06B'));
const vera=visit('V1',{'V1-08':'deadline','V1-09':'none','V1-10':'keep'},()=>{});
assert.equal(vera.history.V1.goal_imposed,false);
assert.equal(vera.history.V1.task,'none');
assert.ok(!vera.notebook.some(n=>n.text.includes('Вера предпочитает обращение на')));
const cases=DATA.nodes.find(n=>n.id==='V1-09').choices;
assert.equal(matches(cases.find(c=>c.id==='one_example').when,{exception_used:false}),false);
assert.equal(matches(cases.find(c=>c.id==='one_example').when,{exception_used:true}),true);
for(const n of DATA.library){
  assert.ok(n.summary);assert.ok(n.sections.at(-1).paragraphs.length>=2);
  assert.ok(n.sources.length&&n.sources.every(id=>DATA.sources[id]?.url));
}
assert.deepEqual(DATA.library.filter(n=>['L07','L08','L09','L10'].includes(n.id)).map(n=>n.unlock_after_sessions),[1,1,2,3]);
console.log('Client outcomes, optional practice, Vera’s agreement, notebook, course follow-up and all self-checks passed.');
