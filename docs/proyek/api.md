# Dokumentasi API Backend

## Authentication
### `POST` - /api/auth/login
- Deskripsi: endpoint untuk melakukan login, dipakai untuk semua user role
- Prasyarat Role: tidak ada
- Perlu token: tidak

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
email | String | Ya
password | String | Ya

Response Status
1. 200 (success) - Login berhasil, mengembalikan status success, role user, & boolean perlu_ganti_password untuk logic redirect
2. 400 (error) - Input tidak valid (kosong/tidak sesuai format)
3. 401 (error) - email/passwordnya salah
4. 500 (error) - internal server error (probably .env nya belum di set)

---

### `POST` - /api/auth/logout
- Deskripsi: endpoint untuk melakukan logout (sekaligus hapus/invalidate token)
- Prasyarat Role: tidak ada
- Perlu token: tidak

Request Body - Tidak ada

Response Status
1. 200 (success) - Berhasil logout

---

### `POST` - /api/auth/change-password
- Deskripsi: endpoint untuk mengganti password (untuk new user dgn perlu_ganti_pass atau juga untuk user lama yg mau ganti password)
- Prasyarat Role: tidak ada
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
oldPass | String | Ya
newPass | String | Ya

Response Status
1. 200 (success) - Password berhasil diubah (kalau perlu_ganti_pass true, jadi false juga), token yg lama di invalidate
2. 400 (error) - input tidak valid (password baru/lama kosong, atau keduanya masih sama, atau panjang yg baru gak valid)
3. 401 (error) - token yg dimiliki skrg ga valid/akunnya sudah hilang duluan di database (tapi tokennya blm expired di sesi), atau oldpassnya salah

---

### `GET` - /api/auth/me
- Deskripsi: endpoint untuk mengambil detail profil yg ada di sesi
- Prasyarat Role: tidak ada
- Perlu token: perlu

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil data user yg sedang logged in
2. 401 (error) - token tidak ada/tidak valid

---

## Matakuliah
### `GET` - /api/matakuliah/
- Deskripsi: endpoint untuk mengambil semua matakuliah di database, bisa di filter berdasarkan nama juga
- Prasyarat Role: `ADMIN | MAHASISWA | DOSEN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
search | String (atau name) | Tidak

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil daftar matakuliah (termasuk jumlah kelas per matakuliah)

---

### `GET` - /api/matakuliah/:kode_mk
- Deskripsi: endpoint untuk mengambil detail satu matakuliah berdasarkan kode_mk
- Prasyarat Role: `ADMIN | MAHASISWA | DOSEN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
kode_mk | String | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil detail matakuliah
2. 404 (error) - matakuliah dengan kode_mk tersebut tidak ditemukan

---

### `POST` - /api/matakuliah/
- Deskripsi: endpoint untuk menambah matakuliah baru (opsional bisa sekalian buat tugas besar & kelas kalau kelas_list diisi)
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
kode_mk | String | Ya
nama_mk | String | Ya
sks | int | Ya
kelas_list | Array<Object> ({ nama_kelas?, id_dosen, kuota?, id_ruangan? }) | Tidak

Response Status
1. 201 (success) - matakuliah berhasil ditambahkan ke database
2. 400 (error) - input tidak valid (kosong/spasi aja, kepanjangan, sks <= 0, atau data di kelas_list tidak valid / dosen/ruangan gak ketemu)
3. 409 (error) - kode_mk sudah terdaftar, nama kelas duplikat, atau belum ada periode akademik (saat kelas_list diisi)

---

### `PATCH` - /api/matakuliah/:kode_mk
- Deskripsi: endpoint untuk mengupdate data matakuliah berdasarkan kode_mk
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
kode_mk | String | Ya

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
nama_mk | String | Tidak
sks | int | Tidak

Response Status
1. 200 (success) - data matakuliah berhasil diupdate
2. 400 (error) - input tidak valid (nama_mk dan sks kosong semua, nama_mk spasi aja/>100 karakter, atau sks bukan integer > 0)
3. 404 (error) - kode_mk tidak terdaftar

---

### `DELETE` - /api/matakuliah/:kode_mk
- Deskripsi: endpoint untuk menghapus matakuliah berdasarkan kode_mk
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
kode_mk | String | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - matakuliah berhasil dihapus
2. 404 (error) - kode_mk tidak terdaftar

---

## User
### `POST` - /api/user/
- Deskripsi: endpoint untuk membuat akun user baru beserta profil rolenya (mahasiswa/dosen/admin)
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
email | String | Ya
nama | String | Ya
password | String | Ya
role | String (ADMIN \| MAHASISWA \| DOSEN) | Ya
npm | String (10 digit angka, wajib jika role MAHASISWA) | Kondisional
nip | String (10 digit angka, wajib jika role DOSEN) | Kondisional

Response Status
1. 201 (success) - akun user berhasil dibuat
2. 400 (error) - input tidak valid (field wajib kosong, format email salah, role tidak valid, atau NPM/NIP bukan 10 digit angka)
3. 409 (error) - email, NPM, atau NIP sudah terdaftar

---

### `GET` - /api/user/
- Deskripsi: endpoint untuk mengambil daftar user berdasarkan role beserta kelas yg diampu/diikuti
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
role | String (ADMIN \| DOSEN \| MAHASISWA) | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil daftar user sesuai role
2. 400 (error) - query param role kosong atau tidak valid

---

### `DELETE` - /api/user/
- Deskripsi: endpoint untuk menghapus satu atau banyak akun user sekaligus berdasarkan array id
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
ids | Array<int> | Ya

Response Status
1. 200 (success) - proses hapus selesai, mengembalikan daftar id yg berhasil dihapus (dihapus) dan yg gagal (gagalHapus, misal hapus diri sendiri/terikat data lain/tidak ditemukan)
2. 400 (error) - ids bukan array integer valid atau kosong

---

### `PATCH` - /api/user/:id_user/reset-kelas
- Deskripsi: endpoint untuk membuka kembali kunci pemilihan kelas mahasiswa (sudah_pilih_kelas jadi false)
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_user | int | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - kunci pemilihan kelas mahasiswa berhasil dibuka
2. 400 (error) - id_user tidak valid
3. 404 (error) - mahasiswa tidak ditemukan

---

### `PATCH` - /api/user/:id_user/reset-password
- Deskripsi: endpoint untuk mereset password user menjadi password sementara (set perlu_ganti_password jadi true)
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_user | int | Ya

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
password | String | Ya

Response Status
1. 200 (success) - password sementara berhasil direset
2. 400 (error) - id_user tidak valid atau password sementara kurang dari 8 karakter
3. 404 (error) - akun user tidak ditemukan

---

## Dashboard
### `GET` - /api/dashboard/admin
- Deskripsi: endpoint untuk mengambil ringkasan data dashboard admin (jumlah dosen, mahasiswa, matakuliah, ruangan, dan periode terbaru)
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil data statistik dashboard admin

---

### `GET` - /api/dashboard/dosen
- Deskripsi: endpoint untuk mengambil data dashboard dosen (periode, kelas yg diajar, jadwal mengajar, presentasi mendatang, dan riwayat presentasi)
- Prasyarat Role: `DOSEN`
- Perlu token: perlu

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil data dashboard dosen

---

### `GET` - /api/dashboard/mahasiswa
- Deskripsi: endpoint untuk mengambil data dashboard mahasiswa (periode, kelas yg diambil, presentasi mendatang, riwayat presentasi, dan jumlah notif belum dibaca)
- Prasyarat Role: `MAHASISWA`
- Perlu token: perlu

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil data dashboard mahasiswa

---

## Ruangan
### `GET` - /api/ruangan/
- Deskripsi: endpoint untuk mengambil daftar semua ruangan yg terdaftar
- Prasyarat Role: `ADMIN | MAHASISWA | DOSEN`
- Perlu token: perlu

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil daftar ruangan

---

### `POST` - /api/ruangan/
- Deskripsi: endpoint untuk menambah ruangan baru
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
nama_ruangan | String | Ya
kapasitas_ruangan | int | Tidak

Response Status
1. 201 (success) - ruangan baru berhasil ditambahkan
2. 400 (error) - input tidak valid (nama_ruangan kosong/>50 karakter, atau kapasitas_ruangan bukan bilangan bulat > 0)
3. 409 (error) - nama_ruangan sudah terdaftar

---

### `PATCH` - /api/ruangan/:id_ruangan
- Deskripsi: endpoint untuk mengupdate nama atau kapasitas ruangan
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_ruangan | int | Ya

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
nama_ruangan | String | Tidak
kapasitas_ruangan | int | Tidak

Response Status
1. 200 (success) - data ruangan berhasil diupdate
2. 400 (error) - id_ruangan tidak valid, semua field kosong, atau format nama/kapasitas salah
3. 404 (error) - ruangan tidak ditemukan
4. 409 (error) - nama_ruangan baru bentrok dgn yg sudah terdaftar

---

### `DELETE` - /api/ruangan/:id_ruangan
- Deskripsi: endpoint untuk menghapus ruangan berdasarkan id_ruangan
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_ruangan | int | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - ruangan berhasil dihapus
2. 400 (error) - id_ruangan tidak valid
3. 404 (error) - ruangan tidak ditemukan
4. 409 (error) - ruangan masih dipakai oleh jadwal atau kelas

---

## Kelas
### `POST` - /api/kelas/
- Deskripsi: endpoint untuk membuat kelas baru pada periode akademik terbaru
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
kode_mk | String | Ya
nama_kelas | String | Ya
id_dosen | int | Ya
kuota | int | Ya
id_ruangan | int \| null | Tidak
deadlineKelompok | String (Date/ISO) \| null | Tidak

Response Status
1. 201 (success) - kelas baru berhasil dibuat
2. 400 (error) - input tidak valid (kosong, panjang melebihi batas, bukan angka bulat, kuota <= 0, atau format deadlineKelompok salah)
3. 404 (error) - kode_mk, id_dosen, atau id_ruangan tidak terdaftar
4. 409 (error) - belum ada periode akademik atau nama kelas sudah dipakai di periode ini

---

### `GET` - /api/kelas/
- Deskripsi: endpoint untuk mengambil daftar kelas sesuai role (admin semua, dosen yg diajar, mahasiswa yg diikuti)
- Prasyarat Role: `ADMIN | DOSEN | MAHASISWA`
- Perlu token: perlu

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil daftar kelas

---

### `PATCH` - /api/kelas/:id_kelas
- Deskripsi: endpoint untuk mengubah data kelas (admin bisa semua field, dosen cuma bisa ubah statusSlotKelompok & deadlineKelompok)
- Prasyarat Role: `ADMIN | DOSEN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_kelas | int | Ya

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
nama_kelas | String (khusus ADMIN) | Tidak
kuota | int (khusus ADMIN) | Tidak
id_dosen | int (khusus ADMIN) | Tidak
id_ruangan | int \| null (khusus ADMIN) | Tidak
deadlineKelompok | String (Date/ISO) \| null | Tidak
statusSlotKelompok | String (BUKA \| TUTUP) | Tidak

Response Status
1. 200 (success) - data kelas berhasil diupdate
2. 400 (error) - id_kelas/field tidak valid atau tidak ada field yg diubah
3. 403 (forbidden) - kelas bukan milik dosen ini atau dosen mencoba ubah field khusus admin
4. 404 (error) - id_kelas, id_dosen, atau id_ruangan tidak terdaftar
5. 409 (error) - kuota baru lebih kecil dari jumlah anggota saat ini atau nama kelas sudah dipakai di periode ini

---

### `DELETE` - /api/kelas/:id_kelas
- Deskripsi: endpoint untuk menghapus kelas berdasarkan id_kelas
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_kelas | int | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - kelas berhasil dihapus beserta data kelompok dan anggotanya
2. 400 (error) - id_kelas tidak valid
3. 404 (error) - id_kelas tidak terdaftar
4. 409 (error) - kelas masih punya kelompok dgn jadwal presentasi aktif atau masih terikat data lain

---

### `GET` - /api/kelas/tersedia
- Deskripsi: endpoint untuk mengambil daftar semua kelas dan jadwalnya di periode terbaru buat dipilih mahasiswa
- Prasyarat Role: `MAHASISWA`
- Perlu token: perlu

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil data periode dan daftar kelas tersedia
2. 409 (error) - belum ada periode akademik

---

### `PUT` - /api/kelas/saya
- Deskripsi: endpoint untuk mahasiswa menyimpan pilihan kelas semesternya sekaligus mengunci pilihan (cuma bisa sekali sampai dibuka admin)
- Prasyarat Role: `MAHASISWA`
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
id_kelas | Array<int> | Ya

Response Status
1. 200 (success) - pilihan kelas berhasil disimpan dan dikunci
2. 400 (error) - id_kelas bukan array integer valid atau ada duplikat
3. 404 (error) - ada id_kelas yg tidak terdaftar (atau data mahasiswa tidak ditemukan)
4. 409 (error) - pilihan sudah dikunci, periode belum ada, kelas di luar periode aktif, ambil 2 kelas di matkul yg sama, jadwal kuliah bentrok, kuota penuh, atau masih ada di kelompok kelas yg dilepas

---

### `POST` - /api/kelas/:id_kelas/anggota
- Deskripsi: endpoint untuk admin memasukkan satu atau banyak mahasiswa ke dalam suatu kelas
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_kelas | int | Ya

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
ids | Array<int> | Ya

Response Status
1. 200 (success) - proses selesai, mengembalikan daftar id yg berhasil ditambahkan (ditambahkan) dan yg gagal (gagal, misal tidak terdaftar/sudah di kelas lain/kuota penuh)
2. 400 (error) - id_kelas atau ids tidak valid
3. 404 (error) - id_kelas tidak terdaftar

---

### `GET` - /api/kelas/:id_kelas/anggota
- Deskripsi: endpoint untuk mengambil daftar mahasiswa yg terdaftar di suatu kelas
- Prasyarat Role: `ADMIN | DOSEN | MAHASISWA`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_kelas | int | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil daftar anggota kelas
2. 400 (error) - id_kelas tidak valid
3. 403 (forbidden) - dosen bukan pengampu kelas ini atau mahasiswa bukan anggota kelas ini
4. 404 (error) - id_kelas tidak terdaftar

---

### `DELETE` - /api/kelas/:id_kelas/anggota
- Deskripsi: endpoint untuk admin mengeluarkan satu atau banyak mahasiswa dari suatu kelas
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_kelas | int | Ya

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
ids | Array<int> | Ya

Response Status
1. 200 (success) - proses selesai, mengembalikan daftar id yg berhasil dikeluarkan (dihapus) dan yg gagal (gagal, misal masih di kelompok atau bukan anggota)
2. 400 (error) - id_kelas atau ids tidak valid
3. 404 (error) - id_kelas tidak terdaftar

---

## Jadwal
### `POST` - /api/jadwal/
- Deskripsi: endpoint untuk menambah jadwal mengajar mingguan pada suatu kelas (bisa kirim hari atau tanggal buat dikonversi ke hari)
- Prasyarat Role: `ADMIN | DOSEN`
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
id_kelas | int | Ya
id_ruangan | int | Ya
hari | String (SENIN \| SELASA \| RABU \| KAMIS \| JUMAT) | Kondisional (wajib jika tanggal kosong)
tanggal | String (YYYY-MM-DD, alternatif untuk hari) | Kondisional (wajib jika hari kosong)
jam_mulai | String (HH:MM) | Ya
jam_selesai | String (HH:MM) | Ya

Response Status
1. 201 (success) - jadwal mengajar berhasil ditambahkan
2. 400 (error) - input tidak valid (id_kelas/id_ruangan bukan int, hari di luar SENIN-JUMAT, jam bukan HH:MM, jam_mulai >= jam_selesai, atau jam di luar 07:00-20:00)
3. 403 (forbidden) - dosen mencoba menambah jadwal di kelas milik dosen lain
4. 404 (error) - id_kelas atau id_ruangan tidak terdaftar
5. 409 (error) - waktu bentrok dgn jadwal ruangan, kelas, atau jadwal mengajar dosen lain

---

### `GET` - /api/jadwal/
- Deskripsi: endpoint untuk mengambil daftar jadwal mengajar sesuai role (admin semua, dosen kelas yg diajar, mahasiswa kelas yg diikuti)
- Prasyarat Role: `ADMIN | DOSEN | MAHASISWA`
- Perlu token: perlu

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil daftar jadwal mengajar

---

### `DELETE` - /api/jadwal/:id_jadwal
- Deskripsi: endpoint untuk menghapus jadwal mengajar berdasarkan id_jadwal
- Prasyarat Role: `ADMIN | DOSEN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_jadwal | int | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - jadwal berhasil dihapus
2. 400 (error) - id_jadwal tidak valid
3. 403 (forbidden) - dosen mencoba menghapus jadwal kelas milik dosen lain
4. 404 (error) - id_jadwal tidak terdaftar
5. 409 (error) - jadwal masih terikat dgn kegiatan khusus dosen

---

### `GET` - /api/jadwal/kegiatan-khusus/opsi
- Deskripsi: endpoint untuk mengambil daftar opsi jadwal kelas dan jadwal ujian sebagai pilihan input kegiatan khusus dosen
- Prasyarat Role: `DOSEN`
- Perlu token: perlu

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil opsi jadwal kelas dan jadwal ujian

---

### `GET` - /api/jadwal/kegiatan-khusus
- Deskripsi: endpoint untuk mengambil daftar kegiatan khusus milik dosen yg sedang login
- Prasyarat Role: `DOSEN`
- Perlu token: perlu

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil daftar kegiatan khusus dosen

---

### `POST` - /api/jadwal/kegiatan-khusus
- Deskripsi: endpoint untuk menambah kegiatan khusus dosen (ambil alih kelas atau ngawas ujian)
- Prasyarat Role: `DOSEN`
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
jenis | String (AMBIL_ALIH_KELAS \| MENGAMBIL_ALIH_KELAS \| NGAWAS_UJIAN \| MENGAWASI_UJIAN) | Ya
id_jadwal | int (wajib untuk AMBIL_ALIH_KELAS / MENGAMBIL_ALIH_KELAS) | Kondisional
tanggal | String (YYYY-MM-DD, wajib untuk AMBIL_ALIH_KELAS / MENGAMBIL_ALIH_KELAS) | Kondisional
id_jadwal_ujian | int (wajib untuk NGAWAS_UJIAN / MENGAWASI_UJIAN) | Kondisional

Response Status
1. 201 (success) - kegiatan khusus berhasil ditambahkan
2. 400 (error) - jenis kegiatan tidak valid, id_jadwal/id_jadwal_ujian/tanggal tidak valid, atau tanggal tidak cocok dgn hari jadwal kelas
3. 404 (error) - jadwal kelas atau jadwal ujian tidak ditemukan
4. 409 (error) - waktu bentrok dgn jadwal mengajar, kegiatan khusus lain, atau jadwal presentasi dosen

---

### `DELETE` - /api/jadwal/kegiatan-khusus/:id_kegiatan
- Deskripsi: endpoint untuk menghapus kegiatan khusus milik dosen
- Prasyarat Role: `DOSEN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_kegiatan | int | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - kegiatan khusus berhasil dihapus
2. 400 (error) - id_kegiatan tidak valid
3. 403 (forbidden) - kegiatan khusus ini bukan milik dosen yg sedang login
4. 404 (error) - kegiatan khusus tidak ditemukan

---

### `GET` - /api/jadwal/timeline
- Deskripsi: endpoint untuk mengambil jadwal mingguan (kuliah, ujian, presentasi, kegiatan khusus, hari libur) plus overlay konflikSlots kalau id_kelompok dikasih
- Prasyarat Role: `DOSEN | MAHASISWA`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
weekStart | String (YYYY-MM-DD) | Tidak
id_kelompok | int | Tidak

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil data timeline mingguan
2. 409 (error) - belum ada periode akademik

---

## Kelompok
### `GET` - /api/kelompok/
- Deskripsi: endpoint untuk mengambil detail kelas, daftar kelompok (beserta anggota & jadwal presentasi), dan daftar anggota kelasnya
- Prasyarat Role: `ADMIN | DOSEN | MAHASISWA`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_kelas | int | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil daftar kelompok dan anggota kelas
2. 400 (error) - id_kelas tidak valid
3. 403 (forbidden) - dosen bukan pengampu kelas ini atau mahasiswa bukan anggota kelas ini
4. 404 (error) - kelas tidak ditemukan

---

### `POST` - /api/kelompok/generate
- Deskripsi: endpoint untuk dosen meng-generate slot kelompok secara otomatis sekaligus membagi kuotanya
- Prasyarat Role: `DOSEN`
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
id_kelas | int | Ya
jumlah_kelompok | int | Ya
replace | boolean | Tidak

Response Status
1. 201 (success) - slot kelompok berhasil di-generate
2. 400 (error) - id_kelas tidak valid atau jumlah_kelompok di luar rentang 1-50
3. 403 (forbidden) - kelas bukan milik dosen ini
4. 404 (error) - kelas tidak ditemukan
5. 409 (error) - kelas sudah punya kelompok (dan replace tidak true) atau sudah ada jadwal presentasi aktif

---

### `POST` - /api/kelompok/
- Deskripsi: endpoint untuk dosen menambah satu kelompok custom secara manual di kelasnya
- Prasyarat Role: `DOSEN`
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
id_kelas | int | Ya
nama_kelompok | String | Ya
kuota_kelompok | int | Tidak

Response Status
1. 201 (success) - kelompok baru berhasil dibuat
2. 400 (error) - input tidak valid (id_kelas tidak valid, nama_kelompok kosong/>50 karakter, atau kuota_kelompok <= 0)
3. 403 (forbidden) - kelas bukan milik dosen ini
4. 404 (error) - kelas tidak ditemukan
5. 409 (error) - nama kelompok sudah ada di kelas ini

---

### `PATCH` - /api/kelompok/:id_kelompok
- Deskripsi: endpoint untuk dosen mengupdate nama atau kuota suatu kelompok
- Prasyarat Role: `DOSEN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_kelompok | int | Ya

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
nama_kelompok | String | Tidak
kuota_kelompok | int | Tidak

Response Status
1. 200 (success) - data kelompok berhasil diupdate
2. 400 (error) - id_kelompok tidak valid, nama/kuota tidak valid, kuota < jumlah anggota saat ini, atau tidak ada perubahan
3. 403 (forbidden) - kelas bukan milik dosen ini
4. 404 (error) - kelompok tidak ditemukan
5. 409 (error) - nama kelompok sudah dipakai di kelas ini

---

### `DELETE` - /api/kelompok/:id_kelompok
- Deskripsi: endpoint untuk dosen menghapus kelompok (selama belum ada jadwal presentasi)
- Prasyarat Role: `DOSEN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_kelompok | int | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - kelompok berhasil dihapus
2. 400 (error) - id_kelompok tidak valid
3. 403 (forbidden) - kelas bukan milik dosen ini
4. 404 (error) - kelompok tidak ditemukan
5. 409 (error) - kelompok masih memiliki jadwal presentasi aktif

---

### `POST` - /api/kelompok/:id_kelompok/gabung
- Deskripsi: endpoint untuk mahasiswa bergabung atau pindah ke kelompok tertentu selama slot masih terbuka
- Prasyarat Role: `MAHASISWA`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_kelompok | int | Ya

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
konfirmasi | boolean | Tidak

Response Status
1. 200 (success) - berhasil bergabung atau berpindah ke kelompok
2. 400 (error) - id_kelompok tidak valid
3. 403 (error) - mahasiswa bukan anggota kelas ini atau slot kelompok sudah dikunci/melewati deadline
4. 404 (error) - kelompok tidak ditemukan
5. 409 (error / confirm_needed) - sudah di kelompok ini, kuota penuh, atau sudah terdaftar di kelompok lain sehingga butuh konfirmasi: true untuk pindah

---

### `DELETE` - /api/kelompok/:id_kelompok/keluar
- Deskripsi: endpoint untuk mahasiswa keluar dari kelompok selama slot kelompok masih terbuka
- Prasyarat Role: `MAHASISWA`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_kelompok | int | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil keluar dari kelompok
2. 400 (error) - id_kelompok tidak valid
3. 403 (forbidden) - slot kelompok sudah dikunci
4. 404 (error) - kelompok tidak ditemukan atau mahasiswa bukan anggota kelompok ini

---

### `POST` - /api/kelompok/:id_kelompok/anggota
- Deskripsi: endpoint untuk dosen memasukkan atau memindahkan mahasiswa ke slot kelompok (bisa replace anggota jika penuh)
- Prasyarat Role: `DOSEN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_kelompok | int | Ya

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
id_mahasiswa | int | Ya
replace_id_mahasiswa | int \| null | Tidak
replace_last | boolean | Tidak

Response Status
1. 200 (success) - mahasiswa berhasil dimasukkan ke kelompok
2. 400 (error) - id_kelompok atau id_mahasiswa bukan angka bulat
3. 403 (error) - kelas bukan milik dosen ini
4. 404 (error) - kelompok tidak ditemukan atau mahasiswa bukan anggota kelas ini
5. 409 (error) - mahasiswa sudah di kelompok ini atau slot kelompok penuh tanpa target yg diganti

---

### `DELETE` - /api/kelompok/:id_kelompok/anggota/:id_mahasiswa
- Deskripsi: endpoint untuk dosen mengeluarkan mahasiswa dari suatu kelompok
- Prasyarat Role: `DOSEN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_kelompok | int | Ya
id_mahasiswa | int | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - mahasiswa berhasil dikeluarkan dari kelompok
2. 400 (error) - parameter id_kelompok atau id_mahasiswa tidak valid
3. 403 (forbidden) - kelas bukan milik dosen ini
4. 404 (error) - kelompok tidak ditemukan atau mahasiswa bukan anggota kelompok ini

---

## Presentasi
### `GET` - /api/presentasi/cek-konflik
- Deskripsi: endpoint untuk mengecek kelayakan dan potensi bentrok jadwal presentasi sebelum disimpan (ruangan, dosen, & mahasiswa)
- Prasyarat Role: `DOSEN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_kelompok | int | Ya
id_ruangan | int | Ya
tanggal | String (YYYY-MM-DD) | Ya
jam_mulai | String (HH:MM) | Ya
jam_selesai | String (HH:MM) | Ya
ignoreIdJadwalP | int | Tidak

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengecek konflik, mengembalikan valid, blockReasons, dosenKonflik, dan mahasiswaBentrok
2. 400 (error) - id_kelompok atau id_ruangan bukan angka

---

### `GET` - /api/presentasi/
- Deskripsi: endpoint untuk mengambil daftar jadwal presentasi sesuai role (admin semua, dosen kelas yg diajar, mahasiswa kelompok yg diikuti)
- Prasyarat Role: `ADMIN | DOSEN | MAHASISWA`
- Perlu token: perlu

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil daftar jadwal presentasi

---

### `POST` - /api/presentasi/
- Deskripsi: endpoint untuk dosen menjadwalkan presentasi kelompok dan mengirim notifikasi otomatis ke seluruh anggotanya
- Prasyarat Role: `DOSEN`
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
id_kelompok | int | Ya
id_ruangan | int | Ya
tanggal | String (YYYY-MM-DD) | Ya
jam_mulai | String (HH:MM) | Ya
jam_selesai | String (HH:MM) | Ya
catatan | String | Tidak

Response Status
1. 201 (success) - jadwal presentasi berhasil dibuat dan notifikasi dikirim ke anggota kelompok
2. 400 (error) - id_kelompok atau id_ruangan bukan angka bulat
3. 409 (error) - gagal validasi penjadwalan/bentrok (blockReasons, misal slot belum dikunci, hari libur/weekend, di luar UTS-UAS, atau ruangan bentrok)

---

### `PATCH` - /api/presentasi/:id_jadwalP
- Deskripsi: endpoint untuk dosen mengubah jadwal presentasi sekaligus mengirim notifikasi perubahan ke anggota kelompok
- Prasyarat Role: `DOSEN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_jadwalP | int | Ya

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
tanggal | String (YYYY-MM-DD) | Tidak
jam_mulai | String (HH:MM) | Tidak
jam_selesai | String (HH:MM) | Tidak
id_ruangan | int | Tidak
catatan | String \| null | Tidak

Response Status
1. 200 (success) - jadwal presentasi berhasil diubah dan notifikasi dikirim
2. 400 (error) - id_jadwalP tidak valid
3. 403 (forbidden) - jadwal presentasi bukan milik dosen ini
4. 404 (error) - jadwal presentasi tidak ditemukan
5. 409 (error) - perubahan jadwal bentrok atau melanggar aturan penjadwalan (blockReasons)

---

### `DELETE` - /api/presentasi/:id_jadwalP
- Deskripsi: endpoint untuk dosen membatalkan jadwal presentasi dan mengirim notifikasi pembatalan ke anggota kelompok
- Prasyarat Role: `DOSEN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_jadwalP | int | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - jadwal presentasi berhasil dibatalkan dan notifikasi dikirim
2. 400 (error) - id_jadwalP tidak valid
3. 403 (forbidden) - jadwal presentasi bukan milik dosen ini
4. 404 (error) - jadwal presentasi tidak ditemukan

---

## Notifikasi
### `GET` - /api/notifikasi/
- Deskripsi: endpoint untuk mengambil daftar notifikasi mahasiswa atau pengingat presentasi dosen beserta jumlah yg belum dibaca (unreadCount)
- Prasyarat Role: `MAHASISWA | DOSEN`
- Perlu token: perlu

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil daftar notifikasi dan unreadCount

---

### `PATCH` - /api/notifikasi/baca
- Deskripsi: endpoint untuk menandai semua notifikasi (atau sebagian sesuai ids) sebagai sudah dibaca
- Prasyarat Role: `MAHASISWA | DOSEN`
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
ids | Array<int> | Tidak

Response Status
1. 200 (success) - notifikasi berhasil ditandai sudah dibaca dan mengembalikan unreadCount terbaru

---

### `PATCH` - /api/notifikasi/:id_notifikasi/baca
- Deskripsi: endpoint untuk mahasiswa menandai satu notifikasi spesifik sebagai sudah dibaca
- Prasyarat Role: `MAHASISWA`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_notifikasi | int | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - notifikasi berhasil ditandai sudah dibaca dan mengembalikan unreadCount terbaru
2. 400 (error) - id_notifikasi tidak valid
3. 404 (error) - notifikasi tidak ditemukan atau bukan milik mahasiswa tersebut

---

## Akademik
### `GET` - /api/akademik/periode
- Deskripsi: endpoint untuk mengambil daftar semua periode akademik
- Prasyarat Role: `ADMIN | DOSEN | MAHASISWA`
- Perlu token: perlu

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil daftar periode akademik

---

### `POST` - /api/akademik/periode
- Deskripsi: endpoint untuk menambah periode akademik baru
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
tahun_ajaran | String (YYYY/YYYY) | Ya
semester | String (GANJIL \| GENAP) | Ya
tgl_mulai_uts | String (YYYY-MM-DD) | Ya
tgl_selesai_uas | String (YYYY-MM-DD) | Ya

Response Status
1. 201 (success) - periode akademik berhasil ditambahkan
2. 400 (error) - format tahun_ajaran, semester, atau rentang tanggal UTS-UAS tidak valid
3. 409 (error) - periode akademik sudah terdaftar

---

### `PATCH` - /api/akademik/periode/:id_periode
- Deskripsi: endpoint untuk mengupdate data periode akademik berdasarkan id_periode
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_periode | int | Ya

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
tahun_ajaran | String (YYYY/YYYY) | Tidak
semester | String (GANJIL \| GENAP) | Tidak
tgl_mulai_uts | String (YYYY-MM-DD) | Tidak
tgl_selesai_uas | String (YYYY-MM-DD) | Tidak

Response Status
1. 200 (success) - periode akademik berhasil diupdate
2. 400 (error) - id_periode atau format field yg diubah tidak valid
3. 404 (error) - periode akademik tidak ditemukan
4. 409 (error) - periode akademik bentrok/duplikat dgn data lain

---

### `GET` - /api/akademik/ujian
- Deskripsi: endpoint untuk mengambil daftar jadwal ujian (bisa difilter berdasarkan kode_mk dan jenis)
- Prasyarat Role: `ADMIN | DOSEN | MAHASISWA`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
kode_mk | String | Tidak
jenis | String (UTS \| UAS) | Tidak

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil daftar jadwal ujian

---

### `POST` - /api/akademik/ujian
- Deskripsi: endpoint untuk menambah jadwal ujian baru (UTS/UAS)
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
kode_mk | String | Ya
jenis | String (UTS \| UAS) | Ya
tanggal | String (YYYY-MM-DD) | Ya
jam_mulai | String (HH:MM) | Ya
jam_selesai | String (HH:MM) | Ya
id_ruangan | int | Ya

Response Status
1. 201 (success) - jadwal ujian berhasil dibuat
2. 400 (error) - input tidak valid (kode_mk/jenis/tanggal/jam/id_ruangan salah atau di luar 07:00-20:00)
3. 404 (error) - kode_mk atau id_ruangan tidak terdaftar
4. 409 (error) - ruangan sudah dipakai ujian/presentasi lain atau jadwal ujian duplikat

---

### `DELETE` - /api/akademik/ujian/:id_jadwal_ujian
- Deskripsi: endpoint untuk menghapus jadwal ujian berdasarkan id_jadwal_ujian
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
id_jadwal_ujian | int | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - jadwal ujian berhasil dihapus
2. 400 (error) - id_jadwal_ujian tidak valid
3. 404 (error) - jadwal ujian tidak ditemukan

---

### `GET` - /api/akademik/libur
- Deskripsi: endpoint untuk mengambil daftar semua tanggal hari libur
- Prasyarat Role: `ADMIN | DOSEN | MAHASISWA`
- Perlu token: perlu

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil daftar hari libur

---

### `POST` - /api/akademik/libur
- Deskripsi: endpoint untuk menambah tanggal hari libur baru
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
tanggal | String (YYYY-MM-DD) | Ya
keterangan | String | Ya

Response Status
1. 201 (success) - hari libur berhasil ditambahkan
2. 400 (error) - format tanggal salah atau keterangan kosong/>100 karakter
3. 409 (error) - tanggal libur sudah terdaftar

---

### `DELETE` - /api/akademik/libur/:tanggal
- Deskripsi: endpoint untuk menghapus hari libur berdasarkan tanggal
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
tanggal | String (YYYY-MM-DD) | Ya

Request Body - Tidak ada

Response Status
1. 200 (success) - hari libur berhasil dihapus
2. 400 (error) - format tanggal tidak valid
3. 404 (error) - hari libur tidak ditemukan

---

### `GET` - /api/akademik/tugas-besar
- Deskripsi: endpoint untuk mengambil daftar tugas besar pada periode akademik terbaru
- Prasyarat Role: `ADMIN | DOSEN | MAHASISWA`
- Perlu token: perlu

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil daftar tugas besar (atau array kosong jika belum ada periode)

---

### `PUT` - /api/akademik/tugas-besar
- Deskripsi: endpoint untuk membuat atau mengupdate judul tugas besar suatu matakuliah pada periode terbaru
- Prasyarat Role: `ADMIN | DOSEN`
- Perlu token: perlu

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
kode_mk | String | Ya
judul | String \| null | Tidak

Response Status
1. 200 (success) - data tugas besar berhasil disimpan/diupdate
2. 400 (error) - kode_mk kosong atau judul > 120 karakter
3. 404 (error) - kode_mk tidak terdaftar
4. 409 (error) - belum ada periode akademik

---

## Import
### `GET` - /api/import/templates
- Deskripsi: endpoint untuk mengambil definisi kolom wajib/opsional dan contoh isi untuk semua kategori import
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengambil daftar template import

---

### `GET` - /api/import/template/:kategori
- Deskripsi: endpoint untuk mengunduh file template import sesuai kategori dalam format .xlsx (default) atau .csv
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
kategori (path) | String (dosen \| mahasiswa \| ruangan \| matakuliah \| kelas \| jadwal \| ujian) | Ya
format (query) | String (xlsx \| csv) | Tidak

Request Body - Tidak ada

Response Status
1. 200 (success) - berhasil mengunduh file template
2. 400 (error) - kategori import tidak dikenal

---

### `POST` - /api/import/:kategori
- Deskripsi: endpoint untuk mengimpor data massal dari file .xlsx/.xls/.csv sesuai kategori ke database
- Prasyarat Role: `ADMIN`
- Perlu token: perlu

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
kategori | String (dosen \| mahasiswa \| ruangan \| matakuliah \| kelas \| jadwal \| ujian) | Ya

Request Body (multipart/form-data)
Field | Tipe | Wajib
| --- | --- | --- |
file | File (.xlsx \| .xls \| .csv, maks 10 MB) | Ya

Response Status
1. 201 (success) - data berhasil diimpor ke database beserta jumlah baris yg masuk
2. 400 (error) - kategori tidak dikenal, file tidak valid/kosong/>10 MB, kolom wajib kurang, atau ada error validasi isi baris (details)
3. 409 (error) - ada duplikasi data dgn database atau prasyarat periode/dosen belum ada

---

## Health Check
### `GET` - /health
- Deskripsi: endpoint sederhana untuk cek server hidup atau tidak
- Prasyarat Role: tidak ada
- Perlu token: tidak

Request Body - Tidak ada

Response Status
1. 200 (ok) - server berjalan normal ({ status: "ok" })

---

### `GET` - /health/db
- Deskripsi: endpoint untuk cek status koneksi ke database
- Prasyarat Role: tidak ada
- Perlu token: tidak

Request Body - Tidak ada

Response Status
1. 200 (ok) - koneksi database aman ({ status: "ok", database: "connected" })
2. 500 (error) - koneksi database gagal/terputus
