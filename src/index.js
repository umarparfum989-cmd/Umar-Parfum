import { DurableObject } from 'cloudflare:workers';

export default {
  async fetch(req, env, ctx) {
    const { pathname } = new URL(req.url);
    const shop = () => env.DOKON.get(env.DOKON.idFromName('asosiy')).fetch(req);
    if (pathname.startsWith('/api/')) return shop();
    if (pathname.startsWith('/rasm/')) {
      if (req.method !== 'GET') return new Response(null, { status: 405 });
      const hit = await caches.default.match(req);
      if (hit) return hit;
      const res = await shop();
      if (res.ok) ctx.waitUntil(caches.default.put(req, res.clone()));
      return res;
    }
    if (pathname === '/manifest.webmanifest' && req.method === 'GET') { // logotipni admin qo'ygan bo'lsa, ilova belgisi o'sha bo'ladi
      const res = await env.ASSETS.fetch(new Request(req.url)), { logo } = await shop().then(r => r.json()).catch(() => ({}));
      if (!res.ok || !logo) return res;
      const m = await res.json(); m.icons = ['any', 'maskable'].map(purpose => ({ src: '/rasm/' + logo, sizes: '512x512', type: 'image/png', purpose }));
      return Response.json(m, { headers: { 'content-type': 'application/manifest+json', 'cache-control': 'no-cache' } });
    }
    return env.ASSETS.fetch(req);
  },
};

const MIN = 6e4, DAY = 864e5;
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 0/O va 1/I yo'q
const TAGS = ['erkak', 'ayol', 'otkir', 'shirin', 'yengil', 'gulli', 'mevali', 'yogoch', 'bahor', 'yoz', 'kuz', 'qish']; // kim uchun, hidi, fasli
const KINDS = { sep: ['sepiladigan', 'сепиладиган', 'спрей'], sur: ['surkaladigan', 'суркаладиган', 'масляный'] };
const RATIOS = ['1/1', '4/3', '3/4'];

class Err extends Error { constructor(code, status = 400) { super(code); this.code = code; this.status = status; } }
const bad = (code, status) => { throw new Err(code, status); };
const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { 'cache-control': 'no-store', ...headers } });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const rand = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const pick = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const int = (x, lo, hi, code = 'bad') => Number.isInteger(x) && x >= lo && x <= hi ? x : bad(code);
const str = (x, max) => typeof x === 'string' ? x.trim().slice(0, max) : '';
const cut = (p, pct) => Math.round(p * (100 - pct) / 100);
const lang = l => [0, 1, 2].includes(l) ? l : 0;

// Bot yozadigan xabarlar: [lotin, kirill, ruscha]
const M = {
  ask: ['Umar-Parfum saytiga kiryapsizmi? Saytda ko‘ringan sonni bosing.\n\nAgar saytda kirish tugmasini o‘zingiz bosmagan bo‘lsangiz, hech narsani bosmang.', 'Umar-Parfum сайтига киряпсизми? Сайтда кўринган сонни босинг.\n\nАгар сайтда кириш тугмасини ўзингиз босмаган бўлсангиз, ҳеч нарсани босманг.', 'Входите на сайт Umar-Parfum? Нажмите число, которое показано на сайте.\n\nЕсли вы сами не нажимали кнопку входа, ничего не нажимайте.'],
  in: ['✅ Kirdingiz. Endi saytga qayting.', '✅ Кирдингиз. Энди сайтга қайтинг.', '✅ Вы вошли. Вернитесь на сайт.'],
  wrong: ['Son to‘g‘ri kelmadi. Saytda qaytadan urinib ko‘ring.', 'Сон тўғри келмади. Сайтда қайтадан уриниб кўринг.', 'Число не совпало. Попробуйте на сайте ещё раз.'],
  old: ['Bu havola eskirgan. Saytda kirish tugmasini qaytadan bosing.', 'Бу ҳавола эскирган. Сайтда кириш тугмасини қайтадан босинг.', 'Ссылка устарела. Нажмите кнопку входа на сайте ещё раз.'],
  s0: ['To‘lov qabul qilindi. Tovar kodingiz: {c}', 'Тўлов қабул қилинди. Товар кодингиз: {c}', 'Оплата принята. Код товара: {c}'],
  s1: ['Omborda qidirilmoqda', 'Омборда қидирилмоқда', 'Ищем на складе'],
  s2: ['Tayyorlanmoqda', 'Тайёрланмоқда', 'Готовится'],
  s3: ['Tayyor! Do‘kondan olib keting. Kodingiz: {c}', 'Тайёр! Дўкондан олиб кетинг. Кодингиз: {c}', 'Готово! Заберите в магазине. Ваш код: {c}'],
  s4: ['Topshirildi. Xaridingiz uchun rahmat!', 'Топширилди. Харидингиз учун раҳмат!', 'Выдано. Спасибо за покупку!'],
  new: ['Buyurtmangiz qabul qilindi. To‘lang va chekni saytda, Profil bo‘limida yuboring yoki rasmini shu yerga tashlang.\nJami: {s} so‘m\nMuddati: {h} soat', 'Буюртмангиз қабул қилинди. Тўланг ва чекни сайтда, Профил бўлимида юборинг ёки расмини шу ерга ташланг.\nЖами: {s} сўм\nМуддати: {h} соат', 'Заказ принят. Оплатите и отправьте чек на сайте в разделе «Профиль» или пришлите его фото сюда.\nИтого: {s} сом\nСрок: {h} ч.'],
  chk: ['Chek qabul qilindi. Do‘kon to‘lovni tekshirib, tasdiqlaydi.', 'Чек қабул қилинди. Дўкон тўловни текшириб, тасдиқлайди.', 'Чек получен. Магазин проверит оплату и подтвердит её.'],
  rad: ['Chek qabul qilinmadi. {w}\nTo‘g‘ri chekni qaytadan yuboring.', 'Чек қабул қилинмади. {w}\nТўғри чекни қайтадан юборинг.', 'Чек не принят. {w}\nОтправьте правильный чек ещё раз.'],
  exp: ['To‘lov muddati tugadi, buyurtma bekor bo‘ldi. Xohlasangiz, qaytadan buyurtma bering. Pul o‘tkazgan bo‘lsangiz, do‘kon bilan bog‘laning', 'Тўлов муддати тугади, буюртма бекор бўлди. Хоҳласангиз, қайтадан буюртма беринг. Пул ўтказган бўлсангиз, дўкон билан боғланинг', 'Срок оплаты истёк, заказ отменён. При желании оформите его снова. Если вы уже перевели деньги, свяжитесь с магазином'],
  which: ['Bu chek qaysi buyurtma uchun?', 'Бу чек қайси буюртма учун?', 'К какому заказу относится этот чек?'],
  noWait: ['To‘lov kutayotgan buyurtma topilmadi. Buyurtma va cheklar saytda, Profil bo‘limida', 'Тўлов кутаётган буюртма топилмади. Буюртма ва чеклар сайтда, Профил бўлимида', 'Нет заказа, ожидающего оплаты. Заказы и чеки на сайте в разделе «Профиль»'],
  badF: ['Bu faylni ochib bo‘lmadi. Chekni rasm yoki PDF qilib yuboring (2 MB gacha).', 'Бу файлни очиб бўлмади. Чекни расм ёки PDF қилиб юборинг (2 МБ гача).', 'Не удалось открыть файл. Пришлите чек фото или PDF (до 2 МБ).'],
  shop: ['Do‘kondan xabar', 'Дўкондан хабар', 'Сообщение от магазина'], addr: ['Manzil: Yangi Nooqat, markaz', 'Манзил: Янги Нооқат, марказ', 'Адрес: Янги Ноокат, центр'],
  off: ['Buyurtma bekor qilindi. Savol bo‘lsa, do‘kon bilan bog‘laning', 'Буюртма бекор қилинди. Савол бўлса, дўкон билан боғланинг', 'Заказ отменён. Если есть вопросы, свяжитесь с магазином'],
};
const NEXT = ['To‘lovni tasdiqlash', 'Qidirishni boshlash', 'Tayyorlashni boshlash', 'Tayyor deb belgilash', 'Topshirildi'];

const CHEK = 18e5; // chek hajmi, bayt (bazaning bitta yozuvi 2 MB dan oshmaydi)
const fileType = buf => {
  const a = new Uint8Array(buf), at = (i, s) => [...s].every((c, n) => a[i + n] === c.charCodeAt(0));
  return a[0] === 0xff && a[1] === 0xd8 ? 'image/jpeg' : a[0] === 0x89 && at(1, 'PNG') ? 'image/png' : at(0, 'RIFF') && at(8, 'WEBP') ? 'image/webp' : at(0, '%PDF') ? 'application/pdf' : null;
};

export class Dokon extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.hits = new Map();
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, uname TEXT, photo TEXT, lang INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions(h TEXT PRIMARY KEY, uid INTEGER NOT NULL, exp INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS logins(st TEXT PRIMARY KEY, poll TEXT NOT NULL UNIQUE, num INTEGER NOT NULL, uid INTEGER, ok INTEGER NOT NULL DEFAULT 0, lang INTEGER NOT NULL, exp INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, ratio TEXT NOT NULL, img TEXT, pct INTEGER, till INTEGER, gone INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS vols(item INTEGER NOT NULL, ml INTEGER NOT NULL, price INTEGER NOT NULL, PRIMARY KEY(item, ml));
      CREATE TABLE IF NOT EXISTS imgs(id TEXT PRIMARY KEY, type TEXT NOT NULL, data BLOB NOT NULL);
      CREATE TABLE IF NOT EXISTS ads(id INTEGER PRIMARY KEY AUTOINCREMENT, img TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS promos(code TEXT PRIMARY KEY, pct INTEGER NOT NULL, till INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER NOT NULL, item INTEGER NOT NULL, name TEXT NOT NULL, img TEXT, ml INTEGER NOT NULL, qty INTEGER NOT NULL,
        base INTEGER NOT NULL, one INTEGER NOT NULL, sum INTEGER NOT NULL, promo TEXT, step INTEGER NOT NULL DEFAULT -1, off INTEGER NOT NULL DEFAULT 0, code TEXT UNIQUE, t INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS orders_uid ON orders(uid);`);
    // Ishlab turgan bazaga keyin qo'shilgan ustun
    const cols = this.all('PRAGMA table_info(items)').map(c => c.name);
    for (const [c, d] of [['tags', '[]'], ['imgs', '[]'], ['about', '["","",""]']]) if (!cols.includes(c)) this.all(`ALTER TABLE items ADD COLUMN ${c} TEXT NOT NULL DEFAULT '${d}'`);
    if (!cols.includes('offs')) this.all('ALTER TABLE items ADD COLUMN offs TEXT'); // har turning chegirmasi; NULL bo'lsa, avvalgi umumiy chegirma ikkalasiga tegishli
    if (!this.all('PRAGMA table_info(orders)').some(c => c.name === 'kind')) { this.all("ALTER TABLE orders ADD COLUMN kind TEXT NOT NULL DEFAULT ''"); this.all('ALTER TABLE orders ADD COLUMN held INTEGER NOT NULL DEFAULT 0'); }
    // To'lov cheki. chk: 0 yuborilmagan, 1 tekshirilmoqda, 2 rad etilgan. till: to'lov muddati (avvalgi buyurtmalarda yo'q). off: 1 admin, 2 muddat, 3 mijoz bekor qilgan
    if (!this.all('PRAGMA table_info(orders)').some(c => c.name === 'chk')) ctx.storage.transactionSync(() => { this.all('ALTER TABLE orders ADD COLUMN chk INTEGER NOT NULL DEFAULT 0'); this.all("ALTER TABLE orders ADD COLUMN why TEXT NOT NULL DEFAULT ''"); this.all('ALTER TABLE orders ADD COLUMN till INTEGER'); });
    this.all('CREATE TABLE IF NOT EXISTS checks(ord INTEGER PRIMARY KEY, type TEXT NOT NULL, data BLOB NOT NULL, h TEXT NOT NULL, t INTEGER NOT NULL)'); this.all('CREATE INDEX IF NOT EXISTS checks_h ON checks(h)');
    // Turi + hajmi: narxi va qoldig'i (NULL = hisob yuritilmaydi). Avvalgi hajmlar "sepiladigan" bo'lib ko'chadi, vols jadvali zaxira bo'lib qoladi
    if (!this.one("SELECT 1 FROM sqlite_master WHERE name='vars'")) ctx.storage.transactionSync(() => {
      this.all('CREATE TABLE vars(item INTEGER NOT NULL, kind TEXT NOT NULL, ml INTEGER NOT NULL, price INTEGER NOT NULL, stock INTEGER, PRIMARY KEY(item, kind, ml))');
      this.all("INSERT INTO vars SELECT item, 'sep', ml, price, NULL FROM vols");
    });
  }
  all(q, ...a) { return this.ctx.storage.sql.exec(q, ...a).toArray(); }
  one(q, ...a) { return this.all(q, ...a)[0]; }
  get(k) { const r = this.one('SELECT v FROM meta WHERE k=?', k); return r && JSON.parse(r.v); }
  set(k, v) { this.all('INSERT INTO meta VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, JSON.stringify(v)); }
  among(list, uid) { return !!uid && String(list || '').split(',').some(x => x.trim() === String(uid)); }
  isSuper(uid) { return this.among(this.env.SUPER_ID, uid); } // ilovani faqat super admin yoqadi; SUPER_ID kiritilmagan bo'lsa, hech kim
  isAdmin(uid) { return this.among(this.env.ADMIN_ID, uid) || this.isSuper(uid); }

  async fetch(req) {
    try { return await this.route(req, new URL(req.url)); }
    catch (e) {
      if (e instanceof Err) return json({ err: e.code }, e.status);
      console.error('xato', e?.message);
      return json({ err: 'server' }, 500);
    }
  }

  async route(req, url) {
    const p = url.pathname, post = req.method === 'POST';
    if (p.startsWith('/rasm/')) {
      const r = this.one('SELECT type,data FROM imgs WHERE id=?', p.slice(6));
      return r ? new Response(r.data, { headers: { 'content-type': r.type, 'cache-control': 'public,max-age=31536000,immutable', 'x-content-type-options': 'nosniff' } }) : new Response(null, { status: 404 });
    }
    if (p === '/manifest.webmanifest') return json({ logo: this.app().logo });
    if (p === '/api/telegram' && post) return this.hook(req, url);
    if (post && req.headers.get('origin') !== url.origin) bad('bad', 403); // boshqa saytdan yuborilgan so'rov

    const sid = /(?:^|;\s*)sid=([0-9a-f]{64})/.exec(req.headers.get('cookie') || '')?.[1];
    const h = sid && await sha(sid);
    const me = h && this.one('SELECT u.* FROM sessions s JOIN users u ON u.id=s.uid WHERE s.h=? AND s.exp>?', h, Date.now());

    if (!post) {
      if (p === '/api/boshlash') return json(this.start(me));
      if (p === '/api/buyurtmalar') return json({ orders: me ? this.orders(me.id) : [] });
      if (p.startsWith('/api/chek/')) return this.seeCheck(me, +p.slice(10));
      if (p === '/api/admin') { this.needAdmin(me); return json(this.adminData()); }
      bad('bad', 404);
    }
    if (p === '/api/admin/rasm') { this.needAdmin(me); return json({ id: this.saveImg(await this.body(req, 15e5)) }); }
    if (p.startsWith('/api/chek/')) {
      if (!me) bad('login', 401);
      this.limit('c' + me.id, 10); const buf = await this.body(req, CHEK), h = hex(await crypto.subtle.digest('SHA-256', buf));
      this.putCheck(this.waiting(me.id, +p.slice(10)), buf, h, me); return json({ orders: this.orders(me.id) });
    }
    let b; try { b = JSON.parse(new TextDecoder().decode(await this.body(req, 2e4))); } catch (e) { if (e instanceof Err) throw e; bad('bad'); }
    if (!b || typeof b !== 'object') bad('bad');

    const ip = req.headers.get('cf-connecting-ip') || '-';
    switch (p) {
      case '/api/kirish': this.limit('k' + ip, 10); return json(await this.login(b, url));
      case '/api/kirish/holat': return this.loginState(b);
      case '/api/chiqish':
        if (h) this.all('DELETE FROM sessions WHERE h=?', h);
        return json({}, 200, { 'set-cookie': 'sid=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax' });
      case '/api/promo': { this.limit('p' + ip, 15); const r = this.promo(b.code); return json({ code: r.code, pct: r.pct }); }
      case '/api/buyurtma': if (!me) bad('login', 401); return json(this.order(me, b));
      case '/api/bekor': {
        if (!me) bad('login', 401);
        const o = this.waiting(me.id, b.n); if (o.chk === 1) bad('moved', 409); // chek yuborgan bo'lsa, faqat do'kon bekor qiladi
        this.cancel(o, 3); this.toAdmins(`Mijoz bekor qildi: ${this.adminText({ ...o, off: 3 })}`); return json({ orders: this.orders(me.id), items: this.items() });
      }
    }
    if (p.startsWith('/api/admin/')) { this.needAdmin(me); if (p === '/api/admin/ilova' && !this.isSuper(me.id)) bad('noAdmin', 403); return json(await this.admin(p.slice(11), b)); }
    bad('bad', 404);
  }
  needAdmin(me) { if (!this.isAdmin(me?.id)) bad('noAdmin', 403); }
  async body(req, max) {
    if (+req.headers.get('content-length') > max) bad('big', 413);
    const d = await req.arrayBuffer();
    return d.byteLength > max ? bad('big', 413) : d;
  }
  limit(key, max) { // bir daqiqada ko'pi bilan max marta
    const m = Math.floor(Date.now() / MIN);
    if (this.minute !== m) { this.minute = m; this.hits.clear(); }
    const n = (this.hits.get(key) || 0) + 1; this.hits.set(key, n);
    if (n > max) bad('many', 429);
  }

  // ---- KATALOG ----
  items() {
    const vols = {}, left = {};
    for (const v of this.all('SELECT * FROM vars ORDER BY kind, ml')) { const k = v.kind + '-' + v.ml; (vols[v.item] ||= {})[k] = v.price; (left[v.item] ||= {})[k] = v.stock; }
    return this.all('SELECT * FROM items WHERE gone=0 ORDER BY id DESC').map(i => ({ id: i.id, name: JSON.parse(i.name), about: JSON.parse(i.about), ratio: i.ratio, img: i.img, imgs: this.pics(i), vol: vols[i.id] || {}, left: left[i.id] || {}, tags: JSON.parse(i.tags), off: this.offs(i) }));
  }
  offs(i) { const o = i.pct ? { pct: i.pct, to: i.till } : null; return i.offs ? JSON.parse(i.offs) : { sep: o, sur: o }; }
  pics(i) { const a = JSON.parse(i.imgs); return a.length ? a : i.img ? [i.img] : []; } // img: asosiy (birinchi) rasm
  start(me) {
    return {
      now: Date.now(), items: this.items(), ads: this.all('SELECT * FROM ads ORDER BY id'),
      shop: this.shop(me), app: this.app(),
      me: me ? { id: me.id, name: me.name, photo: me.photo } : null, admin: this.isAdmin(me?.id), super: this.isSuper(me?.id), orders: me ? this.orders(me.id) : [],
    };
  }
  app() { return { on: false, apk: false, logo: null, ...this.get('app') }; } // ilovani admin o'zi yoqadi
  shop(me) { // to'lov raqamlari faqat kirgan odamga
    const s = { phone: '', tg: '', pay: '', pays: [], ...this.get('shop') };
    return me ? s : { phone: s.phone, tg: s.tg };
  }
  promo(code) {
    const r = this.one('SELECT * FROM promos WHERE code=?', str(code, 30).toUpperCase()) || bad('pBad');
    return Date.now() > r.till ? bad('pOld') : r;
  }

  // ---- BUYURTMA: narxni faqat server hisoblaydi ----
  order(me, b) {
    const kind = Object.hasOwn(KINDS, b.kind) ? b.kind : bad('bad'), ml = int(b.ml, 1, 999), qty = int(b.qty, 1, 99);
    const it = this.one('SELECT i.*, v.price, v.stock FROM items i JOIN vars v ON v.item=i.id WHERE i.id=? AND v.kind=? AND v.ml=? AND i.gone=0', int(b.item, 1, 1e9), kind, ml) || bad('gone', 409);
    if (it.stock !== null && it.stock < qty) bad('noStock', 409);
    const promo = b.promo ? this.promo(b.promo) : null;
    const off = this.offs(it)[kind];
    let one = off && Date.now() <= off.to ? cut(it.price, off.pct) : it.price;
    if (promo) one = cut(one, promo.pct);
    if (b.sum !== one * qty) bad('price', 409); // mijoz ko'rgan narx eskirgan
    if (this.one('SELECT COUNT(*) n FROM orders WHERE uid=? AND step=-1 AND off=0', me.id).n >= 5) bad('limit', 429);
    const o = this.one('INSERT INTO orders(uid,item,name,img,kind,ml,qty,base,one,sum,promo,held,t,till) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING *', me.id, it.id, it.name, it.img, kind, ml, qty, it.price, one, one * qty, promo?.code ?? null, it.stock === null ? 0 : 1, Date.now(), Date.now() + this.payTime());
    if (o.held) this.all('UPDATE vars SET stock=stock-? WHERE item=? AND kind=? AND ml=?', qty, it.id, kind, ml); // buyurtma berilishi bilan band qilinadi
    this.tellAdmins(o, me); this.watch();
    const pays = this.shop(true).pays.filter(p => p.num).map(p => `${p.name}: ${p.num}${p.who ? ` (${p.who})` : ''}`).join('\n');
    this.tellUser(o, M.new.map(x => x.replace('{s}', o.sum).replace('{h}', Math.round(this.payTime() / 36e5)) + (pays ? '\n\n' + pays : '')));
    return { orders: this.orders(me.id), items: this.items() };
  }
  view(o) { return { n: o.id, name: JSON.parse(o.name), img: o.img, kind: o.kind, ml: o.ml, qty: o.qty, was: o.base * o.qty, sum: o.sum, step: o.step, off: !!o.off, offBy: o.off, code: o.code, t: o.t, chk: o.chk, why: o.why, till: o.step < 0 ? o.till : null, ...(o.chk && this.checkInfo(o.id)) }; }
  checkInfo(n) { const c = this.one('SELECT type,t FROM checks WHERE ord=?', n); return c && { chkT: c.t, pdf: c.type === 'application/pdf' }; }

  // ---- TO'LOV CHEKI ----
  payTime() { return (+this.env.PAY_HOURS || 24) * 36e5; }
  waiting(uid, n) { return this.one('SELECT * FROM orders WHERE id=? AND uid=? AND step=-1 AND off=0', int(n, 1, 1e12), uid) || bad('moved', 409); }
  seeCheck(me, n) { // chekni faqat egasi va admin ko'radi, keshda saqlanmaydi
    const o = me && this.one('SELECT uid FROM orders WHERE id=?', int(n, 1, 1e12)), c = o && (o.uid === me.id || this.isAdmin(me.id)) && this.one('SELECT type,data FROM checks WHERE ord=?', n);
    return c ? new Response(c.data, { headers: { 'content-type': c.type, 'cache-control': 'private,no-store', 'x-content-type-options': 'nosniff', 'content-disposition': 'inline' } }) : new Response(null, { status: 404 });
  }
  putCheck(o, buf, h, me) {
    const type = fileType(buf) || bad('chekBad'), t = Date.now();
    this.ctx.storage.transactionSync(() => {
      this.all('INSERT INTO checks VALUES(?,?,?,?,?) ON CONFLICT(ord) DO UPDATE SET type=excluded.type, data=excluded.data, h=excluded.h, t=excluded.t', o.id, type, buf, h, t);
      this.all("UPDATE orders SET chk=1, why='' WHERE id=?", o.id);
    });
    const n = { ...o, chk: 1 }, dup = this.twin(o.id), text = `🧾 Chek keldi! ${this.adminText(n, me)}\n\nBankda ${o.sum} so‘m tushganini tekshiring.${dup ? `\n⚠️ Aynan shu chek №${dup} buyurtmaga ham yuborilgan!` : ''}`;
    for (const id of this.admins()) this.bg(this.tgFile(id, buf, type, text, this.adminKeys(n)).catch(() => this.tg('sendMessage', { chat_id: +id, text, ...this.adminKeys(n) })));
  }
  twin(n) { return this.one('SELECT b.ord FROM checks a JOIN checks b ON b.h=a.h AND b.ord<>a.ord WHERE a.ord=? ORDER BY b.ord LIMIT 1', n)?.ord ?? null; } // bitta chek ikki marta ishlatilganmi
  reject(n, t, why) { // t: admin ko'rgan chek vaqti, mijoz yangisini yuborgan bo'lsa, u rad etilmaydi
    const o = this.one('UPDATE orders SET chk=2, why=?, till=? WHERE id=? AND step=-1 AND off=0 AND chk=1 AND EXISTS(SELECT 1 FROM checks WHERE ord=orders.id AND t=?) RETURNING *', why, Date.now() + this.payTime(), int(n, 1, 1e12), int(t, 1, 1e14)) || bad('moved', 409);
    this.tellUser(o, M.rad.map(x => x.replace('{w}', () => why))); this.watch(); return o;
  }
  cancel(o, by) {
    this.all('UPDATE orders SET off=? WHERE id=?', by, o.id);
    if (o.held) this.all('UPDATE vars SET stock=stock+? WHERE item=? AND kind=? AND ml=? AND stock IS NOT NULL', o.qty, o.item, o.kind, o.ml); // omborga qaytadi
  }
  watch() { // eng yaqin muddatga budilnik qo'yadi
    const { t } = this.one('SELECT MIN(till) t FROM orders WHERE step=-1 AND off=0 AND chk<>1'); if (t) this.bg(this.ctx.storage.setAlarm(t + 1000));
  }
  async alarm() { // muddatida to'lanmagan buyurtma atirni band qilib turmaydi
    for (const o of this.all('SELECT * FROM orders WHERE step=-1 AND off=0 AND chk<>1 AND till<=?', Date.now())) { this.cancel(o, 2); this.tellUser(o, M.exp); this.toAdmins(`Muddati tugadi: ${this.adminText({ ...o, off: 2 })}`); }
    this.watch();
  }
  orders(uid) { return this.all('SELECT * FROM orders WHERE uid=? ORDER BY id DESC LIMIT 30', uid).map(o => this.view(o)); }
  newCode() {
    for (;;) {
      const c = Array.from({ length: 6 }, () => ABC[pick(32)]).join('');
      if (/[A-Z]/.test(c) && /\d/.test(c) && !this.one('SELECT 1 FROM orders WHERE code=?', c)) return c;
    }
  }
  next(id, step) { // step: bosgan odam ko'rgan holat, ikki marta bosilsa sakrab ketmaydi
    const o = this.one('SELECT * FROM orders WHERE id=?', int(id, 1, 1e12));
    if (!o || o.off || o.step !== step || step > 3) bad('moved', 409);
    const code = o.code || this.newCode();
    this.all('UPDATE orders SET step=?, code=? WHERE id=?', step + 1, code, o.id);
    const s = this.shop(true); this.tellUser(o, step === 2 ? M.s3.map((x, i) => `${x}\n${M.addr[i]}${s.phone ? '\n' + s.phone : ''}`) : M['s' + (step + 1)], code);
    return this.one('SELECT * FROM orders WHERE id=?', o.id);
  }

  // ---- ADMIN ----
  adminOrders(tail, ...a) { return this.all('SELECT o.*, u.name who, u.uname FROM orders o JOIN users u ON u.id=o.uid ' + tail, ...a).map(o => ({ ...this.view(o), who: o.who, uname: o.uname, promo: o.promo, twin: o.chk ? this.twin(o.id) : null })); }
  adminData() {
    return {
      orders: this.adminOrders('ORDER BY (o.off>0 OR o.step=4), (o.step=-1 AND o.chk=1) DESC, o.id DESC LIMIT 100'),
      promos: this.all('SELECT * FROM promos ORDER BY till DESC'), items: this.items(),
    };
  }
  img(id) { return id == null ? null : typeof id === 'string' && this.one('SELECT id FROM imgs WHERE id=?', id)?.id || bad('bad'); }
  saveImg(buf) {
    const type = fileType(buf); if (!type?.startsWith('image/')) bad('img');
    const id = rand(16);
    this.all('INSERT INTO imgs VALUES(?,?,?)', id, type, buf);
    return id;
  }
  async write(b) { // Telegram nomi yo'q mijozga ham bot orqali yozish mumkin
    const o = this.one('SELECT * FROM orders WHERE id=?', int(b.n, 1, 1e12)) || bad('moved', 409), text = str(b.text, 500) || bad('noText'), l = this.one('SELECT lang FROM users WHERE id=?', o.uid)?.lang || 0;
    const s = this.shop(true), me = [s.phone, s.tg && '@' + s.tg].filter(Boolean).join(', ');
    try { await this.tg('sendMessage', { chat_id: o.uid, text: `💬 ${M.shop[l]} (№${o.id}):\n${text}${me ? '\n\n' + me : ''}` }); } catch { bad('noSend', 502); }
    return {};
  }
  admin(what, b) {
    switch (what) {
      case 'kod': return { order: this.adminOrders('WHERE o.code=?', str(b.code, 40).toUpperCase().replace(/[^A-Z0-9]/g, ''))[0] || bad('codeBad') };
      case 'keyingi': { const { id } = this.next(b.n, b.step); return { ...this.adminData(), order: this.adminOrders('WHERE o.id=?', id)[0] }; }
      case 'bekor': {
        const o = this.one('SELECT * FROM orders WHERE id=? AND off=0 AND step<4', int(b.n, 1, 1e12)) || bad('moved', 409); this.cancel(o, 1);
        this.tellUser(o, M.off); return { ...this.adminData(), order: this.adminOrders('WHERE o.id=?', o.id)[0] };
      }
      case 'rad': { const { id } = this.reject(b.n, b.t, str(b.why, 200)); return { ...this.adminData(), order: this.adminOrders('WHERE o.id=?', id)[0] }; }
      case 'xabar': return this.write(b);
      case 'atir': {
        const lat = str(b.name?.[0], 60) || bad('aName'), name = JSON.stringify([lat, str(b.name[1], 60) || lat, str(b.name[2], 60) || lat]);
        const ab = [0, 1, 2].map(i => str(b.about?.[i], 1000)), about = JSON.stringify(ab.map(x => x || ab[0]));
        if (!RATIOS.includes(b.ratio)) bad('bad');
        const vol = Array.isArray(b.vol) ? b.vol : [], list = Array.isArray(b.imgs) ? b.imgs : b.img ? [b.img] : [];
        if (list.length > 6) bad('aPics');
        const pics = [...new Set(list.map(x => this.img(x) || bad('bad')))], imgs = JSON.stringify(pics), ph = pics[0] ?? null;
        if (!vol.length || vol.length > 24) bad('aLast');
        for (const v of vol) { if (!Array.isArray(v)) bad('bad'); if (!Object.hasOwn(KINDS, v[0])) bad('bad'); int(v[1], 1, 999, 'aNum2'); int(v[2], 1, 999999, 'aNum2'); for (const n of [v[3], v[4]]) if (n != null) int(n, 0, 99999, 'aNum2'); }
        if (new Set(vol.map(v => v[0] + v[1])).size !== vol.length) bad('aHas');
        const offs = JSON.stringify(Object.fromEntries(Object.keys(KINDS).map(k => { const o = b.offs ? b.offs[k] : b; return [k, o?.pct ? { pct: int(o.pct, 1, 99, 'aPct'), to: int(o.till, 1, 1e14, 'aPct') } : null]; })));
        const tags = JSON.stringify(TAGS.filter(x => Array.isArray(b.tags) && b.tags.includes(x)));
        const id = this.ctx.storage.transactionSync(() => {
          let id = b.id;
          const was = id ? this.one('SELECT img,imgs FROM items WHERE id=?', int(id, 1, 1e9)) : null;
          if (id) { if (!this.one('UPDATE items SET name=?,ratio=?,img=?,pct=NULL,till=NULL,offs=?,tags=?,imgs=?,about=? WHERE id=? AND gone=0 RETURNING id', name, b.ratio, ph, offs, tags, imgs, about, int(id, 1, 1e9))) bad('gone', 409); }
          else id = this.one('INSERT INTO items(name,ratio,img,offs,tags,imgs,about) VALUES(?,?,?,?,?,?,?) RETURNING id', name, b.ratio, ph, offs, tags, imgs, about).id;
          // Admin yozayotganda sotuv bo'lgan bo'lsa ham qoldiq buzilmaydi: faqat admin o'zgartirgan farq qo'shiladi
          const cur = new Map(this.all('SELECT * FROM vars WHERE item=?', id).map(v => [v.kind + v.ml, v.stock]));
          this.all('DELETE FROM vars WHERE item=?', id);
          for (const [kind, ml, price, to, from] of vol) { const c = cur.get(kind + ml); this.all('INSERT INTO vars VALUES(?,?,?,?,?)', id, kind, ml, price, to == null ? null : from != null && c != null ? Math.max(0, c + to - from) : to); }
          // olib tashlangan rasm boshqa joyda ishlatilmasa, bazadan ham o'chadi
          for (const x of was ? this.pics(was) : []) if (!pics.includes(x) && !this.one("SELECT 1 FROM orders WHERE img=? UNION SELECT 1 FROM ads WHERE img=? UNION SELECT 1 FROM items WHERE img=? OR imgs LIKE '%'||?||'%'", x, x, x, x)) this.all('DELETE FROM imgs WHERE id=?', x);
          return id;
        });
        return { id, items: this.items() };
      }
      case 'atir-ochir': this.all('UPDATE items SET gone=1 WHERE id=?', int(b.id, 1, 1e9)); return { items: this.items() };
      case 'promo': {
        const code = str(b.code, 30).toUpperCase();
        if (!/^[A-Z0-9]{3,20}$/.test(code)) bad('aCode');
        this.all('INSERT INTO promos VALUES(?,?,?) ON CONFLICT(code) DO UPDATE SET pct=excluded.pct, till=excluded.till', code, int(b.pct, 1, 99, 'aPct'), int(b.till, 1, 1e14, 'aPct')); break;
      }
      case 'promo-ochir': this.all('DELETE FROM promos WHERE code=?', str(b.code, 30)); break;
      case 'reklama':
        if (this.one('SELECT COUNT(*) n FROM ads').n >= 8) bad('aAds');
        this.all('INSERT INTO ads(img) VALUES(?)', this.img(b.img) || bad('bad')); return { ads: this.all('SELECT * FROM ads ORDER BY id') };
      case 'reklama-ochir': this.all('DELETE FROM ads WHERE id=?', int(b.id, 1, 1e9)); return { ads: this.all('SELECT * FROM ads ORDER BY id') };
      case 'dokon': {
        const phone = str(b.phone, 30), tg = str(b.tg, 60).replace(/^(https?:\/\/)?t\.me\//i, '').replace(/^@/, '');
        if (phone && !/^\+?[\d\s()-]{5,}$/.test(phone)) bad('aPhone');
        if (tg && !/^\w{4,32}$/.test(tg)) bad('aTg');
        this.set('shop', { ...this.get('shop'), phone, tg }); return { shop: this.shop(true) };
      }
      case 'ilova': {
        const was = this.app(), app = { on: b.on === true, apk: b.apk === true, logo: this.img(b.logo) };
        if (app.logo && this.one('SELECT type FROM imgs WHERE id=?', app.logo).type !== 'image/png') bad('img');
        this.set('app', app); if (was.logo && was.logo !== app.logo) this.all('DELETE FROM imgs WHERE id=?', was.logo);
        return { app };
      }
      case 'tolov': {
        if (!Array.isArray(b.pays) || b.pays.length > 10) bad('bad');
        const pays = b.pays.map(p => ({ name: str(p?.name, 40) || bad('aPayBad'), num: str(p.num, 40), who: str(p.who, 60), qr: this.img(p.qr) }));
        if (pays.some(p => !p.num && !p.qr)) bad('aPayBad'); // raqam yoki QR-kod, kamida bittasi
        for (const { qr } of this.shop(true).pays) if (qr && !pays.some(p => p.qr === qr)) this.all('DELETE FROM imgs WHERE id=?', qr);
        this.set('shop', { ...this.get('shop'), pays, pay: str(b.pay, 600) }); return { shop: this.shop(true) };
      }
      default: bad('bad', 404);
    }
    return this.adminData();
  }

  // ---- TELEGRAM ----
  async tg(method, body) {
    const r = await fetch(`${this.env.TG_API || 'https://api.telegram.org'}/bot${String(this.env.BOT_TOKEN).trim()}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(10000) });
    const d = await r.json();
    if (!d.ok) throw new Error(`Telegram ${method}: ${d.description}`);
    return d.result;
  }
  async tgFile(id, buf, type, caption, extra) {
    const f = new FormData(), pic = type !== 'application/pdf'; f.set('chat_id', String(id)); f.set('caption', caption.slice(0, 1000)); f.set('reply_markup', JSON.stringify(extra.reply_markup));
    f.set(pic ? 'photo' : 'document', new Blob([buf], { type }), pic ? 'chek.jpg' : 'chek.pdf');
    const d = await (await fetch(`${this.env.TG_API || 'https://api.telegram.org'}/bot${String(this.env.BOT_TOKEN).trim()}/${pic ? 'sendPhoto' : 'sendDocument'}`, { method: 'POST', body: f, signal: AbortSignal.timeout(20000) })).json();
    if (!d.ok) throw new Error('Telegram chek: ' + d.description);
  }
  async tgGet(file) { // Telegramdan faylni olib keladi
    const f = await this.tg('getFile', { file_id: file }); if (f.file_size > CHEK) return null;
    const r = await fetch(`${this.env.TG_API || 'https://api.telegram.org'}/file/bot${String(this.env.BOT_TOKEN).trim()}/${f.file_path}`, { signal: AbortSignal.timeout(20000) });
    return r.ok ? r.arrayBuffer() : null;
  }
  admins() { return this.env.BOT_TOKEN ? String(this.env.ADMIN_ID || '').split(',').map(x => x.trim()).filter(Boolean) : []; }
  toAdmins(text) { for (const id of this.admins()) this.bg(this.tg('sendMessage', { chat_id: +id, text })); }
  bg(p) { this.ctx.waitUntil(p.catch(e => console.error(e?.message))); } // xabar yetmasa ham buyurtma saqlanadi
  hookKey() { return sha('webhook:' + String(this.env.BOT_TOKEN).trim()); }
  async bot(origin) { // birinchi kirishda botni saytga o'zi ulaydi
    if (!this.env.BOT_TOKEN) bad('bot', 503);
    const secret = await this.hookKey(), key = await sha(secret + origin), saved = this.get('bot');
    if (saved?.key === key) return saved.name;
    try {
      const { username } = await this.tg('getMe');
      await this.tg('setWebhook', { url: origin + '/api/telegram', secret_token: secret, allowed_updates: ['message', 'callback_query'] });
      this.set('bot', { key, name: username, origin });
      return username;
    } catch (e) { console.error(e?.message); bad(/Unauthorized|Not Found/.test(e?.message) ? 'botKey' : 'botNet', 503); } // Telegram kalitni tanimadi yoki javob bermadi
  }
  async login(b, url) {
    const name = await this.bot(url.origin), st = rand(16), poll = rand(32), num = 10 + pick(90), t = Date.now();
    const [a, c] = await Promise.all([sha(st), sha(poll)]);
    this.all('DELETE FROM logins WHERE exp<?', t); this.all('DELETE FROM sessions WHERE exp<?', t);
    this.all('INSERT INTO logins(st,poll,num,lang,exp) VALUES(?,?,?,?,?)', a, c, num, lang(b.lang), t + 10 * MIN);
    return { url: `https://t.me/${name}?start=${st}`, num, key: poll };
  }
  async loginState(b) {
    const k = await sha(str(b.key, 64)), sid = rand(32), h = await sha(sid);
    const r = this.one('SELECT * FROM logins WHERE poll=? AND exp>?', k, Date.now());
    if (!r) return json({ state: 'old' });
    if (!r.ok) return json({ state: 'wait' });
    this.all('DELETE FROM logins WHERE poll=?', k);
    this.all('INSERT INTO sessions VALUES(?,?,?)', h, r.uid, Date.now() + 90 * DAY);
    return json({ state: 'ok' }, 200, { 'set-cookie': `sid=${sid}; Path=/; Max-Age=${90 * 86400}; HttpOnly; Secure; SameSite=Lax` });
  }
  async hook(req) {
    if (!this.env.BOT_TOKEN || req.headers.get('x-telegram-bot-api-secret-token') !== await this.hookKey()) bad('bad', 403);
    const u = await req.json();
    // Telegram xatoda qayta yuboraveradi, shuning uchun doim 200 qaytaramiz
    try { if (u.message) await this.onMessage(u.message); else if (u.callback_query) await this.onTap(u.callback_query); } catch (e) { console.error(e?.message); }
    return json({});
  }
  async onMessage(m) {
    if (m.chat?.type !== 'private' || !m.from) return;
    const say = (text, extra) => this.tg('sendMessage', { chat_id: m.chat.id, text, ...extra });
    if (m.text === '/id') return say('ID: ' + m.from.id);
    const st = /^\/start ([0-9a-f]{32})$/.exec(m.text || '')?.[1];
    const file = m.photo?.length ? (m.photo.filter(p => !(p.file_size > CHEK)).at(-1) || m.photo[0]).file_id : m.document?.file_id;
    if (file) return this.botCheck(m.from.id, file, say);
    if (!st) { const s = this.shop(true); return say(['Umar-Parfum: ' + (this.get('bot')?.origin || ''), s.phone, s.tg && '@' + s.tg].filter(Boolean).join('\n')); }
    const h = await sha(st);
    const r = this.one('UPDATE logins SET uid=? WHERE st=? AND exp>? AND ok=0 AND (uid IS NULL OR uid=?) RETURNING *', m.from.id, h, Date.now(), m.from.id);
    if (!r) return say(M.old[0]);
    const nums = new Set([r.num]); while (nums.size < 3) nums.add(10 + pick(90));
    return say(M.ask[r.lang], { reply_markup: { inline_keyboard: [[...nums].sort((a, b) => a - b).map(n => ({ text: String(n), callback_data: `k:${st}:${n}` }))] } });
  }
  async botCheck(uid, file, say) { // mijoz chekni saytga emas, botga tashlasa ham buyurtmasiga tushadi
    const l = lang(this.one('SELECT lang FROM users WHERE id=?', uid)?.lang), list = this.all('SELECT * FROM orders WHERE uid=? AND step=-1 AND off=0 AND chk<>1 ORDER BY id DESC', uid);
    if (!list.length) return say(M.noWait[l] + ': ' + (this.get('bot')?.origin || ''));
    if (list.length === 1) return say(await this.takeCheck(uid, list[0].id, file, l));
    this.set('chek:' + uid, file);
    return say(M.which[l], { reply_markup: { inline_keyboard: list.map(o => [{ text: `№${o.id} ${JSON.parse(o.name)[l]}, ${o.ml} ml = ${o.sum}`, callback_data: 'c:' + o.id }]) } });
  }
  async takeCheck(uid, n, file, l) {
    const buf = await this.tgGet(file); if (!buf || buf.byteLength > CHEK || !fileType(buf)) return M.badF[l];
    const h = hex(await crypto.subtle.digest('SHA-256', buf));
    try { this.putCheck(this.waiting(uid, n), buf, h, this.one('SELECT * FROM users WHERE id=?', uid)); } catch (e) { if (e instanceof Err) return M.noWait[l]; throw e; }
    return `№${n}: ${M.chk[l]}`;
  }
  async onTap(q) {
    const [kind, a, b] = String(q.data || '').split(':'), from = q.from;
    const answer = text => this.tg('answerCallbackQuery', { callback_query_id: q.id, ...(text && { text }) });
    const edit = (text, extra) => {
      if (!q.message) return; const at = { chat_id: q.message.chat.id, message_id: q.message.message_id, ...extra };
      return q.message.photo || q.message.document ? this.tg('editMessageCaption', { ...at, caption: text.slice(0, 1000) }) : this.tg('editMessageText', { ...at, text });
    };
    if (kind === 'k') {
      const h = await sha(a), r = this.one('SELECT * FROM logins WHERE st=? AND uid=? AND ok=0 AND exp>?', h, from.id, Date.now());
      if (!r || r.num !== +b) {
        if (r) this.all('DELETE FROM logins WHERE st=?', h);
        await answer(); return edit(r ? M.wrong[r.lang] : M.old[0]);
      }
      const name = str([from.first_name, from.last_name].filter(Boolean).join(' '), 80) || 'Telegram';
      this.all('INSERT INTO users(id,name,uname,lang,t) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, uname=excluded.uname, lang=excluded.lang', from.id, name, from.username ?? null, r.lang, Date.now());
      this.all('UPDATE logins SET ok=1 WHERE st=?', h);
      this.bg(this.photo(from.id));
      await answer(); return edit(M.in[r.lang]);
    }
    if (kind === 'c') {
      const file = this.get('chek:' + from.id), l = lang(this.one('SELECT lang FROM users WHERE id=?', from.id)?.lang); await answer();
      if (!file) return edit(M.noWait[l]);
      this.all('DELETE FROM meta WHERE k=?', 'chek:' + from.id); return edit(await this.takeCheck(from.id, +a, file, l));
    }
    if ((kind === 'o' || kind === 'r') && this.isAdmin(from.id)) {
      try {
        const o = kind === 'r' ? this.reject(+a, +b, '') : this.next(+a, +b);
        await answer('✅'); return edit(this.adminText(o), this.adminKeys(o));
      } catch (e) { if (!(e instanceof Err)) throw e; return answer('Holat allaqachon o‘zgargan. Admin panelni qarang.'); }
    }
    return answer();
  }
  async photo(uid) {
    const p = (await this.tg('getUserProfilePhotos', { user_id: uid, limit: 1 })).photos?.[0];
    if (!p) return;
    const f = await this.tg('getFile', { file_id: p[0].file_id }); // eng kichigi, 160px
    const r = await fetch(`${this.env.TG_API || 'https://api.telegram.org'}/file/bot${String(this.env.BOT_TOKEN).trim()}/${f.file_path}`, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) return;
    const id = this.saveImg(await r.arrayBuffer()), was = this.one('SELECT photo FROM users WHERE id=?', uid)?.photo;
    this.all('UPDATE users SET photo=? WHERE id=?', id, uid);
    if (was) this.all('DELETE FROM imgs WHERE id=?', was);
  }
  adminText(o, u = this.one('SELECT * FROM users WHERE id=?', o.uid)) {
    const st = o.off ? ['', 'Bekor qilindi', 'Muddati tugadi', 'Mijoz bekor qildi'][o.off] : o.step < 0 ? ['To‘lov kutilmoqda', 'Chek tekshirilmoqda', 'Chek rad etildi'][o.chk] : ['To‘lov qilindi', M.s1[0], M.s2[0], 'Tayyor', 'Topshirildi'][o.step];
    return `Buyurtma №${o.id}\n${JSON.parse(o.name)[0]}, ${o.kind ? KINDS[o.kind][0] + ', ' : ''}${o.ml} ml × ${o.qty}\nJami: ${o.sum} so‘m${o.promo ? `\nPromokod: ${o.promo}` : ''}\nMijoz: ${u.name}${u.uname ? ' @' + u.uname : ''}${o.code ? `\nKod: ${o.code}` : ''}\n\nHolati: ${st}`;
  }
  adminKeys(o) { return { reply_markup: { inline_keyboard: o.off || o.step > 3 ? [] : [[{ text: NEXT[o.step + 1], callback_data: `o:${o.id}:${o.step}` }], ...(o.step < 0 && o.chk === 1 ? [[{ text: 'Chekni rad etish', callback_data: `r:${o.id}:${this.checkInfo(o.id)?.chkT}` }]] : [])] } }; }
  tellAdmins(o, me) {
    const left = o.held ? `\nOmborda qoldi: ${this.one('SELECT stock FROM vars WHERE item=? AND kind=? AND ml=?', o.item, o.kind, o.ml).stock} dona` : '';
    for (const id of this.admins()) this.bg(this.tg('sendMessage', { chat_id: +id, text: '🛍 Yangi! ' + this.adminText(o, me) + left, ...this.adminKeys(o) }));
  }
  tellUser(o, msg, code = '') {
    const l = this.one('SELECT lang FROM users WHERE id=?', o.uid)?.lang || 0;
    if (this.env.BOT_TOKEN) this.bg(this.tg('sendMessage', { chat_id: o.uid, text: `№${o.id} ${JSON.parse(o.name)[l]}, ${o.kind ? KINDS[o.kind][l] + ', ' : ''}${o.ml} ml\n${msg[l].replace('{c}', code)}` }));
  }
}
