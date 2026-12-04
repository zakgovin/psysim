import {randomBytes, timingSafeEqual} from 'node:crypto';
import {link, readFile, unlink, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {followups, purchaseQuestion, purchaseLabels, reviewQuestion, reasons} from '../client/playtest.js';

const tabs = {all:'Все', survey:'Отзывы', issue:'Проблемы'};
const clientNames = {M3:'Марина', A3:'Антон', V3:'Вера'};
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

function finalResults(raw) {
  if (!raw) return '';
  const {clients,awards} = JSON.parse(raw);
  const score = clients.filter(client => client.achieved).length;
  return `<details class="results"><summary>Итоги прохождения <span>Решили, что делать дальше — ${score} из 3</span></summary>
    <ul>${clients.map(client => `<li><strong>${clientNames[client.meeting]}</strong>
      <span class="outcome">${client.achieved?'Найден следующий шаг':'Работа не завершена'}</span>
      <p>${escape(client.detail)}</p>${client.ending?`<p>${escape(client.ending)}</p>`:''}</li>`).join('')}</ul>
    ${awards.length?`<h3>Достижения</h3><ul class="awards">${awards.map(name=>`<li>${escape(name)}</li>`).join('')}</ul>`:''}
    </details>`;
}

function answer(question, value) {
  return value ? `<div><dt>${escape(question)}</dt><dd>${escape(value)}</dd></div>` : '';
}

function entry(row) {
  const issue = row.kind === 'issue';
  const reason = reasons[row.reason] ?? (row.reason === 'interface' ? 'Интерфейс' : row.reason);
  const title = issue ? reason || 'Сообщение о проблеме' : row.player_name || 'Отзыв об игре';
  return `<article><header><div>${row.player_name ? '<small class="kind">Отзыв игрока</small>' : ''}
    <h2>${escape(title)}</h2></div><time>${dateFormat.format(row.created*1000)} МСК</time></header>
    <div class="meta">${row.test_run ? '<span class="test">Тестовое прохождение</span>' : ''}
      ${row.location ? `<span>${issue?'Место':'Экран'} <b>${escape(row.location)}</b></span>` : ''}
      ${issue?'':`<span>Завершено встреч <b>${escape(row.completed)} из 9</b></span>`}
    </div>
    ${row.stage ? `<p class="stage">${escape(row.stage)}</p>` : ''}
    ${issue ? `${row.detail?`<p>${escape(row.detail)}</p>`:''}${dialogue(row.context)}`
      : `<dl>${answer(purchaseQuestion, purchaseLabels[row.purchase])}
        ${answer(followups[row.purchase] ?? 'Комментарий', row.detail)}
        ${answer(reviewQuestion, row.review)}</dl>${finalResults(row.final_results)}`}
    </article>`;
}

function inboxHTML(db, url) {
  const requested = url.searchParams.get('kind');
  const kind = Object.hasOwn(tabs, requested) ? requested : 'all';
  const cursor = Number(url.searchParams.get('before'));
  const before = Number.isSafeInteger(cursor) && cursor > 0 ? cursor : Number.MAX_SAFE_INTEGER;
  const rows = db.prepare(`SELECT rowid, created, kind, review, detail, location, context, purchase, reason, test_run,
      completed, player_name, stage, final_results
    FROM playtest_feedback WHERE rowid <= ? AND (? = 'all' OR kind = ?)
    ORDER BY rowid DESC LIMIT ?`).all(before, kind, kind, pageSize+1);
  const next = rows[pageSize];
  const nav = Object.entries(tabs).map(([id, label]) =>
    `<a href="?kind=${id}"${kind === id ? ' aria-current="page"' : ''}>${label}</a>`
  ).join('');
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Обратная связь — Симулятор психолога</title><style>
    *{box-sizing:border-box}body{margin:0;color:#3e372f;background:#f7f1e7;font:1rem/1.55 Arial,sans-serif}
    main{max-width:54rem;margin:auto;padding:clamp(1rem,4vw,2.75rem)}
    h1{font:normal clamp(2rem,4vw,2.75rem)/1.15 Georgia,serif;margin:0 0 1.15rem}
    nav{display:flex;flex-wrap:wrap;gap:.3rem;border-bottom:1px solid #d5c8b7;padding-bottom:.8rem}
    nav a,.older{display:inline-block;padding:.55rem .95rem;color:#344d41;border-radius:5px}
    nav a{text-decoration:none}nav a:hover,.older:hover{background:#e8e8db}nav a[aria-current]{background:#344d41;color:white}
    article{margin-top:1.3rem;padding:clamp(1.05rem,3vw,2rem);background:#fffbf3;border:1px solid #d8cbb9;border-radius:8px;overflow-wrap:anywhere}
    header{display:flex;justify-content:space-between;align-items:baseline;gap:.3rem 1.5rem;flex-wrap:wrap}
    h2{margin:0;font:normal 1.6rem/1.2 Georgia,serif}.kind{display:block;color:#546450;margin-bottom:.25rem}
    time,small,.meta,.outcome{font-size:.875rem;color:#685d50}.meta{display:flex;flex-wrap:wrap;align-items:baseline;gap:.35rem 1.25rem;margin-top:.7rem}
    .meta:empty{display:none}.meta b{font-weight:600;color:#4f483e}.test{color:#655239;background:#f0e7d8;border-radius:4px;padding:.1rem .5rem}
    p,dd{white-space:pre-wrap;margin:.55rem 0 0}.stage{font-size:.95rem;color:#4f483e}
    dl{border-top:1px solid #ded5c7;margin:1.1rem 0 0;padding-top:1.15rem}dl div+div{margin-top:1.25rem}
    dt{font-size:.94rem;font-weight:600;color:#514b40}dd{line-height:1.6;margin:.25rem 0 0}
    details{margin-top:1.2rem;border-top:1px solid #ded5c7;padding-top:.85rem}summary{cursor:pointer;color:#344d41;font-weight:600}
    summary span{display:inline-block;font-size:.875rem;font-weight:400;margin-left:.4rem}
    ol,ul{padding-left:1.35rem}li+li{margin-top:.7rem}li p{margin:.25rem 0 0}.outcome{margin-left:.5rem}
    h3{margin:1rem 0 .4rem;font-size:1rem}.awards{margin:0}.awards li+li{margin-top:.2rem}.older{margin-top:1rem}
    @media(max-width:35rem){header{display:grid}.meta{column-gap:.8rem}summary span{display:block;margin-left:1rem}}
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
