import {randomBytes, timingSafeEqual} from 'node:crypto';
import {link, readFile, unlink, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {followups, reasons} from '../client/playtest.js';

const tabs = {all:'Все', survey:'Отзывы', issue:'Проблемы'};
const purchaseLabels = {yes:'Да', no:'Нет', unsure:'Пока не знаю'};
const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  dateStyle:'long', timeStyle:'short', timeZone:'Europe/Moscow'
});
const pageSize = 25;

async function ownerPassword(dir) {
  const path = join(dir, 'feedback-password.txt');
  try {
    return (await readFile(path, 'utf8')).trim();
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const password = randomBytes(24).toString('base64url');
  // Passenger can start multiple processes at once. Publish only a complete file.
  const pending = path+'.'+randomBytes(12).toString('hex');
  await writeFile(pending, password+'\n', {flag:'wx', mode:0o600});
  try {
    await link(pending, path);
    return password;
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    return (await readFile(path, 'utf8')).trim();
  } finally {
    await unlink(pending);
  }
}

function escape(text) {
  return String(text ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[ch]);
}

function dialogue(context) {
  if (!context) return '';
  let screens;
  try { screens = JSON.parse(context); } catch { return ''; }
  if (!Array.isArray(screens) || !screens.length) return '';
  return '<details><summary>Реплики перед сообщением</summary><ol>'+screens.map(screen =>
    `<li><small>${escape(screen?.ref)}</small><p><strong>${escape(screen?.speaker)}</strong> ${escape(screen?.text)}</p></li>`
  ).join('')+'</ol></details>';
}

function entry(row) {
  const issue = row.kind === 'issue';
  const reason = reasons[row.reason] ?? (row.reason === 'interface' ? 'Интерфейс' : row.reason);
  const title = issue ? reason || 'Сообщение о проблеме' : 'Отзыв об игре';
  return `<article><header><h2>${escape(title)}</h2><small>${dateFormat.format(row.created*1000)} МСК</small></header>
    ${row.test_run ? '<small>Тестовое прохождение</small>' : ''}
    ${row.location ? `<p><strong>${escape(row.location)}</strong></p>` : ''}
    ${row.review ? `<p>${escape(row.review)}</p>` : ''}
    ${row.purchase ? `<p>Купили бы полную версию? <strong>${escape(purchaseLabels[row.purchase] ?? row.purchase)}</strong></p>` : ''}
    ${row.detail ? `<p>${followups[row.purchase] ? `<strong>${escape(followups[row.purchase])}</strong><br>` : ''}${escape(row.detail)}</p>` : ''}
    ${dialogue(row.context)}</article>`;
}

function inboxHTML(db, url) {
  const requested = url.searchParams.get('kind');
  const kind = Object.hasOwn(tabs, requested) ? requested : 'all';
  const cursor = Number(url.searchParams.get('before'));
  const before = Number.isSafeInteger(cursor) && cursor > 0 ? cursor : Number.MAX_SAFE_INTEGER;
  const rows = db.prepare(`SELECT rowid, created, kind, review, detail, location, context, purchase, reason, test_run
    FROM playtest_feedback WHERE rowid <= ? AND (? = 'all' OR kind = ?)
    ORDER BY rowid DESC LIMIT ?`).all(before, kind, kind, pageSize+1);
  const next = rows[pageSize];
  const nav = Object.entries(tabs).map(([id, label]) =>
    `<a href="?kind=${id}"${kind === id ? ' aria-current="page"' : ''}>${label}</a>`
  ).join('');
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Обратная связь — Симулятор психолога</title><style>
    *{box-sizing:border-box}body{margin:0;background:#fbf3e8;color:#43382f;font:1rem/1.5 Arial,sans-serif}
    main{max-width:52rem;margin:auto;padding:clamp(1rem,4vw,2.5rem)}h1{font:2.2rem Georgia,serif;margin:0 0 1rem}
    nav,header{display:flex;align-items:baseline;gap:.5rem 1rem;flex-wrap:wrap}header{justify-content:space-between}
    nav a,.older{display:inline-block;padding:.6rem .9rem;color:#344d41;border-radius:4px}nav a[aria-current]{background:#344d41;color:white;text-decoration:none}
    article{margin-top:1rem;padding:clamp(1rem,3vw,1.5rem);border:1px solid #d6c9b6;border-radius:5px;background:#fffaf0;overflow-wrap:anywhere}
    h2{margin:0;font-size:1.15rem}small{color:#67594b}p{white-space:pre-wrap;margin:.8rem 0 0}
    details{margin-top:1rem;border-top:1px solid #d6c9b6;padding-top:.7rem}summary{cursor:pointer;color:#344d41}
    ol{padding-left:1.5rem}li+li{margin-top:.7rem}li p{margin:0}.older{margin-top:1rem}
    </style></head><body><main><h1>Обратная связь</h1><nav aria-label="Тип сообщения">${nav}</nav>
    ${rows.length ? rows.slice(0,pageSize).map(entry).join('') : '<p>Сообщений пока нет.</p>'}
    ${next ? `<a class="older" href="?kind=${kind}&amp;before=${next.rowid}">Более ранние сообщения</a>` : ''}
    </main></body></html>`;
}

export async function feedbackInbox(request, db, dataDir) {
  const headers = {
    'Cache-Control':'private, no-store', 'Vary':'Authorization', 'X-Robots-Tag':'noindex, nofollow',
    'Referrer-Policy':'no-referrer', 'X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"
  };
  if (!['GET','HEAD'].includes(request.method)) {
    return new Response(null, {status:405, headers:{...headers, Allow:'GET, HEAD'}});
  }
  const password = await ownerPassword(dataDir);
  if (!/^[\w-]{32}$/.test(password)) return new Response(null, {status:503, headers});
  const expected = Buffer.from('Basic '+Buffer.from('owner:'+password).toString('base64'));
  const supplied = Buffer.from(request.headers.get('authorization') ?? '');
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    const message = supplied.length ? 'Проверьте логин и пароль.' : 'Требуется вход.';
    return new Response(request.method === 'HEAD' ? null : message, {status:401, headers:{
      ...headers, 'WWW-Authenticate':'Basic realm="Psysim feedback", charset="UTF-8"'
    }});
  }
  return new Response(request.method === 'HEAD' ? null : inboxHTML(db, new URL(request.url)), {
    headers:{...headers, 'Content-Type':'text/html; charset=utf-8'}
  });
}
