import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtemp, readFile, readdir, rm, stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import '../scripts/build.mjs';
const {feedbackInbox} = await import('../dist/server/feedback-inbox.mjs');

const dir = await mkdtemp(join(tmpdir(), 'psysim-inbox-'));
const db = new DatabaseSync(':memory:');
const url = 'https://fixture.example/psysim/feedback/';
function visit(query='', password=null, method='GET') {
  const headers = password === null ? {} : {Authorization:'Basic '+Buffer.from('owner:'+password).toString('base64')};
  return feedbackInbox(new Request(url+query,{headers,method}),db,dir);
}
try {
  // First visits can arrive on different Passenger processes during a release.
  const denied = await Promise.all(Array.from({length:6},()=>visit()));
  for (const response of denied) {
    assert.equal(response.status,401);
    assert.match(response.headers.get('www-authenticate'),/Basic realm=/);
  }
  assert.deepEqual(await readdir(dir),['feedback-password.txt']);
  const path = join(dir,'feedback-password.txt');
  assert.equal((await stat(path)).mode & 0o777, 0o600);
  const password = (await readFile(path,'utf8')).trim();
  assert.match(password,/^[A-Za-z0-9_-]{32}$/);
  assert.equal((await visit('', 'wrong')).status,401);
  assert.equal((await visit('?password='+password)).status,401);
  assert.equal((await visit('',password,'POST')).status,405);

  db.exec(await readFile(new URL('../drizzle/0001_playtest.sql', import.meta.url),'utf8'));
  assert.match(await (await visit('',password)).text(),/Сообщений пока нет/);
  const insert = db.prepare(`INSERT INTO playtest_feedback
    (id, version, completed, kind, review, detail, location, context, reason, purchase)
    VALUES (?, 'test', 3, ?, ?, ?, ?, ?, ?, ?)`);
  for (let i=1;i<=26;i++) insert.run(String(i),'survey','Форма '+i,'Добавьте встречу',null,null,null,'yes');
  insert.run('issue','issue','','Текст сообщения','V2-00 / реплика 3',
    JSON.stringify([{ref:'V2-00 / реплика 3',speaker:'Вера',text:'Текст <примера>'}]),'continuity',null);
  const html = await (await visit('',password)).text();
  assert.ok(html.indexOf('Текст сообщения') < html.indexOf('Форма 26'));
  assert.ok(html.includes('before=2'));
  assert.ok(!html.includes('<примера>') && html.includes('Текст &lt;примера&gt;'));
  const surveys = await (await visit('?kind=survey',password)).text();
  assert.ok(!surveys.includes('Текст сообщения') && surveys.includes('Форма 26'));
  const older = await (await visit('?kind=survey&before=1',password)).text();
  assert.ok(older.includes('Форма 1</p>') && !older.includes('Более ранние сообщения'));
  const issues = await visit('?kind=issue',password);
  assert.equal(issues.status,200);
  assert.match(issues.headers.get('cache-control'),/no-store/);
  const text = await issues.text();
  assert.ok(text.includes('Реплика не связана с предыдущей') && !text.includes('Форма 26'));
  assert.equal((await visit('',password,'HEAD')).body,null);
  assert.equal((await readFile(path,'utf8')).trim(),password);
  console.log('Verified private access, existing feedback, issue context, filters and pagination.');
} finally {
  db.close();
  await rm(dir,{recursive:true,force:true});
}
