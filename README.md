# Database
- DB namanya presentasi_tb
- Alter/Drop/DDL baru langsung di prisma/schema.prisma
- Run `npx prisma migrate dev --name [isi nama ky commit]`
- Cek prisma pake npx prisma migrate status

# Jalanin Server
- Pastiin Node Version >= 22 (node -v di terminal)
- Postgres harus versi 17
- Run `npm ci` untuk start pertama kali --> bakalan install semua dependency
- Bikin db pake `psql -U postgres -c "CREATE DATABASE presentasi_tb;"`
- Copy .env.example jadi .env
- Jalanin `npx prisma migrate dev` buat sinkronisasi DDL. tanpa `--name` krn buat sinkronisasi (update lokal) bukan push changes

# Commands
- `npm run dev` buat run server (sama kaya start tp auto update)
- `npm run typecheck` buat cek tipe
- `npm run build` + `npm start` buat compile + jalanin hasil build (buat demo)
- `npx prisma migrate dev --name <jelas>` buat setiap kali ubah DDL (alter/drop/create table)
- `npx prisma studio` buat cek DB dari browser
- `npx prisma generate` jalanin sekali setelah clone

# Aturan
- DDL cuman lewat `migrate dev` jangan ubah langsung dari postgrenya
- commit selalu di `schema.prisma` + folder `migrations/`
- jgn edit/hapus migrasi lama