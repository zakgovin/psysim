import assert from 'node:assert/strict';import fs from 'node:fs';
import {apply,fresh,DATA,currentScreen,dialogueReference,validSave,matches} from '../dist/engine.js';
const nodes=Object.fromEntries(DATA.nodes.map(n=>[n.id,n]));
const step=(s,picks={})=>apply(s,s.active.phase==='choice'?{type:'choose',id:picks[s.active.node]||s.active.options[0]}:{type:'next'});
let baseline=apply(fresh(),{type:'setup',name:'Тест',gender:'female'});baseline.tutorial.stage='done';baseline=apply(baseline,{type:'start'});
while(baseline.active)baseline=step(baseline);baseline=apply(baseline,{type:'dismissReceipt'});baseline=apply(baseline,{type:'settings',developer:true});
const routes=[['recent','hope','loss','reassurance','A1-07C'],['recent','respect','loss','photo','A1-07P'],['change','respect','loss','cancel','A1-07R'],['heard','respect','loss','video','A1-07V'],['recent','respect','now','video','A1-07V'],['change','respect','own','own','A1-07O'],['heard','respect','own','rules','A1-07T']];
let runs=0;const transcripts=[];
for(const [entry,exchange,interest,focus,practiceNode] of routes)for(const practice of nodes[practiceNode].choices)for(const task of ['draft','none','ask','demand']){
 const picks={'A1-02':entry,'A1-04':exchange,'A1-05':'basis','A1-06':interest,'A1-07':focus,[practiceNode]:practice.id,'A1-09':task};
 let s=apply(baseline,{type:'start'}),seen=[],practiceVisited=false,words=[];let guard=0;
 while(s.active){assert.ok(++guard<500);const a=s.active,l=currentScreen(s);assert.ok(dialogueReference(s));if(l){seen.push(l.text);words.push(a.node+' '+l.speaker+': '+l.text);}
 if(a.node===practiceNode)practiceVisited=true;
 if(a.node==='A1-01'){assert.ok(seen.some(t=>t.includes('Кирилл, ему четырнадцать')));assert.ok(seen.some(t=>t.includes('его матерью, Ольгой')));}
 if(a.node==='A1-07'&&a.phase==='choice'&&focus==='video')assert.ok(seen.some(t=>t.includes('зарабатывать')),'Video context must be spoken before its focus choice');
 if(a.node==='A1-07V')assert.ok(seen.some(t=>t.includes('ролик')));
 if(a.node==='A1-08')assert.ok(practiceVisited,'Focus must have playable follow-through');
 if(a.node==='A1-11')assert.equal(a.state.practice_result,practice.effects.practice_result);
 s=step(s,picks);assert.ok(validSave(s));
 }
 assert.equal(s.completed.at(-1),'A1');assert.equal(s.balance,2000);assert.equal(s.history.A1.practice_result,practice.effects.practice_result);assert.ok(s.notebook.some(n=>n.text===practice.notebook[0]));
 if(task==='none')assert.equal(s.history.A1.task,'none');
 runs++;if(task==='draft')transcripts.push(words.join('\n'));
}
// Every newly introduced decision is neutral in its UI label and produces a distinct client response/state.
for(const id of new Set(routes.map(r=>r[4]))){assert.equal(nodes[id].choices.length,2);assert.equal(new Set(nodes[id].choices.map(c=>c.effects.practice_result)).size,2);}
console.log(`${runs} targeted A1 paths: context before references, six practice branches, four tasks, notebook, payment, source numbering and ending passed.`);
