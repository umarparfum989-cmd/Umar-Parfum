// Serverni soxta Telegram bilan sinaydi: npm test
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const PORT = +process.env.PORT || 8799, TG = PORT + 1, O = `http://localhost:${PORT}`;
export const sent = []; let hook, fault;
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const mock = http.createServer((q, r) => {
  let b = ''; q.on('data', d => b += d).on('end', () => {
    if (q.url.startsWith('/file/')) return r.end(png);
    const m = q.url.split('/').pop(), form = /multipart/.test(q.headers['content-type']), d = !b ? {} : form ? Object.fromEntries([...b.matchAll(/name="(\w+)"[^]*?\r\n\r\n([^]*?)\r\n--/g)].map(x => [x[1], x[2]])) : JSON.parse(b);
    sent.push({ m, ...d }); if (m === 'setWebhook') hook = d;
    if (fault) return r.end(JSON.stringify({ ok: false, description: fault }));
    const result = { getMe: { username: 'test_bot' }, getUserProfilePhotos: { photos: [[{ file_id: 'f' }]] }, getFile: { file_path: 'a.png' } }[m] ?? true;
    r.end(JSON.stringify({ ok: true, result }));
  });
}).listen(TG);
const env = { ...process.env, NO_PROXY: 'localhost,127.0.0.1', no_proxy: 'localhost,127.0.0.1', WRANGLER_SEND_METRICS: 'false' };
for (const k of ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy']) delete env[k];
const w = spawn('npx', ['wrangler', 'dev', '--port', PORT, '--inspector-port', PORT + 2, '--persist-to', process.env.BAZA || mkdtempSync(join(tmpdir(), 'up-')), '--var', 'BOT_TOKEN:1:TEST', '--var', 'ADMIN_ID:777', '--var', 'SUPER_ID:888', '--var', `PAY_HOURS:${process.env.SOAT || 24}`, '--var', `TG_API:http://127.0.0.1:${TG}`], { env, detached: true });
let log = ''; w.stdout.on('data', d => log += d); w.stderr.on('data', d => log += d);
const stop = () => { try { process.kill(-w.pid); } catch {} mock.close(); mock.closeAllConnections(); };

const client = () => {
  let cookie = '';
  const f = async (path, body, h = {}) => {
    const r = await fetch(O + '/api/' + path, body === undefined ? { headers: { cookie } } : { method: 'POST', body: Buffer.isBuffer(body) ? body : JSON.stringify(body), headers: { origin: O, cookie, ...h } });
    const c = r.headers.get('set-cookie'); if (c) { f.raw = c; cookie = c.split(';')[0]; }
    return { s: r.status, ...await r.json() };
  };
  return f;
};
const tgPost = (u, key = hook.secret_token) => fetch(O + '/api/telegram', { method: 'POST', body: JSON.stringify(u), headers: { 'x-telegram-bot-api-secret-token': key } });
const start = (id, st) => tgPost({ message: { text: '/start ' + st, chat: { id, type: 'private' }, from: { id, first_name: 'Ali <b>' } } });
const tap = (id, data) => tgPost({ callback_query: { id: 'q', data, from: { id, first_name: 'Ali <b>', username: 'ali' }, message: { message_id: 1, chat: { id } } } });
const enter = async (c, id) => {
  const l = await c('kirish', { lang: 0 }), st = l.url.split('start=')[1];
  assert.equal((await c('kirish/holat', { key: l.key })).state, 'wait');
  await start(id, st); await tap(id, `k:${st}:${l.num}`);
  assert.equal((await c('kirish/holat', { key: l.key })).state, 'ok');
  assert.equal((await c('kirish/holat', { key: l.key })).state, 'old'); // bir martalik
};
const wait = ms => new Promise(r => setTimeout(r, ms));

try {
  for (let i = 0; ; i++) { try { if ((await fetch(O + '/api/boshlash')).ok) break; } catch {} if (i > 80) throw new Error('server yonmadi\n' + log); await wait(250); }
  const a = client(), u = client(), g = client();
  // begona odam
  assert.equal((await g('admin')).s, 403); assert.equal((await g('admin/dokon', {})).s, 403); assert.equal((await g('admin/rasm', png)).s, 403);
  assert.equal((await g('buyurtma', {})).err, 'login');
  assert.equal((await g('kirish', { lang: 0 }, { origin: 'https://yomon.example' })).s, 403);
  for (const [d, e] of [['Unauthorized', 'botKey'], ['Bad Gateway', 'botNet']]) { fault = d; assert.equal((await g('kirish', { lang: 0 })).err, e); } fault = '';
  // kirish
  await enter(a, 777); await enter(u, 5);
  assert.match(u.raw, /HttpOnly; Secure; SameSite=Lax/);
  assert.equal((await tgPost({}, 'xato')).status, 403);
  const l = await g('kirish', { lang: 1 }), st = l.url.split('start=')[1];
  await start(9, st);
  await tap(10, `k:${st}:${l.num}`); assert.equal((await g('kirish/holat', { key: l.key })).state, 'wait'); // boshqa odam bosdi
  await tap(9, `k:${st}:${l.num === 10 ? 11 : 10}`); assert.equal((await g('kirish/holat', { key: l.key })).state, 'old'); // son xato
  assert.equal((await u('admin')).s, 403); assert.equal((await a('boshlash')).admin, true);
  await wait(300); assert.ok((await u('boshlash')).me.photo);
  // atir
  assert.equal((await a('admin/rasm', Buffer.from('<svg/>'))).err, 'img');
  const img = (await a('admin/rasm', png)).id;
  const r = await fetch(O + '/rasm/' + img); assert.equal(r.headers.get('content-type'), 'image/png'); assert.equal((await r.arrayBuffer()).byteLength, png.length);
  const till = Date.now() + 864e5, base = { name: ['Ud', '', 'Уд'], ratio: '1/1', img, tags: ['qish', 'shirin', 'yoq', 'qish', 'ayol'], about: ['Sharqona', '', 'Восточный'], vol: [['sep', 3, 250], ['sep', 12, 800], ['sur', 12, 500]], pct: 20, till };
  assert.equal((await a('admin/atir', { ...base, vol: [] })).err, 'aLast'); assert.equal((await a('admin/atir', { ...base, vol: [['sep', 3, 1], ['sep', 3, 2]] })).err, 'aHas'); assert.equal((await a('admin/atir', { ...base, vol: [['sep', 3, -5]] })).err, 'aNum2');
  const id = (await a('admin/atir', base)).id;
  assert.deepEqual((await g('boshlash')).items[0].tags, ['ayol', 'shirin', 'qish']); // notanish belgi olinmaydi
  // bir necha rasm: birinchisi asosiy, olib tashlangani bazadan o'chadi
  const im2 = (await a('admin/rasm', png)).id, code = async x => (await fetch(O + '/rasm/' + x + '?' + Math.random())).status;
  assert.deepEqual((({ img, imgs }) => [img, imgs])((await a('admin/atir', { ...base, id, imgs: [im2, img] })).items[0]), [im2, [im2, img]]);
  assert.equal((await a('admin/atir', { ...base, id, imgs: Array(7).fill(img) })).err, 'aPics'); assert.equal((await a('admin/atir', { ...base, id, imgs: ['yoq'] })).err, 'bad');
  assert.deepEqual((await a('admin/atir', { ...base, id })).items[0].imgs, [img]); assert.equal(await code(im2), 404); assert.equal(await code(img), 200);
  // promokod
  await a('admin/promo', { code: 'bahor10', pct: 10, till }); await a('admin/promo', { code: 'ESKI', pct: 50, till: Date.now() - 1 });
  assert.equal((await g('promo', { code: 'Bahor10' })).pct, 10); assert.equal((await g('promo', { code: 'ESKI' })).err, 'pOld'); assert.equal((await g('promo', { code: "' OR 1=1" })).err, 'pBad');
  // buyurtma: 800 -> 640 -> 576, 2 dona = 1152
  const buy = { item: id, kind: 'sep', ml: 12, qty: 2, promo: 'BAHOR10', sum: 1152 };
  for (const x of [{ sum: 1 }, { promo: undefined }, { qty: 1 }]) assert.equal((await u('buyurtma', { ...buy, ...x })).err, 'price');
  assert.equal((await u('buyurtma', { ...buy, qty: -1 })).err, 'bad'); assert.equal((await u('buyurtma', { ...buy, ml: 6 })).err, 'gone'); assert.equal((await u('buyurtma', { ...buy, promo: 'ESKI' })).err, 'pOld');
  let o = (await u('buyurtma', buy)).orders[0];
  assert.deepEqual([o.sum, o.step, o.code], [1152, -1, null]);
  assert.equal((await a('buyurtmalar')).orders.length, 0); // birovning buyurtmasi ko'rinmaydi
  // chegirma tugasa asl narx
  await a('admin/atir', { ...base, id, till: Date.now() - 1 });
  assert.equal((await u('buyurtma', { ...buy, promo: undefined, sum: 1280 })).err, 'price'); assert.equal((await u('buyurtma', { ...buy, promo: undefined, sum: 1600 })).s, 200);
  // holatlar: faqat admin, ikki marta bosilsa sakramaydi
  assert.equal((await u('admin/keyingi', { n: o.n, step: -1 })).s, 403); await tap(5, `o:${o.n}:-1`); assert.equal((await u('buyurtmalar')).orders.at(-1).step, -1);
  const two = await Promise.all([1, 2].map(() => a('admin/keyingi', { n: o.n, step: -1 }))); assert.deepEqual(two.map(x => x.s).sort(), [200, 409]);
  o = (await u('buyurtmalar')).orders.at(-1); assert.equal(o.step, 0); assert.match(o.code, /^(?=.*[A-Z])(?=.*\d)[A-HJ-NP-Z2-9]{6}$/);
  // admin mijoz kodini yozib topadi
  assert.equal((await u('admin/kod', { code: o.code })).s, 403); assert.equal((await a('admin/kod', { code: 'YOQYOQ' })).err, 'codeBad'); assert.equal((await a('admin/kod', { code: '' })).err, 'codeBad');
  const f = (await a('admin/kod', { code: ` ${o.code.toLowerCase().slice(0, 3)} ${o.code.slice(3)}\n` })).order; assert.deepEqual([f.n, f.was, f.sum, f.step], [o.n, 1600, 1152, 0]);
  await tap(777, `o:${o.n}:0`); for (const step of [1, 2, 3]) assert.equal((await a('admin/keyingi', { n: o.n, step })).s, 200);
  assert.equal((await a('admin/keyingi', { n: o.n, step: 4 })).err, 'moved'); assert.equal((await a('admin/bekor', { n: o.n })).err, 'moved');
  assert.equal((await u('buyurtmalar')).orders.at(-1).code, o.code);
  await a('admin/bekor', { n: o.n + 1 }); assert.equal((await u('buyurtmalar')).orders[0].off, true);
  for (let i = 0; i < 5; i++) assert.equal((await u('buyurtma', { ...buy, promo: undefined, sum: 1600 })).s, 200); assert.equal((await u('buyurtma', { ...buy, promo: undefined, sum: 1600 })).err, 'limit');
  await wait(300);
  assert.ok(sent.some(x => x.chat_id === 777 && /Yangi!/.test(x.text))); assert.ok(sent.some(x => x.chat_id === 5 && x.text.includes(o.code)));
  // do'kon, chiqish, urinishlar chegarasi
  assert.equal((await a('admin/dokon', { phone: 'abc' })).err, 'aPhone'); assert.equal((await a('admin/dokon', { phone: '+996 555 000000', tg: 'https://t.me/namuna_dokon' })).shop.tg, 'namuna_dokon');
  assert.equal((await a('admin/tolov', { pays: [{ name: 'MBank' }] })).err, 'aPayBad'); assert.equal((await u('admin/tolov', { pays: [] })).s, 403);
  await a('admin/tolov', { pays: [{ name: 'MBank', num: '0555 000 000', who: 'Namuna' }], pay: 'Chekni yuboring' });
  assert.equal((await a('admin/dokon', { phone: '+996 555 000000', tg: 'namuna_dokon' })).shop.pays.length, 1); // do'konni saqlash to'lovni o'chirmaydi
  assert.equal((await u('boshlash')).shop.pays[0].num, '0555 000 000'); assert.equal((await g('boshlash')).shop.pays, undefined);
  // ilovani admin yoqadi, logotip manifestga tushadi
  assert.deepEqual((await g('boshlash')).app, { on: false, apk: false, logo: null }); assert.equal((await u('admin/ilova', { on: true })).s, 403);
  const sup = client(); await enter(sup, 888); assert.equal((await a('admin/ilova', { on: true })).s, 403); const sb = await a('boshlash'); assert.deepEqual([sb.admin, sb.super], [true, false]); const s2 = await sup('boshlash'); assert.deepEqual([s2.admin, s2.super], [true, true]);
  const man = async () => (await fetch(O + '/manifest.webmanifest')).json(), lg = (await a('admin/rasm', png)).id; assert.equal((await man()).icons.length, 3);
  assert.deepEqual((await sup('admin/ilova', { on: true, apk: false, logo: lg })).app, { on: true, apk: false, logo: lg }); assert.equal((await man()).icons[1].src, '/rasm/' + lg); assert.equal((await man()).start_url, '/');
  assert.equal((await sup('admin/ilova', { on: true, logo: 'yoq' })).err, 'bad'); assert.equal((await g('boshlash')).app.logo, lg);
  await sup('admin/ilova', {}); assert.equal((await man()).icons.length, 3); assert.equal((await g('boshlash')).app.on, false);
  // chek: mijoz yuboradi, admin qabul yoki rad qiladi
  {
    for (const x of (await u('buyurtmalar')).orders) if (!x.off && x.step < 0) assert.equal((await u('bekor', { n: x.n })).s, 200);
    await a('admin/atir', { ...base, id, pct: 0, vol: [['sep', 12, 800, 5]] });
    const st = async () => (await g('boshlash')).items.find(i => i.id === id).left['sep-12'], B = { item: id, kind: 'sep', ml: 12, qty: 1, sum: 800 }, jpg = x => Buffer.concat([Buffer.from([255, 216, 255]), Buffer.from(x)]), pdf = Buffer.from('%PDF-1.4 namuna');
    const see = async (c, n) => { const r = await fetch(O + '/api/chek/' + n, { headers: { cookie: c.raw?.split(';')[0] || '' } }); return [r.status, r.headers.get('content-type'), r.headers.get('cache-control')]; };
    let n = (await u('buyurtma', B)).orders[0]; assert.equal(await st(), 4); assert.equal(n.chk, 0); assert.ok(process.env.SOAT || n.till > Date.now() + 23 * 36e5);
    assert.equal((await g('chek/' + n.n, png)).s, 401); assert.equal((await a('chek/' + n.n, png)).err, 'moved'); assert.equal((await u('chek/' + n.n, Buffer.from('<svg/>'))).err, 'chekBad'); assert.equal((await u('chek/' + n.n, Buffer.alloc(19e5))).err, 'big');
    n = (await u('chek/' + n.n, jpg('bir'))).orders[0]; assert.deepEqual([n.chk, n.pdf], [1, false]); assert.equal((await u('bekor', { n: n.n })).err, 'moved');
    assert.deepEqual(await see(u, n.n), [200, 'image/jpeg', 'private,no-store']); assert.equal((await see(a, n.n))[0], 200); assert.equal((await see(g, n.n))[0], 404);
    assert.equal((await u('admin/rad', { n: n.n, t: n.chkT })).s, 403); assert.equal((await a('admin/rad', { n: n.n, t: n.chkT - 1 })).err, 'moved');
    const rj = await a('admin/rad', { n: n.n, t: n.chkT, why: 'Summa kam $&' }); assert.deepEqual([rj.order.chk, rj.order.why], [2, 'Summa kam $&']); assert.equal((await a('admin/rad', { n: n.n, t: n.chkT })).err, 'moved');
    n = (await u('chek/' + n.n, pdf)).orders[0]; assert.deepEqual([n.chk, n.pdf, n.why], [1, true, '']);
    // ikkinchi buyurtma: aynan o'sha chek, admin ogohlantiriladi, Telegramdan rad etiladi
    let k = (await u('buyurtma', B)).orders[0]; k = (await u('chek/' + k.n, pdf)).orders[0]; assert.equal((await a('admin')).orders.find(x => x.n === k.n).twin, n.n);
    await wait(300); const ph = sent.filter(x => x.m === 'sendPhoto' || x.m === 'sendDocument'); assert.equal(ph.filter(x => x.chat_id === '777').length, 3); assert.match(ph.at(-1).caption, /ham yuborilgan/); assert.match(ph.at(-1).reply_markup, new RegExp(`r:${k.n}:${k.chkT}`));
    assert.ok(sent.some(x => x.chat_id === 5 && /Summa kam \$&/.test(x.text)));
    const tapPic = (from, data) => tgPost({ callback_query: { id: 'q', data, from: { id: from, first_name: 'A' }, message: { message_id: 1, chat: { id: from }, document: {} } } });
    await tapPic(5, `r:${k.n}:${k.chkT}`); assert.equal((await u('buyurtmalar')).orders[0].chk, 1); await tapPic(777, `r:${k.n}:${k.chkT}`); assert.equal((await u('buyurtmalar')).orders[0].chk, 2); assert.equal(sent.at(-1).m, 'editMessageCaption');
    // chekni botga tashlash: bitta buyurtma kutayotgan bo'lsa o'zi tushadi, ko'p bo'lsa so'raydi
    const photo = id => tgPost({ message: { photo: [{ file_id: 'kichik' }, { file_id: 'katta' }], chat: { id, type: 'private' }, from: { id, first_name: 'A' } } });
    await photo(5); assert.equal((await u('buyurtmalar')).orders[0].chk, 1); await photo(5); assert.match(sent.at(-1).text, /topilmadi/);
    const [k1, k2] = [(await u('buyurtma', B)).orders[0].n, (await u('buyurtma', B)).orders[0].n]; await photo(5); assert.equal(sent.at(-1).reply_markup.inline_keyboard.length, 2); await tap(5, 'c:' + k1);
    const l5 = (await u('buyurtmalar')).orders; assert.deepEqual([l5[0].chk, l5[1].chk], [0, 1]); await tap(5, 'c:' + k2); assert.equal((await u('buyurtmalar')).orders[0].chk, 0);
    // mijoz bekor qiladi, ombor qaytadi; tasdiqlash kod beradi; mijozga xabar
    assert.equal(await st(), 1); const bk = await Promise.all([1, 2].map(() => u('bekor', { n: k2 }))); assert.deepEqual(bk.map(x => x.s).sort(), [200, 409]); assert.equal(await st(), 2);
    assert.ok((await a('admin/keyingi', { n: n.n, step: -1 })).order.code); assert.equal((await u('chek/' + n.n, pdf)).err, 'moved');
    assert.equal((await a('admin/xabar', { n: n.n, text: '' })).err, 'noText'); assert.equal((await a('admin/xabar', { n: n.n, text: 'Salom' })).s, 200); assert.match(sent.at(-1).text, /Do‘kondan xabar[^]*Salom/); assert.equal((await u('admin/xabar', { n: n.n, text: 'x' })).s, 403);
    // QR-kod: raqamsiz ham bo'ladi, olib tashlansa rasmi o'chadi
    const qr = (await a('admin/rasm', png)).id; assert.equal((await a('admin/tolov', { pays: [{ name: 'MBank', qr }, { name: 'O!', num: '0700' }] })).shop.pays[0].qr, qr); assert.equal((await a('admin/tolov', { pays: [{ name: 'MBank', qr: 'yoq' }] })).err, 'bad');
    await a('admin/tolov', { pays: [{ name: 'MBank', num: '0555 000 000', who: 'Namuna' }], pay: 'Chekni yuboring' }); assert.equal((await fetch(O + '/rasm/' + qr + '?1')).status, 404);
    for (const x of (await u('buyurtmalar')).orders) if (!x.off && x.step < 4) await a('admin/bekor', { n: x.n }); assert.equal(await st(), 5);
    await a('admin/atir', { ...base, id });
  }
  // ombor: buyurtma band qiladi, bekor bo'lsa qaytadi, admin yozganda sotuv yo'qolmaydi
  const st1 = async () => (await g('boshlash')).items.find(i => i.id === id).left, put = (to, from) => a('admin/atir', { ...base, id, pct: 0, vol: [['sep', 3, 250], ['sur', 12, 500, to, from]] });
  assert.deepEqual((await g('boshlash')).items[0].about, ['Sharqona', 'Sharqona', 'Восточный']); assert.equal((await put(-1)).err, 'aNum2');
  await put(3); assert.deepEqual(await st1(), { 'sep-3': null, 'sur-12': 3 });
  const b2 = { item: id, kind: 'sur', ml: 12, qty: 2, sum: 1000 }; assert.equal((await a('buyurtma', { ...b2, kind: 'moy' })).err, 'bad'); assert.equal((await a('buyurtma', { ...b2, sum: 1600 })).err, 'price');
  const got = await Promise.all([1, 2].map(() => a('buyurtma', b2))); assert.deepEqual(got.map(x => x.err).sort(), ['noStock', undefined]); assert.equal((await st1())['sur-12'], 1);
  await put(10, 3); assert.equal((await st1())['sur-12'], 8); const n2 = (await a('buyurtmalar')).orders[0]; assert.equal(n2.kind, 'sur');
  const c2 = await Promise.all([1, 2].map(() => a('admin/bekor', { n: n2.n }))); assert.deepEqual(c2.map(x => x.s).sort(), [200, 409]); assert.equal((await st1())['sur-12'], 10);
  // har turning chegirmasi alohida
  const two2 = (sep, sur) => a('admin/atir', { ...base, id, vol: [['sep', 12, 800], ['sur', 12, 500]], offs: { sep: sep && { pct: sep, till }, sur: sur && { pct: sur, till } } }), try1 = async (kind, sum) => (await a('buyurtma', { ...b2, kind, qty: 1, sum })).err;
  assert.deepEqual((await two2(10, 0)).items.find(i => i.id === id).off, { sep: { pct: 10, to: till }, sur: null });
  assert.equal(await try1('sep', 800), 'price'); assert.equal(await try1('sep', 720), undefined); assert.equal(await try1('sur', 450), 'price'); assert.equal(await try1('sur', 500), undefined);
  await two2(0, 30); assert.equal(await try1('sep', 720), 'price'); assert.equal(await try1('sur', 350), undefined); assert.equal((await two2(100, 0)).err, 'aPct');
  for (const x of (await a('buyurtmalar')).orders) if (!x.off) await a('admin/bekor', { n: x.n });
  await a('admin/atir', { ...base, id }); await wait(200); assert.ok(sent.some(x => /surkaladigan, 12 ml × 2[^]*Omborda qoldi: 1 dona/.test(x.text)));
  const old = client(); await enter(old, 6); await old('chiqish', {}); assert.equal((await old('boshlash')).me, null);
  let many; for (let i = 0; i < 16; i++) many = await g('promo', { code: 'YOQ' }); assert.equal(many.err, 'many');
  console.log('HAMMASI TO‘G‘RI');
  if (process.argv[2]) await (await import(process.argv[2])).default({ O, start, tap, wait, png });
} catch (e) { console.error(e); console.error(log.slice(-1500)); process.exitCode = 1; } finally { stop(); }
