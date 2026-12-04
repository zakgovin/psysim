import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFile, mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {extname, resolve, sep} from 'node:path';
import worker from './server/index.js';
import {feedbackInbox} from './server/feedback-inbox.mjs';

const port = Number(process.env.PSYSIM_PUBLIC_URL ? (process.env.PORT ?? 8765) : (process.argv[2] ?? 8765));
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Укажите порт от 1 до 65535.');
const publicURL = new URL(process.env.PSYSIM_PUBLIC_URL ?? 'http://127.0.0.1:'+port+'/');
const {origin, pathname:basePath} = publicURL;
if (!basePath.endsWith('/')) throw new Error('Путь приложения должен оканчиваться на /.');
const root = fileURLToPath(new URL('./client',import.meta.url));
const local = process.env.PSYSIM_DATA_DIR ?? fileURLToPath(new URL('./runs/',import.meta.url));
await mkdir(local,{recursive:true});
const db = new DatabaseSync(resolve(local,'browser.sqlite'));
db.exec('PRAGMA busy_timeout=5000');
db.exec('CREATE TABLE IF NOT EXISTS local_migrations(name TEXT PRIMARY KEY)');
for (const name of ['0000_shared_decisions','0001_playtest','0002_story_decisions','0003_survey_results','0004_public_launch']) {
  const sql = await readFile(new URL('./database/'+name+'.sql',import.meta.url),'utf8');
  db.exec('BEGIN IMMEDIATE');
  try {
    if (!db.prepare('SELECT 1 FROM local_migrations WHERE name=?').get(name)) {
      db.exec(sql);
      db.prepare('INSERT INTO local_migrations VALUES(?)').run(name);
    }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}
const DB = {
  prepare(sql) {
    return {bind(...args) {
      const stmt = db.prepare(sql);
      return {run:()=>stmt.run(...args),all:()=>({results:stmt.all(...args)})};
    }};
  },
  async batch(statements) {
    db.exec('BEGIN');
    try {
      const results = statements.map(s=>s.all());
      db.exec('COMMIT');
      return results;
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
};
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'};
const ASSETS = {
  async fetch(request) {
    if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405});
    const path = resolve(root,'.'+decodeURIComponent(new URL(request.url).pathname));
    if (!path.startsWith(root+sep)) return new Response(null,{status:404});
    try {
      const body = await readFile(path);
      return new Response(request.method==='HEAD'?null:body,{headers:{'Content-Type':mime[extname(path)]??'application/octet-stream','Content-Length':String(body.length)}});
    } catch { return new Response(null,{status:404}); }
  }
};
const server = createServer(async(req,res)=>{
  try {
    if (!req.url.startsWith('/') || req.url.startsWith('//') || (!process.env.PSYSIM_PUBLIC_URL && req.headers.host !== publicURL.host)) {
      res.writeHead(400).end();return;
    }
    const url = new URL(origin+req.url);
    if (basePath !== '/' && url.pathname === basePath.slice(0,-1)) {
      url.pathname = basePath;
      res.writeHead(308,{location:url.href}).end();return;
    }
    // Passenger may strip the mount directory before forwarding a request.
    if (!url.pathname.startsWith(basePath)) url.pathname = basePath+url.pathname.slice(1);
    if (url.pathname === basePath+'feedback') {
      res.writeHead(308,{location:publicURL.href+'feedback/'+url.search}).end();return;
    }
    const request = new Request(url,{method:req.method,headers:req.headers,
      ...(['GET','HEAD'].includes(req.method)?{}:{body:req,duplex:'half'})});
    const response = url.pathname === basePath+'feedback/'
      ? await feedbackInbox(request,db,local)
      : await worker.fetch(request,{DB,ASSETS,BASE_PATH:basePath});
    if (process.env.PSYSIM_RELEASE) res.setHeader('X-Psysim-Release',process.env.PSYSIM_RELEASE);
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(req.method==='HEAD'?undefined:Buffer.from(await response.arrayBuffer()));
  } catch (e) { console.error(e.message); if(!res.headersSent) res.writeHead(500); res.end(); }
});
server.on('error',e=>{console.error(e.message);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>console.log('Симулятор психолога — '+publicURL.href));
