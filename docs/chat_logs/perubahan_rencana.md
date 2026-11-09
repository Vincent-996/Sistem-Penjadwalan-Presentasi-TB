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
