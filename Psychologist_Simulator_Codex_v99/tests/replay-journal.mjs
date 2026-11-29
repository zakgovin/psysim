import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {apply, currentScreen, fresh} from '../dist/engine.js';

// Replay from intake, including purchases, so admissibility and carried facts come from play.
export function playJournal(id, overrides = {}) {
  const path = new URL('../handoff/playtest-v99/transcripts/' + id + '.jsonl', import.meta.url);
  const actions = readFileSync(path, 'utf8').trim().split('\n').map(line => JSON.parse(line)).filter(row => row.action);
  const picks = Object.fromEntries(actions.filter(a => a.action === 'choose').map(a => [a.ref.split(' / ')[0], a.id]));
  Object.assign(picks, overrides);
  let save = fresh();
  const lines = [];
  const act = action => { save = apply(save, action); };
  for (const row of actions) {
    switch (row.action) {
      case 'new': act({type:'setup', ...row.profile}); break;
      case 'buy': case 'read': act({type:row.action, id:row.id}); break;
      case 'library': case 'training': case 'notebook':
        if (!save.active && !save.tutorial[row.action+'Visited']) act({type:'tutorialVisit',page:row.action});
        break;
      case 'continue': act({type:save.receipt ? 'dismissReceipt' : 'tutorialNext'}); break;
      case 'start':
        act({type:'start'});
        assert.equal(save.active.meeting,row.meeting);
        while (save.active) {
          const {node, phase, pending} = save.active;
          if (phase === 'choice') {
            assert.ok(picks[node], id + ' missing pick at ' + node);
            act({type:'choose',id:picks[node]});
          } else {
            lines.push({source:phase === 'dialogue' ? node+'/'+pending : node, ...currentScreen(save)});
            act({type:'next'});
          }
        }
        break;
    }
  }
  assert.equal(save.completed.length,9);
  return {save,lines};
}
