# Log Sesi 02 — Schema Prisma

## Tujuan Sesi:
- Finalisasi `schema.prisma` full dari Bab 6 spec + validasi tiap model via `prisma validate`.

## Progress yang diselesaikan:
- `User` + `Role` + relasi balik `Mahasiswa?/Dosen?/Admin?` beres.
- `Mahasiswa/Dosen/Admin` (PK = FK `id_user`) beres.
- `Matakuliah`, `PeriodeAkademik`, `Ruangan`, `Jadwal`, `JadwalPresentasi` (`DateTime` + `@db.Date/@db.Time`) valid.
- `Notifikasi -> Mahasiswa` 1:N beres (`Notifikasi[]`, hapus `@unique`).
- `Kelas` N:1 ke `Dosen/Matakuliah/PeriodeAkademik` beres (sisi N pegang 1, sisi 1 pegang `[]`).
- `AnggotaKelas` / `AnggotaKelompok` M:N via `@@id` komposit beres.
- `Kelompok.id_jadwalP` dibuat opsional (`Int?` + relasi `?`).
- `JadwalPresentasi -> Ruangan` FK ditambah.
- `Kelas.statusSlotKelompok Slot @default(TUTUP)` + `deadlineKelompok DateTime?` ditambah.
- `enum Hari`, `enum Slot`, `enum Semester`, `enum notifType` ditambah.
- `docs/chat_logs/perubahan_rencana.md` dirapikan isi cuma keputusan beda spec.
- `validate` + `typecheck` hijau di akhir sesi.

## Log Percakapan:

- User: skrg better ngerjain apa dulu
- Turn: Cek progress + spec, sarankan finalisasi `schema.prisma` full dulu sebelum auth.

- User: di prisma gw rename kolom juga aman kan? tinggal run npx prisma migrate dev nanti?
- Turn: Aman fase sekarang (migrasi dummy). Jelaskan Prisma baca rename sebagai drop+add, perlu `@map`/edit manual kalau data penting. Ingatkan `generate` + `typecheck`.

- User: jadi di prisma, PK ditandain pake @id kalo FK gmn? sama cara bikin enum, not null, dan varchar dengan batas itu gimana? soalnya klo string itu seragam dong?
- Turn: Bagi 4 topik, mulai no 1 FK dulu dengan contoh luar proyek `Penulis/Buku`.

- User: penulis ke buku 1:N, id penulis gak ilang. jadi intinya bikin semua atribut tabel yg diperlukan, buat atribut yg merupakan FK, butuh entry lagi buat relasi virtual dan @relation?
- Turn: Konfirmasi 1:N benar + pola 2 baris (scalar + virtual + `@relation`). Lanjut ke enum.

- User: user_role fieldnya tetep string?
- Turn: Bukan `String`, tapi bertipe enum langsung (`enum UserRole {ADMIN DOSEN MAHASISWA}` + `role UserRole`).

- User: nanti cara aksesnya gimana di backend?
- Turn: Contoh luar proyek `status TERBIT/DRAFT` untuk `create/where/===`, tinggal petakan ke `user/role/ADMIN`.

- User: jadi tetep pake string buat compare atau masukin, tapi strictly buat values yg ada di dalam enumnya
- Turn: Konfirmasi ya. Lanjut no 3 `not null`.

- User: ? ini dimasukin dimana?
- Turn: Di belakang tipe (`subtitle String?`), sebelum atribut lain.

- User: String nya boleh null, kalo null bakal diganti halo?
- Turn: Koreksi: `@default` cuma saat field tidak dikirim, eksplisit `null` tetap `null`.

- User: lanjut
- Turn: No 4 `varchar(n)`: `String` polos = `TEXT`, tambah `@db.VarChar(n)` untuk batas.

- User: oke, kalo misalnya butuh unique, terus varchar sekian, itu ditempel @ masing-masingnya tanpa urutan yang fix kan?
- Turn: Ya, urutan bebas. Minta coba 1 field lalu tempel untuk dicek.

- User: eh contoh pake enum buat deklarasi DDL gimnaa
- Turn: Contoh luar proyek `enum StatusBuku` + `model Buku` 2 langkah.

- User: oh jadi gabisa didalam deklarasi tabel secara langsung? harus enumnya dulu atau gmn?
- Turn: Ya, blok `enum` terpisah level atas, urutan atas/bawah bebas.

- User: default itu gak wajib kan?
- Turn: Tidak wajib, cuma auto-isi saat field tidak dikirim.

- User: boleh cek gak model mahasiswanya, kenapa salah?
- Turn: Baca + `validate` P1012 `missing opposite field` di `:34`. Sebab sisi `User` belum punya pasangan. Saran tambah balikannya.

- User: wait kenapa di model user juga harus nunjuk? bukannya di user user_id itu PK, dan di mahasiswa, user_id itu FK?
- Turn: Bedakan DB (FK 1 kolom) vs Prisma (virtual 2 arah untuk `include`). Analogi `Penulis/Buku`.

- User: udah gw tambahin mahasiswa Mahasiswa, tp dia error kalau gak ada ?, kenapa?
- Turn: Karena tidak semua `User` adalah `Mahasiswa` (0..1), wajib `?`.

- User: ini mau ngecek dulu, buat tabel jadwal presentasi udh bener belum? semuanya DateTime tapi pake @db.Time dan @db.Date
- Turn: `validate` hijau. Benar: `DateTime` = tipe Prisma, `@db.Date/Time` = tipe Postgres. Konsekuensi jam dibaca `Date` dummy, gabung manual dengan tanggal untuk UC02.

- User: btw ini di tabel notifikasi, harusnya FK ke mahasiswa juga ga sih? relasi mahasiswa : notifikasi 1:N, nanti kalo ada notif broadcast ke 5 mahasiswa, bikin 5 entry notif ke db notif, bener ga?
- Turn: Ya perlu FK + 5 baris untuk `status_dibaca` independen. Tawarkan spesifik (`Mahasiswa`) vs umum (`User`).

- User: udah bener belom di model gw? kunci yang notif -> mahasiswa, tolong catat juga ya decisionnya
- Turn: Baca + `validate` hijau tapi logika 1:1 (singular + `@unique`). Catat di `perubahan_rencana.md`. Minta betulkan 2 titik.

- User: ohhh, jadi kalo mau N pake [] bukan ?, terus jangan unique?
- Turn: Konfirmasi `?`=0..1, `[]`=0..N, FK+`@unique`=paksa 1:1.

- User: udah bener belum ya buat Kelas? dia N ke dosen, matkul, dan juga periode, jadi harusnya [] kan
- Turn: Baca + `validate` hijau. Koreksi kebalik: `Kelas` sisi N pegang 1, `[]` di sisi 1. Model sudah benar arahnya + typo `periodeAkdem`.

- User: buat PK komposit cara nulisnya gimana ya? soalnya error di model AnggotaKelas gw
- Turn: File belum ada `AnggotaKelas`. Jelaskan `@@id([a,b])` level model, bukan 2x `@id`. Minta tempel definisi.

- User: model AnggotaKelas { id_mahasiswa Int @id id_kelas Int @id }
- Turn: Sebab 1 model cuma boleh 1x `@id`. Hapus 2 itu, ganti 1 baris `@@id`.

- User: ini kenapa ya
- Turn: Baca + `validate` 3 error: `fields` menunjuk kolom yang belum dideklarasikan. Tambah 2 scalar `Int` dulu, prediksi error lanjutan sisi balik.

- User: udah bener belum ya kaya gini
- Turn: Baca + `validate` hijau tapi logika over-constrain (`@unique` tiap kolom + sisi balik singular). Minta hapus `@unique`, jadikan array.

- User: ginikah?
- Turn: `validate` hijau, logika M:N pas. Lanjut tabel berikutnya.

- User: tapi karena @@id, ini menjamin entry yg sama persis gak bisa muncul 2x lebih kan?
- Turn: Ya, PK unik + not null per pasangan.

- User: gw udah bikin semuanya. ada perubahan: enum untuk hari (senin-minggu), klo lu nemu yg beda dengan spec bisa catet jg di perubahan keputusan, atau diskusiin dulu
- Turn: Baca full + `validate`/`typecheck` hijau. Catat temuan, diskusikan `Kelompok.id_jadwalP` wajib + kardinalitas 1:N.

- User: ga usah tulis update perbaikan, cumana keputusan yang berbeda dengan spec saja
- Turn: Rapikan `perubahan_rencana.md` buang Status/Update + diskusi, sisakan keputusan.

- User: baca lagi @docs/proyek/spec.md karena gak enum Semester sendiri sudah ada sejak awal. recheck semua perbedaan
- Turn: Recheck 14 tabel Bab 6, hapus `Semester` dari deviasi. Sisa 3.

- User: notiftype itu bener sesuai pake enum dari awal, mungkin miss di rangkuman markdown spec. sisanya catat sebagai perubahan rencana. berarti untuk skema tabel sisanya sudah sesuai spec?
- Turn: Hapus `notifType` dari catatan, sisa 2 deviasi. Level nama kolom 14 tabel cocok.

- User: selain notifikasi yang tidak memiliki FK ke mahasiswa tadi, ada flaw lain gak dalam skema tabel seperti ini
- Turn: Baca ulang, list 3 flaw prioritas (jadwal wajib, missing ruangan, missing status slot). Ajak bedah no 1.

- User: berarti untuk jadwalP sendiri, krn ditentukannya nanti, paling gampangnya itu dikasih ?, nanti di backend kalo masih null, artinya belum ada jadwal & nanti handling. Terus buat JadwalPresentasi, tinggal tambahin FK ke ruangan ya, dan untuk kelompok tinggal bikin entry status enum BUKA TUTUP dan deadline berupa DateTime?
- Turn: Setuju 1+2. No 3 tawarkan A per-`Kelompok` vs B per-`Kelas`, tanya kebutuhan dosen.

- User: buat nomer 1, gw udah ganti sebelah sisi, satu sisinya lagi bingung gmn caranya, karena dia N, pake [], gabisa gabung [] dengan ?. Lalu untuk nomer 3, bisa jelasin maksud lu?
- Turn: Baca `:156,159`. Scalar sudah `Int?`, relasi kurang `?`. `[]` tidak perlu `?`. Jelaskan A vs B status.

- User: oh mending di Kelas entrynya ya, statusKelompok dengan enum BUKA TUTUP, defaultnya buka
- Turn: Setuju lokasi `Kelas`, koreksi default ke `TUTUP` (tabrak UC01-MHS) + nama `slot` + deadline `DateTime?`.

- User: tetapi kelompok hanya bisa muncul (di tambah) saat dosen membuka, jadi barengan munculnya
- Turn: Konfirmasi lifecycle `Kelas TUTUP` -> buka -> `Kelompok` lahir terbuka. Tanya siapa tentukan N+M.

- User: dosen menentukan jumlah anggota per kelompok dan jumlah kelompoknya
- Turn: Konfirmasi N=jumlah baris, M=`kuota_kelompok`, validasi `N×M ≤ kuota`. Minta implementasi lalu dicatat.

- User: udah bener belum ya ini
- Turn: Baca + `validate` hijau. Catat deviasi baru. Flag kurang default + deadline.

- User: cara bikin default untuk tipe enum gimana?
- Turn: `@default(VALUE)` tanpa kutip.

- User: oke, aman?
- Turn: Baca `:137-138` + `validate` hijau. Konfirmasi aman.

- User: ini akhir sesi kali ini, bisa catat prompt logsnya
- Turn: Buat log ini.

## Keputusan yang dibuat user:
- Fokus finalisasi `schema.prisma` dulu.
- Kunci `Notifikasi -> Mahasiswa` spesifik, broadcast = N baris.
- Tambah `enum Hari`; klaim `Semester` + `notifType` sudah dari awal (hapus dari deviasi).
- Catatan hanya berisi keputusan beda spec, tanpa update perbaikan.
- Lokasi status slot di `Kelas` (bukan `Kelompok`), `deadline DateTime?` opsional.
- `Kelompok.id_jadwalP` opsional, `JadwalPresentasi -> Ruangan` FK.
- Dosen tentukan N jumlah kelompok + M isi per kelompok.
- Default `TUTUP` + `deadlineKelompok` diimplementasikan.

## Keputusan yang dibuat agent:
- Validasi tiap langkah via `prisma validate` + `typecheck`, bedakan valid vs logika benar.
- Tegakkan pola relasi: 2 arah wajib, `?` vs `[]`, `@@id` komposit, scalar harus dideklarasikan, `@unique` jangan untuk 1:N.
- Rapikan `perubahan_rencana.md` hanya deviasi spec: Notifikasi FK, Hari, jadwal opsional, ruangan FK, status slot.
- Koreksi default `BUKA` -> `TUTUP` dan penamaan slot.
