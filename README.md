# Umar-Parfum

Atir do'koni: katalog, buyurtma, profil, admin panel. Server va baza Cloudflare'da ishlaydi.

## Ishga tushirish

1. **Bot ochish.** Telegramda `@BotFather` ga `/newbot` yozing. U bergan token (maxfiy kalit) faqat 3-qadamda kerak, uni hech kimga yubormang.
2. **Saytni joylash.** `dash.cloudflare.com` da ro'yxatdan o'ting: Workers & Pages → Create → Import a repository → `Umar-Parfum` → Deploy. Loyiha nomi `umar-parfum` bo'lsin.
3. **Kalitni kiritish.** Loyiha → Settings → Variables and Secrets → Add. Turi **Secret**, nomi `BOT_TOKEN`, qiymati – bot tokeni. Deploy bosing.
4. **O'zingizni egasi qilish.** Saytga Telegram orqali kiring, Profilda ID raqamingiz chiqadi. Xuddi 3-qadamdagidek `ADMIN_ID` nomli Secret qo'shing, qiymati – shu raqam. Sahifani yangilang: ☰ ichida "Admin panel" chiqadi.
5. **To'ldirish.** Admin panelda do'kon ma'lumotlari, atirlar, promokod va reklama rasmlarini kiriting.

**Ilova:** Admin → Ilova bo'limida yoqiladi (faqat super admin: Cloudflare'da `SUPER_ID` ga Telegram ID yoziladi, ID ni botga `/id` yozib bilasiz) va o'chiriladi, logotip ham shu yerda almashadi. APK `android/` papkasida yig'iladi (`UP_KEY`, `UP_PASS` bilan) va `public/umar-parfum.apk` ga qo'yiladi. Belgilar: `python3 android/belgi.py logo.png`.

Botni saytga ulash avtomatik: birinchi marta "Telegram orqali kirish" bosilganda bo'ladi.

## Dasturchi uchun

- `public/index.html` – sahifa, `src/index.js` – server (Durable Object ichida SQLite), `test/test.mjs` – sinovlar.
- `npm install`, `npm test`. Mahalliy ishga tushirish: `.dev.vars` ga `BOT_TOKEN` va `ADMIN_ID` yozib, `npm run dev`.
