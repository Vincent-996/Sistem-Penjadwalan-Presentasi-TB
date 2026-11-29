# Catatan Perubahan Rencana Implementasi

## 2026-11-09 — Relasi Notifikasi
- Keputusan: `Notifikasi -> Mahasiswa` (spesifik, bukan ke `User` umum).
- Alasan: spec hanya mahasiswa yang terima notif (UC03-MHS). Perlu `status_dibaca` independen per mahasiswa.
- Konsekuensi: broadcast ke 5 mahasiswa = 5 baris `Notifikasi`.

## 2026-11-09 — Review Schema vs Spec (Bab 6)
- Keputusan: tambah `enum Hari {SENIN..MINGGU}` untuk `Jadwal.hari` — spec hanya tulis kolom `hari` tanpa tipe.
- Keputusan: `Kelompok.id_jadwalP` opsional (`Int?`) — kelompok dibuat dulu, jadwal belakangan (UC02-DSN). Spec tulis `jadwal_presentasi` tanpa nullability.
- Keputusan: tambah FK `JadwalPresentasi -> Ruangan` — syarat blokir ruangan UC02. Spec tidak tulis.
- Keputusan: tambah status slot di `Kelas` (`enum Slot {BUKA, TUTUP}`) + deadline opsional — syarat UC03/UC04-DSN. Spec tidak tulis.

## 2026-11-29 — Riwayat Presentasi

- Keputusan: riwayat dihitung dari `tanggal + jam_selesai` dalam frame WIB, bukan tabel atau kolom status. Satu endpoint per peran mengembalikan `mendatang` (maks 5) dan `riwayat` (maks 10). Tanpa perubahan skema.
- Konsekuensi: presentasi yang sudah lewat lalu dipindah ke tanggal depan hilang dari riwayat.

## 2026-11-29 — Kendala Jadwal

- Keputusan: `PeriodeAkademik` ditambah `tgl_mulai_uts` dan `tgl_selesai_uas` (`DATE NOT NULL`, migrasi baru + reset DB + update `seed.ts`); model baru `HariLibur`; jam operasional `07:00`–`20:00` jadi konstanta kode.
- Keputusan: Sabtu/Minggu diblokir lewat dua jalur — `JadwalPresentasi` dicek validator bersama, sedangkan `Jadwal` mengajar dengan menghapus `SABTU`/`MINGGU` dari enum `Hari`.
- Penyimpangan yang diterima: kelas Sabtu/Minggu tidak bisa dicatat, karena timeline hanya Senin–Jumat.

## 2026-11-29 — Kelompok

- Keputusan: slot = baris `Kelompok`; state hanya `BUKA`/`TUTUP`, dan `TUTUP` berarti terkunci, bukan penuh. Penuh dan lewat deadline dihitung saat baca.
- Keputusan: FCFS — cek kapasitas dan insert dalam satu transaksi; Dosen juga tunduk kapasitas. `Kelas.statusSlotKelompok` default `TUTUP` → `BUKA`; `deadlineKelompok` dipertahankan.
- Penyimpangan yang diterima: Dosen tidak bisa menggusur anggota lama untuk memasukkan mahasiswa ke kelompok penuh.

## 2026-11-29 — Audit Log

- Keputusan: tidak ada audit log, karena SRS tidak memintanya. Kata "audit"/"log" nol kemunculan; NFR-07, NFR-08, NFR-23 bukan soal logging. Yang diminta hanya riwayat presentasi dan riwayat notifikasi.

## 2026-11-29 — Reliabilitas

- Keputusan: `req.user` opsional + helper `currentUser(req)`; payload JWT divalidasi di `authenticate`. Pola transaksi modul depan pakai `withTx` dengan `Serializable` + retry `P2034` untuk baca-lalu-tulis.
- Keputusan: `user.ts` — P2002 dipetakan per kolom (dengan fallback), hapus batch bersifat partial dengan laporan per id, hapus akun sendiri ditolak. Tidak ada `$transaction` baru di kode lama.

## 2026-11-29 — Akun Baru

- Keputusan: password diisi Admin, bukan kosong. `perlu_ganti_password` ditegakkan di server; sebelum ganti password hanya `/api/auth/me`, `/change-password`, dan `/logout` yang dilayani. NPM/NIP dipertahankan.

## 2026-11-29 — Urutan Modul

- Keputusan: fondasi `req.user` → migrasi DB → `Kelas` → dashboard per role → jadwal mengajar → kelompok/FCFS → jadwal presentasi → notifikasi/riwayat → impor Excel.
- Keputusan: dashboard dipecah `/api/dashboard/admin|dosen|mahasiswa`, masing-masing mengembalikan `periode`. `api.md` ditunda; `GET /api/periode` menyusul saat modul `Kelas` butuh.