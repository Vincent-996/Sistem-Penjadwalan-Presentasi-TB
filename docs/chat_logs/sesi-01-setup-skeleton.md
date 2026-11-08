# Log Sesi 01 — Setup Skeleton

## Tujuan Sesi:
- Memandu setup skeleton proyek kelompok (Node.js + Express + Prisma + PostgreSQL, TypeScript) langkah per langkah tanpa agent menulis artefak proyek.

## Progress yang diselesaikan:
- `package.json` dikonfigurasi (ESM, scripts dev/build/start/typecheck, private true).
- Dependency terinstall (express@5, prisma@7.10.1 + @prisma/client@7.10.1, typescript, tsx, dotenv, @types).
- `.gitignore` diisi (node_modules, dist, .env, src/generated).
- `tsconfig.json` dibuat (module/moduleResolution NodeNext, strict).
- `src/app.ts` + `src/server.ts` dibuat, `/health` OK.
- PostgreSQL 17 diinstall lokal (tanpa Docker), service Running, DB `presentasi_tb` dibuat.
- `.env` + `.env.example` dibuat (DATABASE_URL + PORT).
- `prisma init` dijalankan (datasource postgresql, output ../src/generated/prisma, file `prisma7.config.ts`).
- Model pemancing `User` + migrasi pertama `init_user` dijalankan.
- `npx prisma generate` dijalankan, client terbentuk di `src/generated/prisma`.
- `src/config/db.ts` (singleton PrismaClient + adapter `@prisma/adapter-pg`) dibuat dan typecheck hijau.
- Route `/health/db` ditambahkan, hasil `connected`.
- `server.ts` membaca PORT dari `.env`.
- Error handler 404 + 500 ditambahkan di `app.ts`.
- `public/` dibuat (index.html + css/style.css + js/main.js), diserve via `express.static`.
- Keputusan frontend: static `public/`, lalu pure vanilla (Tailwind dibuang).
- Runbook README untuk anggota tim disusun (npm ci, CREATE DATABASE, copy .env, migrate dev, dev).

## Log Percakapan:

- User: tes
- Turn: Koneksi OK, tawarkan bantuan untuk proyek Sistem-Penjadwalan-Presentasi-TB.

- User: Minta dipandu langkah per langkah setup skeleton (Node+Express+Prisma+Postgres), boleh cek versi, jangan produce artefak.
- Turn: Cek environment (Node v24.11.1, npm 11.6.2, git, Docker ada, psql tidak ada, folder kosong). Tanya 2 hal via question tool: bahasa (JS/TS) dan ritme panduan.

- User: (jawab via tool) TypeScript + satu langkah per balasan.
- Turn: Cek versi paket terbaru (prisma latest = RC 8.0.0-rc.33, client stabil 7.10.1 → putuskan pin 7.10.1 keduanya; express 5.3.0, typescript 7.0.2, tsx). Beri roadmap 6 langkah + Langkah 1 (init, install, .gitignore, checkpoint).

- User: Minta jelaskan dulu package.json (scripts, keywords, author, license vs private/4 scripts).
- Turn: Bedah tiap field: main/keywords/author/license dibuang (metadata publikasi, main bukan entry run), private true (anti publish), scripts dev/build/start/typecheck + gotcha tsx tidak cek tipe, type module (ESM, konsekuensi .js extension, tanpa __dirname), engines node>=22.

- User: Tanya soal main + GitHub (bukannya teman juga jalanin via main?).
- Turn: Jelaskan main hanya dibaca saat package di-import sebagai library, bukan saat clone+run; yang dipakai teman adalah scripts + lockfile + .env.example + README.

- User: Oke sudah config package.json (x4 duplikat).
- Turn: Verifikasi package.json; temukan private string + typo Pesentasi; minta betulkan; beri Langkah 1b install dengan pin versi.

- User: lanjut
- Turn: Verifikasi install OK (semua versi sesuai). Beri Langkah 1c isi .gitignore + alasan src/generated.

- User: .env.example belum ada sekarang jadi tidak masuk exclusion; sudah beres.
- Turn: Cek .gitignore; minta tambah slash (src/generated/) dan tetap tulis !.env.example. Beri Langkah 2 (tsconfig + server minimal).

- User: Minta jelaskan 2a (tsconfig) dulu.
- Turn: Bedah tsconfig: rootDir/outDir/include, target/module NodeNext, strict/noEmitOnError, isolatedModules/verbatimModuleSyntax (penyelaras tsx), esModuleInterop/skipLibCheck, declaration/sourceMap.

- User: sudahh
- Turn: Verifikasi tsconfig benar. Beri Langkah 2b (app.ts + server.ts).

- User: Kirim ERD + swimlane, tanya konvensi folder (backend/frontend, pattern baru taruh mana).
- Turn: Jelaskan prinsip root (prisma/src/frontend terpisah), struktur modul per domain (auth, kelas, matakuliah, jadwal, notifikasi, admin) + isi tiap modul (routes/controller/service/schema), aturan pattern baru. Tanya pendekatan frontend via question tool (call pertama format salah, diulang; user pilih Static public/).

- User: Minta bikin folder src dulu dengan 2 file TS, kirim 1 per 1 + jelaskan.
- Turn: Beri file 1 (src/app.ts) + bedah per baris.

- User: File 1 beres, setengah ngerti, moving forward.
- Turn: Verifikasi app.ts benar. Beri file 2 (src/server.ts) + bedah + checkpoint typecheck/dev/health.

- User: Server jalan, / Cannot GET, /health JSON ok.
- Turn: Konfirmasi normal (404 = belum ada route /). Beri Langkah 3 (Postgres via Docker + .env + .env.example).

- User: Tidak mau Docker, mau postgres langsung, setup gimana?
- Turn: Cek service + Test-Path (belum terinstall), cek winget ada. Cari ID paket (PostgreSQL 17 vs 18, pilih 17). Beri install via winget + isi installer.

- User: Kena forbidden 403.
- Turn: Jelaskan 403 dari winget/jaringan. Beri Jalur A retry (source reset) dan Jalur B download manual postgresql.org.

- User: Tanya start/stop postgres, apa otomatis tiap boot?
- Turn: Cek service (belum ada → install belum beres). Jelaskan auto-start Automatic + perintah Start/Stop/Set-Service + services.msc.

- User: Sudah kelar install.
- Turn: Verifikasi: service Running Automatic OK, psql tidak di PATH (normal). Beri Langkah 3b: CREATE DATABASE via full path + verifikasi + buat .env/.env.example.

- User: Beres. Tanya apakah komputer lain harus bikin DB dulu?
- Turn: Verifikasi .env ada. Jawab ya (CREATE DATABASE sekali per laptop, tabel via migrasi). Beri Langkah 4a prisma init dengan --output.

- User: Tanya Prisma historical lock (rombak/drop tabel masalah?).
- Turn: Jelaskan histori _prisma_migrations + fase bebas (reset, hapus migrations) vs fase shared (jangan edit migrasi lama, drift).

- User: Group project tambal sulam bareng, worst case drop, apa seribet itu?
- Turn: Beri 3 aturan tim (DDL hanya via migrate dev, pull dulu, jangan edit migrasi lama) + tabel kejadian vs fix.

- User: Minta langkah konkret: sudah create lalu drop, harus ngapain biar DB + history ikut drop?
- Turn: Hapus model dari schema.prisma (+ relasi), migrate dev --name drop_x; verifikasi \dt + git status; pulih drift via migrate reset.

- User: Konfirmasi pemahaman (alter/drop tinggal ganti schema).
- Turn: Konfirmasi mental model (schema = mau, migrations = bukti, Postgres = hasil).

- User: Sepertinya pakai React, atau menurut agent mending jangan?
- Turn: Rekomendasi jangan React (CRUD form+tabel, 1 server vs 2 + CORS, belajar tim, deploy); backend API-first agar bisa ganti nanti.

- User: Tanpa React tetap bisa animasi bagus?
- Turn: Ya, animasi = CSS/browser; React tidak punya mesin animasi sendiri.

- User: Kalau Tailwind gimana?
- Turn: 2 jalur (CDN sekarang, CLI build nanti); rekomendasikan CDN dulu; catatan butuh internet.

- User: Oke, lanjut setup prisma.
- Turn: Cek folder (belum ada prisma/) + init --help. Beri Langkah 4a init dengan output custom.

- User: Kenapa muncul .agents, .claude, .windsurf?
- Turn: Jelaskan Prisma agent skills (--no-skills); sarankan hapus + skills-lock.json.

- User: Tempel output Get-ChildItem prisma (hanya schema.prisma).
- Turn: Baca schema.prisma (generator prisma-client, output benar) + listing root (ada prisma7.config.ts + skills-lock). Baca prisma7.config.ts (baca DATABASE_URL via dotenv, jangan diutak-atik). Beri Langkah 4b tambah model User + migrate dev.

- User: Cara set prisma agar pakai DB yang dibuat kemarin?
- Turn: Sudah ke-set via .env → prisma7.config.ts; verifikasi read-only via migrate status.

- User: Minta step by step dari awal untuk README teman.
- Turn: Beri runbook anggota baru (prasyarat, clone, npm ci, CREATE DATABASE, copy .env, migrate dev, typecheck, dev, /health) + tabel perintah + aturan tim.

- User: Step 5 perlu --name?
- Turn: Tidak; tanpa --name = apply saja, --name = bikin migrasi baru.

- User: npm run dev buat apa?
- Turn: Jalanin backend harian via tsx watch + beda dengan typecheck/build/start.

- User: run dev = jalanin server, run build = compiling?
- Turn: Konfirmasi ya.

- User: Beda dev vs start?
- Turn: Sama-sama nyalain server; dev = src via tsx + auto-restart, start = dist via node + butuh build.

- User: build harus tiap TS berubah?
- Turn: Tidak; hanya sebelum start/deploy.

- User: Apa lagi yang harus di-setup?
- Turn: Cek migrations ada + typecheck hijau; temukan src/generated/prisma hilang. List sisa: generate, kabel Express, rapihin, Tailwind, ERD full.

- User: generate sekali di awal atau gimana?
- Turn: Sekali per laptop + otomatis tiap migrate dev; manual jika pull tanpa migrasi / folder kehapus.

- User: Tadi cuma migrate tidak generate.
- Turn: Minta jalankan npx prisma generate + checkpoint Test-Path.

- User: prisma generate bikinin CRUD langsung?
- Turn: Bukan; hanya query builder TypeScript, endpoint tetap ditulis di Express.

- User: Pattern repository di mana?
- Turn: Tidak ada file khusus; Prisma Client sendiri adalah repository; lokasi opsional jika mau (modul/*.repository.ts) + rekomendasi skip dulu.

- User: Jadi bilang repository dipakai dalam bentuk prisma?
- Turn: Ya dengan kalimat defensible + cadangan contoh 1 file jika dosen kaku.

- User: generate cuma sekali setelah clone kan?
- Turn: Ya.

- User: Setelah generate ngapain?
- Turn: Cek folder generated OK. Beri Langkah 5a src/config/db.ts singleton + bedah.

- User: File beres tapi ada error.
- Turn: Baca db.ts + typecheck: error TS2554 (Prisma 7 wajib adapter). Beri fix: install @prisma/adapter-pg + pg + @types/pg, ganti isi db.ts (adapter dari DATABASE_URL).

- User: Beres tapi kurang ngerti isinya ngapain.
- Turn: Bedah 4 kerjaan: dotenv, adapter, PrismaClient, singleton globalThis.

- User: oke
- Turn: Beri Langkah 5b route /health/db + checkpoint.

- User: app.ts tempat semua routing termasuk POST?
- Turn: Sekarang ya, nanti tidak; pola modules/*.routes.ts + app.use, aturan app.ts kurus.

- User: Sudah jalan, next setup apa?
- Turn: Beri Langkah 6a server.ts baca PORT dari .env.

- User: oke lanjut
- Turn: Beri Langkah 6b error handler 404 + 500 di ujung app.ts + alasan urutan.

- User: Masih bingung keduanya tapi sudah tulis.
- Turn: Jelaskan 404 (alamat salah, sebelum kerja) vs 500 (kode meledak, pas kerja) + uji manual keduanya.

- User: Tanpa blok kedua, kan ada catch di db, kenapa perlu?
- Turn: catch lokal = 1 route; blok 500 = jaring global semua route masa depan + format seragam + log terpusat; throw db.ts adalah error startup.

- User: Terus next ngapain?
- Turn: Beri Langkah 6c public/index.html + Tailwind CDN + express.static + checkpoint /.

- User: Class Tailwind panjang amat?
- Turn: Jelaskan utility-first + tabel awalan + baca per kata + jebakan string dinamis.

- User: Jangan gabung CSS/JS dengan HTML?
- Turn: Setuju; struktur public/css + public/js + kapan wajib pecah.

- User: Pecah dari awal aja.
- Turn: Beri 3 file (index.html, style.css, main.js).

- User: public folder di root?
- Turn: Ya, sejajar src/prisma, bukan di dalam src.

- User: Sudah bikin tapi tidak konek.
- Turn: Baca app.ts + list public: temukan baris express.static hilang; minta tambah 1 baris setelah express.json + restart.

- User: Muncul tapi <main> tidak muncul.
- Turn: Baca 3 file: temukan style.css kosong; minta isi 2 aturan #card.

- User: Sudah, jujur tidak ngerti pakai tailwind gimana.
- Turn: Jelaskan utility-first, cara kerja CDN, tabel awalan, jebakan kelas dinamis, cara belajar (ubah 1 kelas + refresh).

- User: Mending vanilla tidak?
- Turn: Setuju vanilla untuk proyek ini (offline, belajar tim, CRUD sederhana) + beri padanan CSS vanilla 1:1.

- User: Abaikan agents.md, mau pure vanilla, bagian mana dihilangkan, index.html kosong total ready to code, dependency tailwind dihapus.
- Turn: 3 tempat: hapus script CDN (satu-satunya dependensi, tidak ada paket npm), hapus semua class Tailwind (sisakan id), kosongkan style.css + main.js (file tetap ada); beri skeleton HTML minimal; verifikasi via halaman polos.

- User: Uji agents.md bagian logging akhir sesi, anggap end of session.
- Turn: Log sesi ini (file ini).

## Keputusan yang dibuat user:
- TypeScript (bukan JavaScript) + panduan satu langkah per balasan.
- private true sebagai boolean + versi 0.1.0 + deskripsi diperbaiki.
- Install langsung PostgreSQL 17 lokal (tolak Docker).
- Password superuser postgres, port 5432, DB presentasi_tb.
- .env + .env.example dibuat; tiap laptop CREATE DATABASE sendiri.
- Frontend static public/ (tolak React untuk sekarang), lalu pure vanilla (buang Tailwind CDN).
- Pisah CSS/JS dari HTML sejak awal; public/ di root.
- Hapus folder skills AI (.agents/.claude/.windsurf) + skills-lock.
- Skeleton dibuktikan bertahap (health → health/db → halaman /) sebelum ERD full.

## Keputusan yang dibuat agent:
- Pin prisma@7.10.1 + @prisma/client@7.10.1 (hindari CLI RC 8 vs client 7 mismatch); express 5; tsx; dotenv.
- ESM (type module) + tsconfig NodeNext + impor .js; rootDir src / outDir dist.
- Struktur doc: modul per domain (bukan controllers global); Prisma Client sebagai lapisan repository (tanpa file repository tambahan); service langsung panggil db.
- API-first (route return JSON) agar frontend bisa diganti tanpa rombak backend.
- Aturan migrasi tim: DDL hanya via migrate dev, commit schema + migrations, pull dulu, jangan edit migrasi lama.
- Perbaikan Prisma 7: runtime wajib adapter (@prisma/adapter-pg + pg) karena URL config hanya untuk CLI.
- Rekomendasi vanilla atas Tailwind untuk proyek ini (offline, kurva belajar, CRUD sederhana).
