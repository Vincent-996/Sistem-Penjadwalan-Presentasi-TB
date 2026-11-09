# Log Sesi 03 — Auth Admin Backend (JWT Cookie)

## Tujuan Sesi:
- Memulai auth admin pasca tabel Prisma beres: pilih pendekatan session, install lib, seed 1 admin, bangun login/logout/me/change-password + middleware `authenticate` + `requireRole`, terverifikasi hidup.

## Progress yang diselesaikan:
- Pendekatan session: opsi A (JWT di httpOnly cookie) dipilih; opsi B (express-session + Postgres) didokumentasikan trade-off-nya.
- Lib terinstall: `bcryptjs`, `jsonwebtoken`, `cookie-parser` + `@types/*` (ketahuan `cookie-parser` ketinggalan, sudah dipasang).
- `.env` / `.env.example`: tambah `JWT_SECRET`, `JWT_EXPIRE_IN=3600`, `ROOT_EMAIL`, `ROOT_PASSWORD`; `.env.example` dikosongkan nilainya (placeholder), `.env` tetap nilai asli (git-ignored).
- `prisma/seed.ts` dibuat: baca env + guard kosong, hash bcryptjs round 10, `findUnique` idempotent, create `User role ADMIN` + pasangan `Admin`; terverifikasi 1 baris ADMIN + hasAdmin true.
- Struktur modul per fitur disepakati: `src/modules/auth/auth.ts` (route) + `src/modules/auth/middleware.ts` (bukan `src/routes` flat).
- `src/app.ts`: tambah `cookieParser()`, mount `app.use("/api/auth", authRouter)`; ketahuan pola salah (Router di app.ts) sudah dibetulkan.
- `POST /api/auth/login`: validasi 400, pesan 401 generik anti-enumeration, `compare`, `jwt.sign({id_user, role})`, cookie httpOnly SameSite lax maxAge detik×1000, JSON `{role}`; terverifikasi 200/401/400.
- Bug ESM ketemu: `import { sign } from "jsonwebtoken"` crash SyntaxError → ganti default import `jwt.sign`; ini sebab test sempat dapat 501 basi dari proses lama (port 3000 ketahan proses basi, sudah dibersihkan).
- `GET /api/auth/me` (authenticate): terverifikasi 200 + payload / 401 tanpa cookie.
- `requireRole(...boleh: string[])` generik: matriks terverifikasi (tanpa token 401, ADMIN 200, MAHASISWA 403, palsu 401); bug `in` vs `includes` + guard undefined + `String[]`→`string[]` sudah dibetulkan.
- `POST /api/auth/logout`: `clearCookie` + 200.
- `POST /api/auth/change-password` (authenticate): cek lama via compare, validasi baru ≥8 char + beda, hash + update, clearCookie + 200; full flow terverifikasi (salah 401, pendek 400, sukses 200, login lama mati, login baru hidup, password di-restore).
- File test sementara (`.tmp-*.mts`) selalu dihapus habis verifikasi.

## Log Percakapan:

- User: Tabel Prisma beres, mau mulai auth admin, langkahnya gimana?
- Turn: Cek spec + schema + src; beri roadmap 6 langkah (lib+env, route auth, middleware+RBAC, seed admin, halaman login, test); minta pilih JWT vs session + konfirmasi migrate.

- User: Jelasin kedua opsi.
- Turn: Opsi A JWT cookie (stateless, simpel) vs opsi B express-session+PG (revoke instan, query tiap request); beri uji pemahaman soal token curian.

- User: Pilih cookies (opsi A); lib apa + hash password?
- Turn: `bcryptjs` (hash/compare), `jsonwebtoken` (sign/verify), `cookie-parser` (+ `@types` dev); `password_hash VarChar(100)` muat bcrypt 60; next setup `JWT_SECRET` + expiry; uji kenapa compare bukan `===`.

- User: Modul npm sesuai nama di terminal?
- Turn: `npm install bcryptjs jsonwebtoken cookie-parser` + `npm install -D @types/...`.

- User: JWT_SECRET untuk apa, JWT_EXPIRES_IN penulisannya gimana?
- Turn: Secret = kunci sign/verify server-only; expiry format `15m/1h/7d`/detik; isi `1h` dulu.

- User: Kalau kelompok, secret beda-beda gimana?
- Turn: Cek `.gitignore` (`.env` ignored); beda lokal boleh (token tak lintas laptop), samakan untuk demo/staging/prod via jalur aman; `.env.example` placeholder saja.

- User: Secret demo nggak acak, next ngapain?
- Turn: Cek `package.json` — `cookie-parser` ketinggalan (cuma types); instruksi install + seed 1 admin (hash→User ADMIN→Admin).

- User: Frontend dulu atau backend dulu?
- Turn: Backend dulu (kontrak API; frontend cuma fetch); slice seed → login+me → halaman login.

- User: Seed 1 admin maksudnya gimana?
- Turn: Data awal via Prisma (akun khusus, tanpa register publik): User + pasangan Admin.

- User: Dimasukin langsung ke DB, nggak ada hubungan migration karena bukan DDL?
- Turn: Betul; migration=DDL ter-track, seed=DML tak bikin migrasi; ingatkan idempotent (upsert/cek-dulu).

- User: Insert User dulu baru Admin?
- Turn: Ya, FK `Admin.id_user`→`User`; dua langkah atau nested create; sarankan transaksi.

- User: Mending User→sub-tabel atau tabel pisah langsung?
- Turn: Pertahankan User→sub (satu pintu login + email unik + RBAC gampang); minus risiko inkonsistensi role vs sub-tabel, jaga di logic.

- User: Hash-nya gimana pas seeding langsung?
- Turn: Hash di script seed (memory) via bcryptjs salt 10–12; login pakai compare; seed+login wajib lib sama.

- User: Hmm gimana itu?
- Turn: Konsep satu arah + garam acak (ilustrasi luar proyek); uji kenapa garam tak disimpan terpisah.

- User: Hash di TypeScript? Pakai bcryptjs?
- Turn: Ya, di script seed TS backend; bukan SQL/frontend.

- User: Cara pakai bcryptjs?
- Turn: 2 fungsi: hash pas seed, compare pas login; pakai versi async; coba file coba-coba dummy dulu.

- User: Script bakal dihapus kan?
- Turn: Jangan; simpan sebagai `prisma/seed.ts` (password dummy/env) buat reproduksibilitas tim/demo.

- User: File taro di src?
- Turn: Jangan; `src/` ikut build, seed tooling → `prisma/seed.ts`.

- User: Pandu bikinnya.
- Turn: Cicil: import db + hash + baca env; minta paste file sebelum lanjut insert.

- User: Sintaksnya kaya gimana?
- Turn: 3 baris import+env (akhiran `.js` ESM); minta tulis + `tsc --noEmit`.

- User: Gini bukan importnya?
- Turn: Cek file — 3 import benar; next baca env dengan guard.

- User: SEED email+password di env juga?
- Turn: Ya di `.env`; `.env.example` placeholder saja.

- User: Nulisnya gimana, belum terbiasa TS?
- Turn: Pola `process.env.KEY` (`string|undefined`) + throw kalau kosong; duplikasi buat password.

- User: Gini bukan?
- Turn: Cek file — guard benar tapi pakai `username` (schema butuh `email`+`nama`); minta ganti.

- User: Name masuk env juga?
- Turn: Tidak wajib (non-sensitif, hardcode "Admin" boleh).

- User: Oke udah.
- Turn: Cek file — email+nama OK; next hash + insert idempotent.

- User: Cara pakai bcryptjs buat hash?
- Turn: `await hash(password, 10)` di fungsi async (pola umum luar proyek).

- User: Kasih contoh sintaks?
- Turn: Contoh luar proyek (file coba terpisah, jangan copy ke seed).

- User: Code snippet-nya?
- Turn: Snippet generik luar proyek (`hash("kata-dummy", 10)`); terapkan polanya di seed.

- User: Ini kenapa error ya?
- Turn: Cek file + `tsc` (lolos) + `tsx seed` (jalan); ternyata tak repro — minta pesan error persis; temuan samping: `ROOT_EMAIL="admin"` bukan format email + `.env.example` isi secret asli.

- User: [screenshot overload hash]
- Turn: `string|undefined` lolos guard top-level tapi tidak ke closure; pindah baca env+guard ke dalam `seed()`.

- User: Udah beres.
- Turn: Cek file — guard dalam fungsi OK; next insert idempotent (findUnique skip / create).

- User: Sintaks Prisma akses DB gimana?
- Turn: `db.user.*` via singleton; `findUnique({where:{email}})`; coba + console.log dulu.

- User: Metodenya apa aja? Jelasin semua?
- Turn: Fokus 4 (findUnique/findMany/create/upsert); sisanya nanti.

- User: Gimana pakenya, contohin?
- Turn: Snippet `findUnique` 1 baris.

- User: Dia tau bandingin variabel vs kolom dari mana?
- Turn: Shorthand `{email}` = `{email: email}` (key=kolom, value=variabel).

- User: Udah.
- Turn: Cek — query di luar `seed()` (bug lokasi); pindah masuk bawah hash.

- User: Done.
- Turn: Cek — lokasi benar; next if-skip + create; ingatkan hapus print secret.

- User: Done.
- Turn: Cek — if benar tapi print password masih ada; next create User+Admin transaksi.

- User: Ga usah dibuang, buat demo.
- Turn: Tolak (spec 3.3; log bocorin kredensial); print email+status saja.

- User: Yaudah didiemin sementara, abaikan.
- Turn: Catat PR sementara; lanjut create.

- User: Sintaks create gimana di Prisma?
- Turn: Pola `db.user.create({data})` kolom ikut schema; tampung `newUser` buat id Admin.

- User: Minta sintaks real snippet.
- Turn: Snippet create User 3 baris.

- User: Udah.
- Turn: Cek — User benar; snippet create Admin 1 baris; minta test seed.

- User: Udah aman?
- Turn: Verifikasi `tsc` + seed + query DB: 1 User ADMIN + hasAdmin true → aman; PR: print, cookie-parser, `.env.example` secret.

- User: Kosongin env gimana?
- Turn: Kosongkan `.env.example` saja (placeholder), `.env` tetap asli.

- User: String kosong ke-detect undefined?
- Turn: Guard falsy tangkap dua-duanya; bahaya hanya jika `=== undefined`.

- User: Jadi `!` buat string kosong ketangkep?
- Turn: Ya (`!""` true).

- User: Done.
- Turn: Cek `.env.example` — secret kosong OK; next install cookie-parser + login.

- User: Udah diinstall harusnya tadi.
- Turn: Cek `package.json` — `cookie-parser` ada; next kabelin di `app.ts`.

- User: Berarti `app.post`?
- Turn: Jangan; Router terpisah + `app.use("/api/auth", router)` (design pattern spec).

- User: Gimana itu, kasih contoh?
- Turn: Pola umum luar proyek (router dummy + prefix); bikin router kosong dulu.

- User: Contoh nulis routernya...
- Turn: Snippet generik luar proyek (`contohRouter` + `/contoh`).

- User: Itu buat di app.ts?
- Turn: Bukan; snippet=file route sendiri, app.ts cuma tempelan prefix.

- User: Minta ajarin yang di app.ts...
- Turn: 2 hal (import + `app.use` prefix); sesuaikan nama file.

- User: Hah?
- Turn: Cek `app.ts` — ketahuan Router dibuat di app.ts tapi tak dipakai; hapus, tambah cookie-parser saja.

- User: Gatau nulis apapun sama sekali.
- Turn: Snippet 2 baris (`import cookieParser`, `app.use(cookieParser())`).

- User: Done.
- Turn: Cek + `tsc` ijo; next file router kosong di modul auth.

- User: Directory per komponen ada routes-nya, bukan semua route 1 folder?
- Turn: Setuju per fitur (route+logic per modul, nyambung repo pattern db.ts); minta bikin folder auth.

- User: Ya memang, itu yang gw bilang. Lu malah suruh src/routes.
- Turn: Akui salah; bikin `src/modules/auth/`.

- User: Gimana isinya?
- Turn: Snippet router kosong 2 baris.

- User: Udah.
- Turn: Cek glob — file jadi `modules/auth/auth.ts`; next tempel 2 baris di app.ts.

- User: `app.use` manggilin semua address get/post?
- Turn: Ya; prefix + path router digabung.

- User: Post sama get masangnya sama?
- Turn: Sama; beda cuma method di router.

- User: Berarti bikin post /api/auth di auth.ts?
- Turn: Ya; skeleton 501 dulu (`post("/login")` = `/api/auth/login`).

- User: Gimana bikinnya?
- Turn: Snippet skeleton 501.

- User: Kenapa namanya /login, tadi di app /api/auth?
- Turn: Gabungan prefix + path.

- User: /api/auth kita yang nentuin di app?
- Turn: Ya; konvensi `/api` misah dari statik.

- User: Semua modul urutannya gini (tempel router, export, define get/post)?
- Turn: Ya, pola sama tiap fitur.

- User: Selalu `_req, res`?
- Turn: `_req` = sengaja tak dipakai; butuh body → `req`.

- User: Udah, coba lu curl.
- Turn: Test: 501 sesuai skeleton (bukan 404) → tempelan benar.

- User: Body disimpen dimana?
- Turn: `req.body` (dari `express.json()`).

- User: Semua info di `req.body.sesuatu`? Nama dari frontend?
- Turn: Ya, kontrak nama field berdua.

- User: `_` bisa dibuang?
- Turn: Bisa → `req`.

- User: Oke udah, terus hash lagi ya?
- Turn: Jangan; pakai compare (garam acak → `===` selalu false).

- User: Kenapa langsung hash dibandingin mentah?
- Turn: Compare hash-ulang internal pakai garam simpanan; tanpa decrypt.

- User: Maksud gw hash lagi body terus compare DB?
- Turn: Konsep benar, cara jangan manual — pakai `compare()`.

- User: Cara narik hashed password dari DB?
- Turn: `findUnique` by email (pola seed); null → 401 generik.

- User: Kenapa merah ya?
- Turn: Cek file + `tsc`: `TS2339` — Promise belum `await`; bikin async + await + null check.

- User: Gini ya?
- Turn: Cek — async/await/null OK; kurang `await` compare + respon 401/200.

- User: Cara ngeroute ke 401/200?
- Turn: `res.status().json()` per cabang; jangan selesai tanpa respon.

- User: Jadi JSON semua dulu aja ya?
- Turn: Ya; frontend baca JSON buat redirect.

- User: Gini ya?
- Turn: Cek + `tsc` ijo; PR: validasi input + samakan pesan 401 (anti-enumeration).

- User: Status 400 dan 401 apa?
- Turn: 400 request cacat; 401 kredensial salah/belum terautentikasi.

- User: Gini ya?
- Turn: Cek — validasi+pesan benar; bug: 400 tanpa `return` → double response.

- User: Beres.
- Turn: Test hidup `tsc` + curl (benar/salah/kosong) — pertama kena 501 basi (proses lama tahan port); selidiki `ss`/`ps`, bunuh proses basi; test ulang dengan parsing env benar (komentar trailing) → 200/401/400 OK.

- User: Next gimana?
- Turn: Cek file; bug: 200 tanpa kirim (cookie saja) + double return; tambah JSON role.

- User: Isi role buat redirect maksudnya body JSON?
- Turn: Ya; role (+nama/email), tanpa secret/token/hash.

- User: Gini?
- Turn: Cek + test port-acak (hindari rebutan 3000): sempat gagal (server basi + `pgrep` bunuh shell sendiri + `tsx -e` CJS + resolusi dotenv /tmp); pakai file tmp di proyek → hasil: 200 + Set-Cookie httpOnly + role ADMIN; file tmp dihapus.

- User: Next gimana?
- Turn: Next middleware auth + `requireRole` sebelum logout/me.

- User: Middleware-nya gimana sih?
- Turn: Penunggu depan handler (lolos `next()`, gagal 401); 2 lapis (verify, cek role); taro di modul auth.

- User: Middleware sendiri ngisinya gimana?
- Turn: Skeleton `(req,res,next)` + `next()`; jelaskan peran tiap param.

- User: Ini fungsi dari Express?
- Turn: Bukan bawaan; pola yang dimengerti Express (urutan pendaftaran = urutan jalan).

- User: Taronya di /modules/auth/?
- Turn: Ya, misal `middleware.ts`.

- User: Terus gimana?
- Turn: Cek glob — belum ada file; next isi verify.

- User: Kalau ga ada token artinya session ga ada/expired kan?
- Turn: Ya (belum login/logout/expired dibuang browser); basi-yang-terkirim di-handle verify→401.

- User: Done.
- Turn: Cek — baca cookie benar; tambah `return` + isi verify try/catch (import default!).

- User: Gini? Belum handle catch.
- Turn: Cek — struktur benar; tambah tempel `(req as any).user` + `next()` di try, 401 di catch.

- User: Tempel ke request gimana, catch token salah gimana?
- Turn: Snippet tempel + `next()`; snippet 401 generik di catch.

- User: Verify langsung throw kalau beda?
- Turn: Ya; tak ada null — throw → 401.

- User: `(req as any).user = valid` ngapain?
- Turn: Nitip payload biar handler tak verify ulang.

- User: Alur jalannya gimana?
- Turn: Login set cookie → request bawa cookie → verify+titip+next → handler pakai titipan; gagal 401.

- User: `next()` kemana? Diatur dimana?
- Turn: Ke fungsi berikut yang didaftar di route itu.

- User: Kalau di posisi gw?
- Turn: Belum kemana-mana (middleware belum dipasang); next step pasang ke route.

- User: Handler selanjutnya ngapain?
- Turn: Pakai titipan (me: profil by id; admin: cek role → CRUD).

- User: Kenapa nggak verified → langsung sesuatu lewat route?
- Turn: Anti-duplikasi; verify sekali, dipakai banyak route.

- User: Jadi next ngapain ini?
- Turn: Cek file — middleware lengkap; next pasang ke route (`GET /me`).

- User: Handler-nya apa?
- Turn: Snippet `/me` (import authenticate + GET kembalikan titipan).

- User: Gini?
- Turn: Cek + `tsc` ijo + test cookie flow: login 200, me+cookie 200 (ADMIN), me-kosong 401; rapikan import belakangan; next `requireRole(ADMIN)`.

- User: requireRole harusnya cabang 3 (admin/mahasiswa/dosen)?
- Turn: Tidak; 1 fungsi generik terima daftar role.

- User: Maksudnya nanti halaman berbeda?
- Turn: Halaman = frontend redirect by role; requireRole = backend per endpoint.

- User: Berarti endpoint admin-only, mahasiswa-only, dosen-only?
- Turn: Ya; tiap route deklarasi izinnya; bikin di middleware.ts.

- User: Bikinnya di bagian mana?
- Turn: Di bawah `authenticate`, bentuk factory (balikin middleware); skeleton dulu.

- User: Masih bingung gunanya authenticate, baris 34 auth.ts udah respon?
- Turn: Respon login sekali saja; authenticate lindungi request sesudahnya (tanpa dia /me+admin API bebas ditembak).

- User: Gimana bikinnya?
- Turn: Skeleton `requireRole(...boleh: string[])`.

- User: Kenapa authenticate ga di-export, ini di-export?
- Turn: Dua-duanya exported; beda langsung-middleware vs factory.

- User: `...boleh: String[]` apa?
- Turn: Rest parameter → array string; fleksibel jumlah role.

- User: DB cuma ADMIN/DOSEN/MAHASISWA, kenapa tetap ini?
- Turn: Tetap berguna (subset per endpoint); nanti `string`→union/enum.

- User: Maksudnya kenapa tetap ada filtering?
- Turn: Login=bukti siapa; filter=bukti boleh apa (RBAC spec; cegah mahasiswa tembak admin API).

- User: Done.
- Turn: Cek — skeleton OK; koreksi `String[]`→`string[]` + logic 401/403/next; jelaskan 401 vs 403.

- User: (tanya logging sesi?) → jawab "belum selesai ini".
- Turn: Lanjut; minta apply koreksi, rencanakan test route admin dummy.

- User: Tadi ngambil user gimana dari body?
- Turn: Login dari body; sesudahnya dari titipan (body bisa dipalsu).

- User: Baca role-nya `user.role`?
- Turn: Ya; `(req as any).user.role` (payload sign).

- User: Gini?
- Turn: Cek — bug: `user` undefined → 500 + `in` cek index (ADMIN selalu 403); ganti guard + `includes`.

- User: Kapan user terisi tapi role ga ada?
- Turn: Token lama tanpa role / aneh lolos verify; guard murah anti-500.

- User: Gini?
- Turn: Cek + `tsc` ijo + test matriks mini-app: tanpa token 401, ADMIN 200, MAHASISWA 403, palsu 401.

- User: Jadi requireRole berisi array roles berhak; halaman admin isi ADMIN saja?
- Turn: Ya; gabungan tinggal sebut dua-duanya.

- User: Oke lanjut.
- Turn: Snippet `POST /logout` (clearCookie sama + 200; tanpa authenticate).

- User: Next.
- Turn: Spec `change-password`: alur 6 langkah (body lama+baru, id titipan, findById, compare, validasi ≥8+beda, hash+update+clearCookie+200).

- User: Ini dikerjain semua di auth?
- Turn: Ya, modul auth.

- User: Gimana authenticate di depan ya?
- Turn: Selipin tengah (`post(path, authenticate, handler)`) seperti `/me`.

- User: Gimana caranya pakai authenticate di sini, masih bingung.
- Turn: Skeleton 501 dengan authenticate; buktikan 401 tanpa cookie / 501 dengan cookie.

- User: Kenapa harus async?
- Turn: Isi pakai `await` (DB/compare/hash); `/me` sync karena tanpa await.

- User: Jadi tiap POST panggil authenticate dulu; gagal berhenti, sukses lanjut body?
- Turn: Ya tepat.

- User: Oke, handling di sini gimana?
- Turn: Urutan 6 langkah di atas.

- User: Kalau udah authenticate kenapa baca ulang yang lama?
- Turn: Token curian lolos authenticate; password lama buktiin pemilik (anti lock-out).

- User: Ohh, jadi baca body bukan req-as-any ya?
- Turn: Dua-duanya: password dari body, id dari titipan.

- User: Validasi ≥8 char di frontend aja ga sih?
- Turn: Frontend UX boleh; backend wajib (curl lewati frontend).

- User: Kalau salah error code apa?
- Turn: 400 (request cacat).

- User: Sisa update DB pakai fungsi apa?
- Turn: Snippet `db.user.update({where:{id_user}, data:{password_hash}})` 1 baris.

- User: Ga usah disimpen const?
- Turn: Tidak; cukup await.

- User: Kalau gagal?
- Turn: DB mati → 500 handler app.ts; rekor hilang → 401 + clearCookie (edge, boleh nyusul).

- User: Kenapa error ya?
- Turn: Cek file + `tsc`: `TS2322` (hash tanpa await) + `user_id` salah (payload `id_user`) + gantung tanpa respon/cookie-clear + `urlencoded` nganggur.

- User: Dah, gimana?
- Turn: Cek + `tsc` ijo + test flow (salah 401, pendek 400, sukses 200 + cleared, login lama 401, baru 200, restore 200).

- User: Done.
- Turn: Cek file; ingatkan clearCookie (spec login ulang); test penuh hijau.

- User: Import berantakan di mana?
- Turn: `auth.ts:1-8` (export tengah import, Router telat, `urlencoded` nganggur).

- User: Oke lanjut sesi baru; sisa frontend ya? Tolong log sekarang.
- Turn: Tulis log ini.

## Keputusan yang dibuat user:
- Pilih opsi A JWT httpOnly cookie (bukan express-session).
- Pakai `bcryptjs` (bukan bcrypt native).
- Secret demo tidak acak (disetujui dengan syarat di `.env` saja).
- Seed disimpan sebagai `prisma/seed.ts` (tidak dihapus), lokasi `prisma/` bukan `src/`.
- Nama admin hardcode ("root"/"admin"), email+password via env (`ROOT_EMAIL`, `ROOT_PASSWORD`).
- Print password/hash di seed dipertahankan sementara untuk demo (ditentang agent; dicatat PR).
- Struktur modul per fitur (`src/modules/<fitur>/`), bukan `src/routes` flat.
- Login satu pintu semua role (tidak admin-only); rename `adminAcc`→`acc`/`user`.
- `.env.example` dikosongkan (placeholder).
- Cookie `token`, SameSite lax, tanpa `secure` di lokal.
- `requireRole` generik rest-param (bukan 3 cabang kaku).
- Lanjut sesi baru untuk frontend.

## Keputusan yang dibuat agent:
- Pecah pengerjaan per section kecil; user menulis semua kode, agent hanya contoh generik/luar-proyek (≤5 baris) + review + verifikasi eksekusi.
- Rekomendasi backend-dulu sebelum frontend.
- Tetapkan kontrak: body `{email, password}`, 400 validasi, 401 generik, 403 forbidden, 500 misconfig/server.
- Wajibkan idempotent seed, guard falsy, `return` tiap respon error, `await` tiap async, default import untuk CJS (`jsonwebtoken`, `cookie-parser`), `includes` bukan `in`, `string[]` bukan `String[]`.
- Verifikasi tiap tahap via `tsc --noEmit` + server port-acak/tmp-file (hindari rebutan port 3000 + proses basi); file tmp selalu dihapus.
- Tolak print secret ke log (keamanan dasar) meski user menunda; catat sebagai PR.
- Tunda logging sesi sampai user minta eksplisit.

## PR / Next (sesi berikutnya — frontend):
- Bersihkan print password/hash di `prisma/seed.ts` sebelum commit/demo.
- Rapikan import `auth.ts:1-8` + hapus `urlencoded` nganggur; samakan status error (`forbidden`→`error` opsional).
- Halaman login `public/`: form email+password, `fetch` POST dengan cookie, redirect per role dari JSON.
- Guard dashboard admin + halaman ganti password (pakai `/me` + `/change-password`).
- Gap schema: flag "wajib ganti password pertama kali" belum ada (change-password masih sukarela).
