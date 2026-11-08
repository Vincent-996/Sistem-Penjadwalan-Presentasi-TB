# Dokumen Teknis Tugas Besar — Le Planning

> Kelompok 1
>
> | Nama | NIM |
> |---|---|
> | Pearce Nathaniel Nicholas | 6182401015 |
> | Sinclair Giselle Icarus Butarbutar | 6182401031 |
> | Ian Mahendra Setiawan | 6182401033 |
> | Vincent Theophilus Hartono | 6182401044 |
> | Kenneth Jonathan Harianto | 6182401051 |

**Tentang file ini:** ringkasan kebutuhan dan skema data dari `Tubes_RPL_2.pdf`. Teks diambil apa adanya dari dokumen asli; diagram tidak disertakan.

**Isi:** kebutuhan fungsional & non-fungsional → daftar use case → 16 skenario use case → definisi tabel.

---

## 1. Gambaran Umum Sistem

Le Planning adalah aplikasi web untuk merencanakan presentasi Tugas Besar kelompok.

Sistem ini dibuat untuk mengatasi bentrok jadwal perkuliahan atau ujian ketika akan melakukan presentasi Tugas Besar.

**Cara kerja:**

1. Mahasiswa mendaftarkan mata kuliah dan memilih kelompok.
2. Sistem membuat jadwal mana yang bisa diisi oleh dosen.
3. Dosen menentukan jadwal presentasi.

---

## 2. Kebutuhan Fungsional

### 2.1 Umum

- Sistem menyediakan fitur login.
- Sistem memvalidasi kredensial dan memberikan pesan error ketika tidak sesuai.
- Pengguna baru diharuskan mengganti password.
- Ada fitur logout dan ganti password.

### 2.2 Admin

- **Dasbor admin:** menampilkan kendali pengelolaan data.
- **Manajemen pengguna:** admin dapat menambah, menghapus, dan melihat daftar akun mahasiswa serta dosen.
- **Impor:** admin bisa mengunggah file Excel untuk mendaftarkan dosen, mahasiswa, dan mata kuliah.
- **Manajemen akademik:** admin bisa mengedit data mata kuliah, mengubah maupun menghapus ruangan kelas.

### 2.3 Dosen

- **Dasbor dosen:** menampilkan identitas, pengingat presentasi, riwayat presentasi, kelas diajar, dan jadwal mengajar.
- **Manajemen kelompok:** membuka slot kelompok untuk kelas, menentukan ukuran kelompok, mengunci kelompok, dan memasukkan mahasiswa ke kelompok.
- **Timeline jadwal:** dosen bisa melihat jadwal timeline per minggu.
- **Penjadwalan presentasi:** dosen bisa membuat jadwal presentasi (sistem memblokir ruangan yang sudah terpakai, waktu di luar operasional, tanggal merah).

### 2.4 Mahasiswa

- **Dasbor mahasiswa:** menampilkan identitas, kelas yang diikuti, serta pengingat dan riwayat presentasi.
- **Pemilihan kelas & kelompok:** mahasiswa bisa memilih mata kuliah dan kelas yang diambil, lalu memilih kelompok di slot yang masih kosong.
- **Timeline jadwal & notifikasi:** mahasiswa bisa melihat timeline jadwal presentasi dan menerima notifikasi saat dosen membuat jadwal baru.

## 3. Kebutuhan Non-Fungsional

### 3.1 Kinerja

- Sistem sanggup melayani minimal 100 pengguna.
- Halaman maksimal load 3 detik (di jaringan 5 Mbps).
- Proses simpan jadwal maksimal 3 detik sebelum konfirmasi.
- Proses validasi butuh waktu maksimal 10 detik.
- Info konflik muncul maksimal 3 detik setelah jadwal dipilih.

### 3.2 Keselamatan

- Sistem memberi peringatan dan jumlah mahasiswa yang bentrok kalau ada waktu tabrakan.
- Sistem tidak boleh mengubah atau menghapus jadwal secara otomatis.
- Harus ada konfirmasi untuk menghapus/mengubah data, dan memberikan info error ketika impor gagal.

### 3.3 Keamanan

- Komunikasi diharuskan menggunakan HTTPS.
- Password harus dienkripsi.
- Menerapkan Role-Based Access Control (RBAC): mahasiswa, dosen, dan admin mengakses dan mengubah sesuai haknya.
- Validasi dan sanitasi input untuk mencegah SQL injection.
- Session yang sudah expired tidak dapat digunakan.
- File Excel divalidasi formatnya; kalau gagal tidak boleh merusak database.

### 3.4 Atribut kualitas & teknologi

- **Kualitas:** adaptability, correctness, flexibility, maintainability, reliability, reusability, robustness, testability, usability.
- **Teknologi utama:** database PostgreSQL; frontend HTML5, CSS3, JavaScript ES6; kode menggunakan design pattern; antarmuka responsif.

---

## 4. Aktor dan Use Case

Aktor: **Admin**, **Dosen**, **Mahasiswa**.

### 4.1 Use case Admin

- UC01-ADM — Mengelola Mata Kuliah
- UC02-ADM — Mengelola Kelas
- UC03-ADM — Mengelola Akun Dosen dan Mahasiswa
- UC04-ADM — Mengimpor Data Akademik dari File Excel

### 4.2 Use case Dosen

- UC01-DSN — Mengelola Jadwal Mengajar
- UC02-DSN — Menjadwalkan Presentasi Mahasiswa
- UC03-DSN — Membuka Slot Kelompok Tugas Besar
- UC04-DSN — Menutup Slot Kelompok Tugas Besar

### 4.3 Use case Mahasiswa

- UC01-MHS — Mendaftarkan Diri ke Kelompok
- UC02-MHS — Melihat Jadwal Presentasi
- UC03-MHS — Menerima Notifikasi Jadwal Presentasi
- UC04-MHS — Input Mata Kuliah beserta Kelas

### 4.4 Use case bersama

- UC01-DSN_MHS — Melihat Anggota Kelas dan Kelompok
- UC02-DSN_MHS — Melihat Timeline Jadwal dan Konflik Jadwal
- UC01-ADM_DSN_MHS — Melakukan Login dan Autentikasi
- UC02-ADM_DSN_MHS — Melihat Dasbor Aktivitas

---

## 5. Use Case Scenario

### 5.1 Skenario Use Case Admin

---

#### UC01-ADM — Mengelola Mata Kuliah

| Atribut | Isi |
|---|---|
| **Tujuan** | Mengatur seluruh data Mata Kuliah yang diajar |
| **Aktor** | Admin |
| **Prakondisi** | Admin telah berhasil login dan masuk ke halaman Mata Kuliah |
| **Trigger** | Tombol tambah/hapus Mata Kuliah ditekan |
| **Kondisi akhir** | Mata kuliah baru berhasil ditambahkan atau dihapus dari basis data |

**Skenario normal — Menambah Mata Kuliah**

1. **Admin** menekan tombol "Tambah Mata Kuliah".
2. **Sistem** menampilkan formulir berisi data yang diperlukan mata kuliah (kode, nama, sks).
3. **Admin** mengisi data mata kuliah dan menekan tombol "Tambah".
4. **Sistem** memvalidasi data mata kuliah dan mengecek apakah mata kuliah sudah ada.
5. **Sistem** mengonfirmasi mata kuliah belum ada, lalu menyimpan data mk baru ke database dan menampilkan pesan "Mata Kuliah baru berhasil ditambahkan".

**Skenario alternatif — Menambah mata kuliah yang sudah terdaftar**

> Langkah 1–4 mengikuti skenario normal.

5. **Sistem** mendeteksi mata kuliah sudah terdaftar di database; sistem membatalkan proses tambah lalu mengeluarkan peringatan "Mata Kuliah sudah terdaftar" dan mengarahkan admin ke halaman Mata Kuliah.

**Skenario alternatif — Menghapus mata kuliah**

1. **Admin** menekan tombol "Hapus Mata Kuliah".
2. **Sistem** menampilkan list mata kuliah yang sudah terdaftar dengan checklist di masing-masing mata kuliah.
3. **Admin** mengecek mata kuliah yang ingin dihapus dan menekan tombol "Hapus".
4. **Sistem** menampilkan konfirmasi akhir.
5. **Admin** menekan tombol "Hapus".
6. **Sistem** menghapus mata kuliah yang dipilih dari database dan menampilkan pesan "Mata Kuliah berhasil dihapus".

**Skenario alternatif — Batal menghapus mata kuliah**

> Langkah 1–2 sama dengan skenario alternatif (Menghapus mata kuliah).

3. **Admin** menekan tombol "Batal".
4. **Sistem** membatalkan proses penghapusan dan mengembalikan admin ke halaman Mata Kuliah.

**Skenario alternatif — Batal menghapus mata kuliah pada konfirmasi akhir**

> Langkah 1–4 sama dengan skenario alternatif (Menghapus mata kuliah).

5. **Admin** menekan tombol "Batal".
6. **Sistem** membatalkan proses penghapusan dan mengembalikan admin ke halaman Mata Kuliah.

---

#### UC02-ADM — Mengelola Kelas

| Atribut | Isi |
|---|---|
| **Tujuan** | Memungkinkan admin untuk menambah dan menghapus data kelas mata kuliah |
| **Aktor** | Admin |
| **Prakondisi** | 1. Admin sudah login ke aplikasi. 2. Admin sudah berada di halaman Mata Kuliah |
| **Trigger** | Admin menekan salah satu mata kuliah |
| **Kondisi akhir** | Kelas berhasil ditambahkan ke database atau dihapus dari database |

**Skenario normal — Menambahkan Kelas**

1. **Admin** menekan salah satu daftar mata kuliah.
2. **Sistem** menampilkan list kelas yang terdaftar pada mata kuliah tersebut (bisa kosong).
3. **Admin** menekan tombol "Tambah Kelas".
4. **Sistem** menampilkan formulir yang memerlukan data dari kelas.
5. **Admin** mengisi data kelas dan menekan tombol "Tambah Kelas".
6. **Sistem** memvalidasi data kelas dan verifikasi jika kelas sudah terdaftar.
7. **Sistem** menambahkan data kelas ke database dan menampilkan pesan "Kelas berhasil ditambahkan".

**Skenario alternatif — Batal Menambahkan Kelas**

> Langkah 1–4 mengikuti skenario normal.

5. **Admin** menekan tombol "Batal".
6. **Sistem** membatalkan proses penambahan kelas dan mengarahkan admin ke halaman kelas.

**Skenario tidak normal — Data Kelas tidak valid**

> Langkah 1–6 mengikuti skenario normal.

7. **Sistem** mendeteksi data kelas yang tidak valid.
8. **Sistem** mengeluarkan peringatan "Data kelas tidak valid" dan mengembalikan admin ke halaman Kelas.

---

#### UC03-ADM — Mengelola Akun Dosen dan Mahasiswa

| Atribut | Isi |
|---|---|
| **Tujuan** | Memungkinkan admin menambah dan menghapus akun dosen atau mahasiswa |
| **Aktor** | Admin |
| **Prakondisi** | Admin sudah login menggunakan akun khusus |
| **Trigger** | Admin mengklik dashboard menu "Dosen" / "Mahasiswa" |
| **Kondisi akhir** | Data akun dosen/mahasiswa berhasil terdaftar di database / dihapus dari database |

**Skenario normal — Menambah akun Dosen / Mahasiswa**

1. **Admin** mengklik menu "Dosen" / "Mahasiswa".
2. **Sistem** menampilkan list akun Dosen/Mahasiswa yang aktif dan menampilkan tombol "Hapus data" dan "Tambah data".
3. **Admin** menekan tombol "Tambah data".
4. **Sistem** menampilkan sebuah formulir data akun.
5. **Admin** mengisi data untuk Dosen/Mahasiswa terkait lalu menekan tombol "Buat akun".
6. **Sistem** menyimpan hasil pembuatan akun ke database dan menampilkan pesan "Akun berhasil ditambahkan".

**Skenario alternatif — Menghapus akun Dosen / Mahasiswa**

> Langkah 1–2 sama seperti skenario normal.

3. **Admin** menekan tombol "Hapus data".
4. **Sistem** menampilkan list akun Dosen/Mahasiswa.
5. **Admin** memilih akun Dosen/Mahasiswa yang ingin dihapus lalu menekan tombol "Hapus akun".
6. **Sistem** menampilkan pesan konfirmasi penghapusan akun ("Batal" atau "Hapus").
7. **Admin** memilih "Hapus".
8. **Sistem** menghapus data akun dari database dan menampilkan pesan "Akun berhasil di hapus".

**Skenario alternatif — Batal menghapus akun Dosen / Mahasiswa**

> Langkah 1–6 mengikuti skenario alternatif (Menghapus akun Dosen/Mahasiswa).

7. **Admin** memilih "Batal".
8. **Sistem** membatalkan proses penghapusan akun dan mengarahkan ulang admin ke halaman daftar akun.

---

#### UC04-ADM — Mengimpor Data Akademik dari File Excel

| Atribut | Isi |
|---|---|
| **Tujuan** | Memungkinkan admin memasukkan data secara massal lewat file Excel |
| **Aktor** | Admin |
| **Prakondisi** | 1. Admin sudah login ke aplikasi. 2. Berkas Excel dengan format sesuai sudah disiapkan. 3. Admin sudah ada di halaman Dosen/Mahasiswa/Mata Kuliah/Kelas |
| **Trigger** | Admin mengklik tombol "Import Data" |
| **Kondisi akhir** | Semua data di file berhasil dimasukkan ke database |

**Skenario normal — Berhasil Mengimpor Data**

1. **Admin** menekan tombol "Import Data".
2. **Sistem** menampilkan halaman unggah berkas bersama instruksi dan format berkas (format disesuaikan dengan halaman asal admin: Dosen/Mahasiswa/Mata Kuliah/Kelas).
3. **Admin** memilih berkas Excel yang sudah disiapkan lalu mengunggah file.
4. **Sistem** membaca isi berkas, melakukan validasi struktur kolom, serta memeriksa kesesuaian data.
5. **Sistem** menyimpan seluruh data valid ke dalam database dan menampilkan pesan sukses "Data berhasil diimpor".

**Skenario tidak normal — Format file tidak sesuai**

> Langkah 1–4 mengikuti skenario normal.

5. **Sistem** mendeteksi kesalahan format pada format file.
6. **Sistem** menolak file, menampilkan pesan error "Format Tidak Sesuai", dan menghentikan proses.
7. **Admin** menutup pesan error.
8. **Sistem** mengembalikan admin ke halaman asal admin (Dosen/Mahasiswa/Mata Kuliah/Kelas).
### 5.2 Skenario Use Case Dosen

---

#### UC01-DSN — Mengelola Jadwal Mengajar

| Atribut | Isi |
|---|---|
| **Tujuan** | Memungkinkan dosen untuk mengatur, menambah, atau memperbarui informasi jadwal mengajar |
| **Aktor** | Dosen |
| **Prakondisi** | Dosen login ke aplikasi |
| **Trigger** | Sistem mendeteksi dosen belum menginput jadwal mengajar |
| **Kondisi akhir** | Data jadwal tersimpan |

**Skenario normal — Menambahkan Jadwal Mengajar**

1. **Dosen** melakukan login pertama kali ke dalam aplikasi.
2. **Sistem** mendeteksi bahwa data jadwal mengajar dosen masih kosong, lalu mengunci menu fitur utama lainnya dan menampilkan formulir "Input Jadwal Mengajar".
3. **Dosen** mengisi rincian jadwal mengajar (hari, jam, mata kuliah, dan kelas) lalu menekan tombol "Simpan".
4. **Sistem** memvalidasi kelengkapan data jadwal yang diinput.
5. **Sistem** menyimpan data jadwal ke dalam database, membuka kunci seluruh menu fitur dosen, dan menampilkan pesan sukses "Jadwal mengajar berhasil disimpan".

**Skenario alternatif — Dosen mengubah jadwal**

1. **Dosen** mengklik menu "Timeline Jadwal".
2. **Sistem** menampilkan timeline jadwal mengajar dosen dan tombol "Tambah" dan "Hapus".
3. **Dosen** menekan tombol "Edit".
4. **Sistem** menampilkan formulir "Edit Jadwal Mengajar".
5. **Dosen** menambah isi formulir dengan data mata kuliah yang ingin ditambah.
6. **Dosen** menekan tombol "Simpan Perubahan".
7. **Sistem** menerima data baru yang masuk dan mengupdate data jadwal dosen dan timeline dosen.

**Skenario alternatif — Dosen menghapus jadwal**

1. **Dosen** mengklik menu "Timeline Jadwal".
2. **Sistem** menampilkan timeline jadwal mengajar dosen dan tombol "Tambah" dan "Hapus".
3. **Dosen** menekan tombol "Hapus".
4. **Sistem** menampilkan formulir "Hapus Jadwal Mengajar".
5. **Dosen** meng-uncheck data mata kuliah yang ingin dihapus.
6. **Dosen** menekan tombol "Simpan Perubahan".
7. **Sistem** menerima data baru yang masuk dan mengupdate data jadwal dosen dan timeline dosen.

---

#### UC02-DSN — Menjadwalkan Presentasi Mahasiswa

| Atribut | Isi |
|---|---|
| **Tujuan** | Memungkinkan dosen menentukan waktu dan jadwal presentasi untuk sebuah kelompok |
| **Aktor** | Dosen |
| **Prakondisi** | 1. Dosen sudah login ke aplikasi. 2. Dosen sudah mengisi jadwal mengajar. 3. Mahasiswa sudah membentuk kelompok |
| **Trigger** | Dosen mengklik menu "Kelas / Mata Kuliah" |
| **Kondisi akhir** | Jadwal presentasi kelompok mahasiswa berhasil disimpan dan tercatat di dalam sistem |

**Skenario normal — Menjadwalkan presentasi**

1. **Dosen** mengklik menu "Kelas / Mata Kuliah".
2. **Sistem** menampilkan mata kuliah yang diajar dosen (user) sesuai input jadwal.
3. **Dosen** memilih sebuah kelas.
4. **Sistem** menampilkan list kelompok untuk mata kuliah terkait.
5. **Dosen** memilih sebuah kelompok.
6. **Sistem** mendeteksi serta menggabungkan data jadwal mengajar dosen dan jadwal kuliah/ujian seluruh anggota kelompok tersebut, lalu menampilkan timeline jadwal visual yang memperlihatkan potensi bentrokan dan slot waktu kosong.
7. **Dosen** memilih slot waktu kosong yang tersedia pada timeline dan mengonfirmasi penentuan jadwal presentasi.
8. **Sistem** memvalidasi, menyimpan data jadwal presentasi kelompok ke database, dan secara otomatis mentrigger notifikasi pemberitahuan ke seluruh anggota kelompok.

> **Catatan implementasi:** langkah 6 adalah inti sistem — irisan antara jadwal mengajar dosen, jadwal kuliah/ujian semua anggota kelompok, ruangan terpakai, jam operasional, dan tanggal merah. Keluaran yang diharapkan: daftar slot kosong + daftar konflik.

---

#### UC03-DSN — Membuka Slot Kelompok Tugas Besar

| Atribut | Isi |
|---|---|
| **Tujuan** | Memungkinkan dosen untuk membuka dan mengatur slot kelompok Tugas Besar bagi mahasiswa |
| **Aktor** | Dosen |
| **Prakondisi** | 1. Dosen sudah login ke aplikasi. 2. Dosen sudah mengisi jadwal mengajar |
| **Trigger** | Dosen mengklik menu "Kelas / Mata kuliah" |
| **Kondisi akhir** | Dosen berhasil membuka slot kelompok tugas besar |

**Skenario normal — Membuka Slot Kelompok**

1. **Dosen** mengklik menu "Kelas / Mata Kuliah".
2. **Sistem** menampilkan mata kuliah yang diajar dosen (user) sesuai input jadwal.
3. **Dosen** memilih sebuah kelas.
4. **Sistem** menampilkan list kelompok untuk mata kuliah terkait dan menampilkan tombol "Buka Slot Kelompok".
5. **Dosen** menekan tombol "Buka Slot Kelompok".
6. **Sistem** mengubah status semua slot kelompok pada mata kuliah tersebut menjadi terbuka.

---

#### UC04-DSN — Menutup Slot Kelompok Tugas Besar

| Atribut | Isi |
|---|---|
| **Tujuan** | Memungkinkan dosen untuk menutup slot kelompok Tugas Besar bagi mahasiswa |
| **Aktor** | Dosen |
| **Prakondisi** | 1. Dosen sudah login ke aplikasi. 2. Dosen sudah mengisi jadwal mengajar. 3. Slot Kelompok sudah dibuka |
| **Trigger** | Dosen mengklik menu "Kelas / Mata kuliah" |
| **Kondisi akhir** | Dosen berhasil menutup slot kelompok tugas besar |

**Skenario normal — Menutup Slot Kelompok**

1. **Dosen** mengklik menu "Kelas / Mata Kuliah".
2. **Sistem** menampilkan mata kuliah yang diajar dosen (user) sesuai input jadwal.
3. **Dosen** memilih sebuah kelas.
4. **Sistem** menampilkan list kelompok untuk mata kuliah terkait dan menampilkan tombol "Tutup Slot Kelompok".
5. **Dosen** menekan tombol "Tutup Slot Kelompok".
6. **Sistem** menampilkan pilihan "Set Waktu" atau "Tutup Sekarang".
7. **Dosen** menekan "Set Waktu" dan menginput batas waktu slot.
8. **Sistem** menyimpan data timer dan menutup slot otomatis sesuai waktu yang ditentukan.

**Skenario alternatif — Dosen menutup langsung slot**

> Langkah 1–6 sama seperti skenario normal.

7. **Dosen** menekan "Tutup Sekarang".
8. **Sistem** memperbarui status kelompok pada mata kuliah menjadi ditutup.

---

### 5.3 Skenario Use Case Mahasiswa

---

#### UC01-MHS — Mendaftarkan Diri ke Kelompok

| Atribut | Isi |
|---|---|
| **Tujuan** | Memungkinkan mahasiswa untuk memilih dan bergabung ke dalam kelompok Tugas Besar pada mata kuliah tertentu |
| **Aktor** | Mahasiswa |
| **Prakondisi** | 1. Mahasiswa sudah login dan terautentikasi. 2. Dosen sudah membuka slot kelompok mata kuliah |
| **Trigger** | Mahasiswa mengklik dashboard menu "Kelompok Tugas Besar" |
| **Kondisi akhir** | Mahasiswa berhasil mendaftarkan diri ke kelompok tugas besar mata kuliah yang dipilih |

**Skenario normal — Mahasiswa mendaftarkan diri ke kelompok**

1. **Mahasiswa** mengklik dashboard menu "Kelas / Mata Kuliah".
2. **Sistem** menampilkan menu mata kuliah yang diambil mahasiswa.
3. **Mahasiswa** memilih mata kuliah.
4. **Sistem** menampilkan daftar kelompok yang tersedia dan informasi slot yang masih kosong.
5. **Mahasiswa** memilih salah satu kelompok dan menekan tombol "Gabung ke Kelompok".
6. **Sistem** memvalidasi jika mahasiswa sudah bergabung ke kelompok lain dan jika slot masih tersedia.
7. **Sistem** menyimpan daftar pendaftaran ke database, memperbarui status kelompok, dan menampilkan pesan "Berhasil bergabung ke kelompok".

**Skenario alternatif — Mahasiswa mengganti kelompok**

> Langkah 1–6 mengikuti skenario normal.

7. **Sistem** mendeteksi mahasiswa sudah bergabung di kelompok lain.
8. **Sistem** menampilkan pesan konfirmasi "Kamu sudah terdaftar di Kelompok X, apakah ingin mengganti kelompok?".
9. **Mahasiswa** menekan "Ya".
10. **Sistem** menghapus data anggota kelompok lama dan menyimpan data pendaftaran baru, memperbarui status kelompok, dan menampilkan pesan "Berhasil mengganti kelompok".

**Skenario alternatif — Mahasiswa tidak jadi mengganti kelompok**

> Langkah 1–8 mengikuti skenario alternatif (Mahasiswa mengganti kelompok).

9. **Mahasiswa** menekan "Tidak".
10. **Sistem** menutup pesan konfirmasi dan mengembalikan mahasiswa ke halaman daftar kelompok awal tanpa melakukan perubahan data.

**Skenario tidak normal — Slot kelompok sudah penuh**

> Langkah 1–6 mengikuti skenario normal.

7. **Sistem** mendeteksi slot kelompok sudah penuh.
8. **Sistem** menolak proses pendaftaran dan menampilkan pesan error "Gagal bergabung ke kelompok, slot sudah penuh".
9. **Mahasiswa** menutup dialog error.
10. **Sistem** mengembalikan mahasiswa ke halaman daftar kelompok.

---

#### UC02-MHS — Melihat Jadwal Presentasi

| Atribut | Isi |
|---|---|
| **Tujuan** | Memungkinkan mahasiswa melihat list jadwal presentasi yang sudah dijadwalkan oleh dosen |
| **Aktor** | Mahasiswa |
| **Prakondisi** | 1. Mahasiswa sudah login ke aplikasi. 2. Dosen sudah selesai menjadwalkan presentasi kelompok |
| **Trigger** | Mahasiswa mengklik dashboard menu "Jadwal Mahasiswa" |
| **Kondisi akhir** | Mahasiswa berhasil melihat semua jadwal presentasi miliknya |

**Skenario normal — Melihat Jadwal Presentasi**

1. **Mahasiswa** mengklik dashboard menu "Jadwal Mahasiswa".
2. **Sistem** mengambil data jadwal presentasi yang terikat dengan kelompok dan mata kuliah mahasiswa tersebut.
3. **Sistem** menampilkan halaman yang memperlihatkan semua informasi jadwal terkait mahasiswa.

---

#### UC03-MHS — Menerima Notifikasi Jadwal Presentasi

| Atribut | Isi |
|---|---|
| **Tujuan** | Memungkinkan mahasiswa menerima notifikasi terkait presentasi yang sudah dijadwalkan |
| **Aktor** | Mahasiswa |
| **Prakondisi** | 1. Mahasiswa sudah terdaftar di kelompok. 2. Dosen sudah selesai menjadwalkan presentasi |
| **Trigger** | Sistem mendeteksi ada penjadwalan baru |
| **Kondisi akhir** | Mahasiswa menerima notifikasi dari aplikasi mengenai rincian jadwal presentasi |

**Skenario normal — Notifikasi berhasil diterima mahasiswa**

1. **Sistem** mendeteksi dosen selesai menjadwalkan presentasi.
2. **Sistem** menghasilkan pesan pemberitahuan yang berisi informasi waktu, mata kuliah, dan tanggal presentasi.
3. **Mahasiswa** melihat tanda notifikasi pada dashboard menu "Notifikasi".
4. **Mahasiswa** mengklik dashboard menu "Notifikasi".
5. **Sistem** menampilkan daftar notifikasi.

---

#### UC04-MHS — Input Mata Kuliah beserta Kelas

> Di PDF, judul bagiannya "Mengelola Mata Kuliah dan Kelas", sedangkan nama use case-nya "Input Mata Kuliah beserta Kelas".

| Atribut | Isi |
|---|---|
| **Tujuan** | Memungkinkan mahasiswa menginput jadwal kuliah |
| **Aktor** | Mahasiswa |
| **Prakondisi** | Mahasiswa baru login ke aplikasi |
| **Trigger** | Sistem mendeteksi mahasiswa belum pernah menginput jadwal |
| **Kondisi akhir** | Data jadwal tersimpan dan seluruh fitur aplikasi terbuka (unlocked) bagi mahasiswa |

**Skenario normal — Input Jadwal Mahasiswa**

1. **Mahasiswa** melakukan login pertama kali ke aplikasi.
2. **Sistem** memvalidasi pengguna dan memeriksa data jadwal mahasiswa di database.
3. **Sistem** mendeteksi mahasiswa belum pernah menginput jadwal, lalu mengunci fitur utama lain.
4. **Sistem** menampilkan halaman formulir wajib "Input Mata Kuliah beserta Kelas" disertai pesan pemberitahuan "Anda wajib menginput jadwal kuliah terlebih dahulu sebelum mengakses fitur lainnya".
5. **Mahasiswa** memasukkan data mata kuliah, kelas, serta jadwal kuliah dan ujian, lalu menekan tombol "Simpan".
6. **Sistem** memvalidasi data yang masuk dan menyimpannya ke database.
7. **Sistem** membuka semua fitur utama dan mengarahkan mahasiswa ke halaman utama.
### 5.4 Skenario Use Case Bersama

---

#### UC01-DSN_MHS — Melihat Anggota Kelas dan Kelompok

| Atribut | Isi |
|---|---|
| **Tujuan** | Memungkinkan Dosen dan Mahasiswa melihat daftar anggota kelas, serta rincian mahasiswa di setiap kelompok tugas besar |
| **Aktor** | Dosen, Mahasiswa |
| **Prakondisi** | Pengguna sudah berhasil login ke sistem dan data sudah tersedia di basis data |
| **Trigger** | Pengguna memilih menu kelas atau kelompok pada dasbor |
| **Kondisi akhir** | Sistem berhasil menampilkan anggota kelas beserta anggota kelompoknya |

**Skenario normal — Pengguna melihat kelompok**

1. **Pengguna** membuka halaman dasbor dari akunnya masing-masing.
2. **Sistem** menampilkan daftar kelas yang diajar (untuk dosen) atau kelas yang diikuti (untuk mahasiswa).
3. **Pengguna** memilih salah satu kelas dan membuka halaman kelas.
4. **Sistem** merespons dengan menampilkan daftar anggota pada kelas tersebut.
5. **Pengguna** beralih ke halaman kelompok.
6. **Sistem** menampilkan slot kelompok tugas besar dengan rincian anggota mahasiswa di dalamnya.

**Skenario tidak normal — Mahasiswa belum terdaftar di kelas / data kosong**

> Langkah 1 mengikuti skenario normal.

2. **Mahasiswa** mencari kelas yang diikuti di dasbor.
3. **Sistem** tidak menemukan data kelas untuk mahasiswa tersebut dan menampilkan layar kosong.
4. **Mahasiswa** menekan tombol edit jadwal.
5. **Sistem** menampilkan popup untuk memilih mata kuliah yang ditempuh pada semester ini dan kelas yang diikuti.
6. **Mahasiswa** memilih kelas dan menyimpan perubahan.
7. **Sistem** memuat ulang dasbor dan berhasil menampilkan kelas tersebut.

---

#### UC02-DSN_MHS — Melihat Timeline Jadwal dan Konflik Jadwal

| Atribut | Isi |
|---|---|
| **Tujuan** | Memungkinkan pengguna melihat jadwal kegiatan, perkuliahan, ujian, dan presentasi dalam bentuk timeline tiap minggu, dan mendeteksi konflik |
| **Aktor** | Dosen, Mahasiswa |
| **Prakondisi** | Pengguna berhasil login ke dalam sistem dan jadwal sudah diinput |
| **Trigger** | Pengguna membuka halaman Timeline Jadwal dari dasbor |
| **Kondisi akhir** | Sistem berhasil menampilkan timeline jadwal per minggu dan arsiran untuk jadwal yang memiliki peringatan konflik |

**Skenario normal — Berhasil melihat timeline jadwal**

1. **Pengguna** masuk ke halaman Timeline Jadwal.
2. **Sistem** menampilkan jadwal per satu minggu.
3. **Sistem** memberi arsiran pada slot yang sudah terisi.
4. **Pengguna** menekan tombol kanan atau kiri.
5. **Sistem** mengganti ke minggu selanjutnya atau sebelumnya.
6. **Mahasiswa** memilih jadwal presentasi pada suatu mata kuliah.
7. **Sistem** menampilkan jadwal dan mengarsir semua slot yang terpakai.
8. **Dosen** memilih jadwal presentasi suatu kelompok pada suatu mata kuliah.
9. **Sistem** menampilkan jadwal dengan mengarsir semua slot waktu yang terpakai oleh salah satu anggota kelompok tersebut.

---

#### UC01-ADM_DSN_MHS — Melakukan Login dan Autentikasi

| Atribut | Isi |
|---|---|
| **Tujuan** | Memungkinkan pengguna masuk ke sistem menggunakan kredensial akun pribadi |
| **Aktor** | Admin, Dosen, Mahasiswa |
| **Prakondisi** | Akun pengguna sudah terdaftar di dalam basis data |
| **Trigger** | Pengguna membuka situs web dan masuk ke halaman login |
| **Kondisi akhir** | Pengguna berhasil terautentikasi dan diarahkan ke dasbor masing-masing |

**Skenario normal — Berhasil login ke aplikasi**

1. **Pengguna** masuk ke situs web dan membuka halaman login.
2. **Sistem** menyediakan form login.
3. **Pengguna** mengisi form login lalu menekan tombol login.
4. **Sistem** memverifikasi bahwa tidak ada field yang kosong dan format sudah benar.
5. **Sistem** memverifikasi email dan password yang ada di basis data.
6. **Sistem** berhasil mengautentikasi dan mengarahkan pengguna ke dasbor.

**Skenario alternatif — Mengganti password**

> Langkah 1–2 mengikuti skenario normal.

3. **Pengguna** menekan tombol "Ganti Password".
4. **Sistem** menampilkan form penggantian password.
5. **Pengguna** mengisi data form ganti password (password lama, password baru) dan menekan "Ganti Password".
6. **Sistem** memvalidasi password baru, mengupdate data password di database, dan menampilkan pesan "Password berhasil diganti, silahkan login kembali".

**Skenario tidak normal — Email atau password salah**

> Langkah 1–4 mengikuti skenario normal.

5. **Sistem** mendeteksi bahwa email atau password tidak sesuai dengan basis data.
6. **Sistem** menampilkan pesan error terhadap kegagalan.
7. **Sistem** otomatis mengosongkan field agar pengguna bisa mencobanya lagi.

---

#### UC02-ADM_DSN_MHS — Melihat Dasbor Aktivitas

| Atribut | Isi |
|---|---|
| **Tujuan** | Memungkinkan pengguna melihat halaman utama yang memuat informasi aktivitas untuk peran masing-masing |
| **Aktor** | Admin, Dosen, Mahasiswa |
| **Prakondisi** | Pengguna berhasil melakukan login dan terautentikasi |
| **Trigger** | Pengguna berhasil masuk ke dalam sistem setelah login atau memilih menu dasbor |
| **Kondisi akhir** | Sistem menampilkan halaman dasbor sesuai dengan hak pengguna |

**Skenario normal — Berhasil mengarahkan user ke dasbor**

1. **Pengguna** berhasil melakukan login / memilih menu dasbor.
2. **Sistem** memverifikasi peran dan menampilkan dasbor sesuai.
3. **Pengguna** melihat ringkasan informasi atau menu navigasi utama dasbor.
4. **Sistem** menyajikan data aktivitas berdasarkan hak akses aktor.

**Skenario tidak normal — Session habis**

1. **Pengguna** mencoba mengakses halaman dengan session yang sudah habis.
2. **Sistem** menolak akses tersebut dan menampilkan kesalahan session.
3. **Sistem** mengarahkan kembali pengguna ke halaman login.

---

## 6. Definisi Tabel

Sumber: halaman "Rancangan Fisik". Nama kolom ditulis apa adanya. Penamaan masih campur `snake_case` / `PascalCase` / kapital (`NPM`, `NIP`) — perlu diseragamkan saat menulis `schema.prisma`.

| Tabel | Kolom |
|---|---|
| `User` | `id_user`, `nama`, `password_hash`, `role`, `email` |
| `Mahasiswa` | `id_user`, `NPM` |
| `Dosen` | `id_user`, `NIP` |
| `Admin` | `id_user` |
| `MataKuliah` | `kode_mk`, `nama_mk`, `sks` |
| `PeriodeAkademik` | `id_periode`, `tahun_ajaran`, `semester` |
| `Kelas` | `id_kelas`, `kode_mk`, `id_periode`, `kuota`, `id_user_dosen` |
| `Ruangan` | `id_ruangan`, `nama_ruangan`, `kapasitas_ruangan` |
| `Jadwal` | `id_jadwal`, `id_kelas`, `id_ruangan`, `hari`, `jam_mulai`, `jam_selesai`, `tanggal` |
| `Jadwal Presentasi` | `id_jadwal_p`, `tanggal`, `jam_mulai`, `jam_selesai` |
| `Kelompok` | `id_kelompok`, `nama_kelompok`, `id_kelas`, `kuota_kelompok`, `jadwal_presentasi` |
| `AnggotaKelas` | `id_user_mahasiswa`, `id_kelas` |
| `AnggotaKelompok` | `id_user_mahasiswa`, `id_kelompok` |
| `Notifikasi` | `id_notifikasi`, `status_dibaca`, `waktu_dibuat`, `pesan`, `tipe_notifikasi`, `judul` |
