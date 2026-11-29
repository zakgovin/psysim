import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DATA,apply,currentScreen,fresh} from '../dist/engine.js';

const [fixture] = JSON.parse(readFileSync(new URL('./fixtures.json',import.meta.url)));
function start(meeting, antonHistory) {
  const game = apply(fresh(),{type:'setup',name:'Тест',gender:'male'});
  game.tutorial.stage = 'done';
  game.completed = DATA.order.slice(0,DATA.order.indexOf(meeting));
  game.history = Object.fromEntries(game.completed.map((m,i)=>[m,fixture.stages[i].state]));
  if (antonHistory) game.history.A1 = antonHistory;
  return apply(game,{type:'start'});
}
function reach(game, picks, until, inspect) {
  while (game.active && game.active.node !== until) {
    const a = game.active;
    inspect?.(game);
    if (a.phase === 'choice') game = apply(game,{type:'choose',id:picks[a.node] ?? a.options[0]});
    else game = apply(game,{type:'next'});
  }
  return game;
}

for (const support of ['neutral','repaired','retained']) {
  for (const defer of [false,true]) {
    for (const promise of [false,true]) {
      const history = reach(start('A1'),{
        'A1-01':'defer', 'A1-05':support === 'neutral' ? 'basis' : 'support',
        'A1-05R':support === 'repaired' ? 'correct' : 'double',
        'A1-11':promise ? 'promise' : 'confirm', 'A1-12':defer ? 'defer_call' : 'leave'
      }).history.A1;
      assert.equal(history.boundary,defer ? 'deferred' : 'clear');
      assert.equal(history.authority_weapon,support === 'retained');
      for (const boundary of (defer ? ['personal','later'] : ['personal'])) {
        const choicesSeen=[],lines=[];
        const answers = {'A2-01B':boundary,'A2-01E':history.authority_weapon ? 'withdraw' : 'episode','A2-01G':'withdraw'};
        const game = reach(start('A2',history),answers,'A2-02',save=>{
          const a = save.active;
          if (a.phase === 'choice') choicesSeen.push(a.node);
          else lines.push(currentScreen(save).text);
          if (a.node === 'A2-01B') {
            // Anton has not reported his weekend yet.
            assert.ok(!save.notebook.some(n=>n.text.includes('они с Кириллом в субботу не увиделись')));
          }
        });
        const expected = [];
        if (defer && !history.authority_weapon) expected.push('A2-01B');
        expected.push('A2-01E');
        if (defer && history.authority_weapon) expected.push('A2-01B');
        if (promise) expected.push('A2-01G');
        assert.deepEqual(choicesSeen,expected);
        const week = lines.indexOf('В субботу мы с Кириллом так и не увиделись.');
        assert.ok(week>=0);
        assert.equal(lines.slice(0,week).some(t=>t.includes('по своей инициативе звонить не буду')),defer);
        assert.ok(game.notebook.some(n=>n.text.includes('они с Кириллом в субботу не увиделись')));
        assert.equal(game.notebook.filter(n=>n.text.includes('сослался на мнение психолога в сообщении Ольге')).length,Number(history.authority_weapon));
        assert.equal(game.active.state.boundary_clear,defer && boundary === 'personal');
        assert.equal(game.active.state.ethics_repaired,history.authority_weapon);
        assert.equal(game.active.state.guarantee_repaired,promise);
      }
    }
  }
}
console.log('Anton honours the promised order, addresses his endorsement before discussing a joint meeting, and preserves the live agreements.');
