# Log Sesi 04 — Revisi Rencana (Penyelarasan SRS vs Codebase)

## Tujuan Sesi:
- Melanjutkan dari handoff sesi revisi sebelumnya (poin 1–3 sudah final, poin 4 tinggal redaksi, poin 5 sebagian, poin 6–7 belum disentuh).
- Menutup semua poin diskusi satu per satu sampai tidak ada keputusan desain yang menggantung, **sebelum** menyentuh kode.

## Progress yang diselesaikan:
- **Poin 4 (verdict logging) ditutup sebagai final.** Bukti dari `SRS.md` (993 baris): kata "audit" 0 kemunculan, "log"/"logging" sebagai istilah pencatatan 0 kemunculan (hanya "login"/"logout", 20 kemunculan). NFR-07/08/23 yang semula diduga soal logging ternyata tentang larangan perubahan otomatis akibat konflik, konfirmasi sebelum mengubah/menghapus Jadwal, dan konsistensi data saat proses simpan gagal.
- **Poin 5a (tipe `req.user`) sepakat.** Bentuk tipe `user?: { id_user: number; role: Role }` plus helper `currentUser(req)` yang mengembalikan user atau melempar error `status: 401`. `authenticate` memvalidasi bentuk payload setelah `jwt.verify` (`id_user` number, `role` termasuk `Role`), balas 401 bila tidak sesuai. Deklarasi di `src/types/express.d.ts`. Empat tempat `(req as any).user` diganti: `middleware.ts` baris 22 dan 32, `auth.ts` baris 52 dan 92.
- **Poin 5b (transaksi) sepakat, dengan koreksi temuan.** Rencana lama mengira kode perlu di-retrofit `$transaction`; ternyata belum ada satu pun yang membutuhkannya — nested create di `user.ts` POST dan `deleteMany` di DELETE sudah atomik dengan sendirinya. Yang dikerjakan: (1) P2002 dipetakan per kolom lewat `error.meta.target` dengan cabang fallback, tiga pre-check dipertahankan; (2) hapus batch diubah menjadi partial dengan laporan per id (200 bila ada yang berhasil, 409 bila nol); (3) hapus akun sendiri ditolak. Pola untuk modul depan: wrapper `withTx`, `Serializable` hanya pada transaksi pola baca-lalu-tulis, retry 3 percobaan dengan jeda kecil, helper di samping `db`.
- **Poin 6 (pembuatan akun oleh Admin) sepakat.** Password tetap diisi Admin. Mekanisme "password kosong" di SRS baris 368 ditolak atas alasan keamanan dan **harus direvisi tim**. `perlu_ganti_password` ditegakkan di server, bukan hanya di frontend. NPM/NIP dipertahankan apa adanya.
- **Poin 7 (urutan backend dan pembersihan) sepakat.** Urutan 9 langkah: fondasi → migrasi DB → `Kelas` → dashboard per role → jadwal mengajar → slot/kelompok/FCFS → jadwal presentasi + konflik → notifikasi + riwayat → impor Excel + ambil alih kelas. `api.md` sengaja ditunda. Dashboard dipecah menjadi `/api/dashboard/admin|dosen|mahasiswa`, masing-masing mengembalikan `periode`. `GET /api/periode` terpisah menyusul saat modul `Kelas` membutuhkannya.
- **Poin 2 dilengkapi.** Sabtu/Minggu ditangani lewat dua jalur berbeda sesuai bentuk data: `JadwalPresentasi` diblokir di business logic karena harinya diturunkan dari `tanggal` (tidak ada kolom `hari`), sedangkan `Jadwal` (jadwal mengajar) dipangkas di level enum dengan menghapus nilai `SABTU` dan `MINGGU`.
- **Fase diskusi dinyatakan selesai.** Semua poin 1–7 sepakat. Sisa hanya satu detail kecil (lihat bagian PR/Next).
- **Temuan teknis samping:**
  - `docs/proyek/spec.md` **tidak memuat satu pun ID NFR**; semua ID NFR hanya bisa diverifikasi dari `SRS.md`.
  - `prisma/seed.ts` tidak terpasang di `package.json` (tidak ada key `prisma.seed`); kemungkinan dijalankan manual via `tsx`.
  - `api.md` hanya mencakup 8 dari 15 endpoint fungsional (ditambah 2 health check), dan respons login di dalamnya sudah tidak sesuai kode karena tidak menyebut `perlu_ganti_password`.
  - Tiga halaman dashboard sudah memiliki elemen periode dan tiga file JS-nya membaca `data.periode`, tetapi endpoint yang menyediakannya hanya ada untuk ADMIN.
  - `enum Hari` hanya dipakai `Jadwal.hari`, dan tabel `Jadwal` masih kosong.
  - SRS tidak menyebut "periode", "NPM", maupun "NIP" sama sekali.

## Log Percakapan:

- User: oke mau lanjut dari handoff terakhir
- Turn: Baca handoff, index diskusi, catatan transaksi, aturan kerja repo, dan `src/config/db.ts`; rangkum posisi poin 1–7; tawarkan pilihan lanjut lewat pertanyaan pilihan.

- User: (memilih) Poin 4 — redaksi logging
- Turn: Cek `spec.md` dan seluruh `docs/` — tidak ada ID NFR sama sekali; minta user menyediakan teks NFR-07, NFR-08, NFR-23 dari SRS.

- User: SRS sudah gw upload juga ya
- Turn: Baca `SRS.md`; temuan "audit" 0 kemunculan dan "log"/"logging" 0 kemunculan; tunjukkan NFR-07/08/23 bukan soal logging; susun redaksi tiga lapis (apa yang SRS minta → apa yang ada → apa yang sengaja tidak dibuat), versi pendek dua kalimat, dan antisipasi bantahan penguji.

- User: engga, skrg sbnrnya fokus planning dan implementation aja
- Turn: Baca `app.ts`, `auth.ts`, `middleware.ts`, `user.ts`, `dashboard.ts`, `schema.prisma`, `tsconfig.json`, `seed.ts`; susun peta modul (yang ada vs belum), urutan pembangunan 9 langkah dengan alasan dependency, dan analisis tipe `req.user`; minta pilihan opsional vs wajib.

- User: emm fokusnya bisa ke index.md, handoff dulu gak?
- Turn: Rapikan catatan status dan handoff lebih dulu agar sesi berikutnya tidak mulai dari peta yang salah: poin 4 dinaikkan jadi final dengan buktinya, poin 7 jadi sebagian, rujukan SRS diperbaiki menjadi `SRS.md` 993 baris, dan arah kerja baru dicatat. Sekalian laporkan `seed.ts` belum terpasang di `package.json` dan `spec.md` tidak memuat NFR.

- User: initnya, bahas semua sampe beres dulu 1 1, baru mulai benerin 1 1
- Turn: Konfirmasi alur kerja; mulai poin 5a — fakta lapangan (payload hanya `id_user` dan `role`, empat tempat `req as any`, `tsconfig include src/**/*`), tiga opsi bentuk tipe, rekomendasi opsi opsional + helper, plus pertanyaan validasi payload.

- User: boleh gitu aja, catet dulu dan lanjut bahas nextnya
- Turn: Catat 5a; bahas 5b — koreksi bahwa nested create dan `deleteMany` sudah atomik sehingga belum ada yang butuh `$transaction`, tiga perbaikan `user.ts`, dan pola untuk modul depan.

- User: harusnya keputusan berdiri di md masing-masing deh, ngikut pola catatan poin sebelumnya
- Turn: Akui salah; baca pola catatan poin sebelumnya (Status/Sumber/Keputusan/Alasan/Konsekuensi); gabungkan isi transaksi dan tipe `req.user` ke satu catatan poin 5; hapus catatan log keputusan terpisah dan catatan transaksi lama setelah isinya dipindahkan; perbarui seluruh rujukan.

- User: transaksi kenapa dihapus btw? emg bakal dibahas dimana nanti
- Turn: Jelaskan tidak ada isi yang hilang — catatan transaksi di-rename dan diperluas menjadi catatan poin 5; beri peta isi lama ke section baru beserta nomor baris; akui contoh kode callback `$transaction` sempat tidak terbawa; jelaskan pembagian: catatan poin 5 menyimpan cara, catatan modul menyimpan di mana dan kenapa dipakai.

- User: yaudah balik lagi, tadi nextnya mau bahas apa
- Turn: Ringkas tiga keputusan 5b yang menggantung dan urutan setelahnya (poin 6, poin 7, item nyangkut, lalu implementasi).

- User: bagusnya gimana buat masing masing di 5b?
- Turn: Rekomendasi per item — P2002 per kolom dengan fallback dan pre-check dipertahankan (hemat bcrypt, alur jelas saat sidang); hapus batch partial dengan konsekuensi bentuk respons dan dua file frontend ikut berubah; tolak hapus akun sendiri karena lockout permanen, dengan efek samping jaminan minimal satu admin; sebut celah dua admin saling menghapus bersamaan sebagai dibiarkan.

- User: oke boleh catat itu, gw setuju
- Turn: Tulis ketiga keputusan 5b ke struktur Keputusan/Alasan/Konsekuensi, kembalikan contoh kode `$transaction`; cek SRS untuk poin 6 dan temukan baris 368 ("password kosong"), REQ-14 (form hanya email dan nama), serta NPM/NIP 0 kemunculan; sajikan poin 6 lengkap dengan temuan bahwa penegakan `perlu_ganti_password` hanya ada di frontend (`guard.js` baris 10, `index.html` baris 11) dan tidak pernah diperiksa server.

- User: menurut gw 1. SRS bagian password kosong harus direvisi sama kelompok, itu tidak valid karena security-nya jelek. 2. perlu ganti password check di backend, setuju. 3. NPM NIP tetap ada, yang sekarang sudah oke.
- Turn: Catat poin 6 sebagai sepakat; tambahkan langkah tugas user mengajukan revisi SRS; sajikan poin 7 (urutan, `api.md` drift 8 dari 18 route, dashboard 403 ternyata bukan bug melainkan endpoint yang belum dibuat, item `P2034` sudah terjawab).

- User: api.md kayaknya bakal gw tulis ulang belakangan, gak dipakai juga sementara karena outdated, makanya gw mau mempercepat revisi ini dan langsung lanjut ngerjain sisanya. Buat dashboard setuju sih. Skrg juga fungsi pengambilan periode cuman bisa diakses admin, sedangkan dosen dan mahasiswa juga butuh. Boleh catat semua.
- Turn: Cek pemakaian periode — tidak ada router, satu-satunya pembacaan di `dashboard.ts` baris 15 yang dijaga ADMIN; temuan bahwa ketiga halaman dashboard sudah punya elemen periode dan tiga file JS-nya membacanya; catat Keputusan 7a–7d (urutan, `api.md` ditunda, dashboard per role, akses periode), alasan, konsekuensi, dan catatan bahwa `PeriodeAkademik` bukan entitas dari SRS.

- User: oh iya, sekalian buat enum di update berarti. apakah sesi diskusinya udah sampe sini aja?
- Turn: Cek SRS — kata "hari" hanya muncul di REQ-33 (baris 620) yang mengatur tampilan timeline, bukan hari yang boleh dijadwalkan; cek bahwa `enum Hari` hanya dipakai `Jadwal.hari` dan tabelnya kosong; tulis dua jalur penanganan Sabtu/Minggu beserta penyimpangan yang disadari; catat perubahan DB menjadi lima; jawab bahwa fase diskusi selesai.

- User: cukup sampe sini, rangkum chatnya dan catat sebagai log (lu boleh nulis di markdown sesi-04-revision.md), di docs/chat_logs
- Turn: Tulis log ini.

## Keputusan yang dibuat user:
- Arah kerja dialihkan: fokus ke planning dan implementasi, bukan lagi menyusun redaksi jawaban untuk penguji.
- Catatan status diskusi dan handoff dirapikan lebih dulu sebelum masuk pekerjaan lain.
- Alur kerja ditetapkan: bahas semua poin sampai selesai satu per satu, baru implementasi satu per satu.
- Poin 5a: setuju tipe opsional + helper + validasi bentuk payload.
- Keputusan harus tinggal di catatan poinnya masing-masing mengikuti pola `01`–`04`; file log keputusan terpisah ditolak.
- Poin 5b: setuju ketiga perbaikan `user.ts` (P2002 per kolom, hapus batch partial, tolak hapus akun sendiri).
- Poin 6: SRS bagian password kosong harus direvisi kelompok karena tidak layak secara keamanan; password tetap diisi Admin; pengecekan `perlu_ganti_password` di backend disetujui; NPM/NIP dipertahankan apa adanya.
- Poin 7: `api.md` ditunda dan akan ditulis ulang belakangan karena sudah outdated dan tidak dipakai sementara; dashboard dipisah per role disetujui; periode harus dapat diakses Dosen dan Mahasiswa.
- Poin 2: nilai `SABTU` dan `MINGGU` dihapus dari `enum Hari`.
- Sesi diskusi ditutup di titik ini.

## Keputusan yang dibuat agent:
- Struktur catatan: satu file per poin, format `Status:` + `Sumber:` di atas, lalu `## Keputusan`, `## Alasan`, `## Konsekuensi`.
- Poin 4: tidak perlu menambah audit log; redaksi bertumpu pada bukti nol kemunculan istilah di SRS.
- Poin 5a: menolak tipe wajib karena membuat route tanpa `authenticate` lolos typecheck; memilih opsional + helper.
- Poin 5b: mengoreksi rencana lama bahwa belum ada kode yang membutuhkan `$transaction`; memilih hapus batch partial; memilih menolak hapus akun sendiri; menetapkan pola `withTx` + `Serializable` selektif + retry 3×.
- Poin 6: menolak mekanisme password kosong karena membuka jalur pengambilalihan akun; mewajibkan penegakan `perlu_ganti_password` di server.
- Poin 7: memisahkan endpoint dashboard per role; menunda `GET /api/periode` sampai modul `Kelas` membutuhkannya.
- Poin 2: memisahkan penanganan Sabtu/Minggu menurut bentuk data — validasi logic untuk `JadwalPresentasi`, pemangkasan enum untuk `Jadwal`.
- Menggabungkan catatan transaksi dan tipe `req.user` ke satu catatan poin 5, dan menghapus catatan log keputusan terpisah setelah isinya dipindahkan.

## PR / Next (sesi berikutnya — implementasi):
- **Tugas user di tim:** ajukan revisi SRS baris 368 ("password kosong (`""`)") dan REQ-14 (form disebut hanya berisi email dan nama) kepada kelompok.
- Tulis poin 1–7 ke `docs/chat_logs/perubahan_rencana.md` di repo; agent hanya memberi draft, user yang menulis.
- Mulai implementasi dari fondasi: tipe `req.user` di empat tempat (`middleware.ts` baris 22 dan 32, `auth.ts` baris 52 dan 92), helper `currentUser`, validasi payload.
- Lanjut migrasi DB dalam satu kali reset: `PeriodeAkademik.tgl_mulai_uts` + `tgl_selesai_uas`, model `HariLibur`, default `Kelas.statusSlotKelompok` → `BUKA`, `enum Hari` tanpa SABTU/MINGGU, `seed.ts` diperbarui.
- Setelah itu modul `Kelas`.
- Detail kecil yang belum diputuskan: `user.ts` POST belum memvalidasi panjang password, sedangkan `change-password` mewajibkan minimal 8 karakter. Putuskan saat menyentuh `user.ts`.
- Jangan pakai `api.md` sebagai rujukan sampai ditulis ulang; acuannya route yang benar-benar terpasang.
