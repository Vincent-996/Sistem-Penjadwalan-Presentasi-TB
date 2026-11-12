# Dokumentasi API Backend

## Authentication
### `POST` - /api/auth/login
- Deskripsi: endpoint untuk melakukan request login dengan akun yang sudah sebelumnya terdaftar.
- Prasyarat role: tidak ada
- Perlu token: tidak perlu, endpoint akan generate token yang disimpan pada cookie jika respon sukses

Request Body

Field | Tipe | Wajib
| --- | --- | --- |
email | String | Ya
password | String | Ya

Response Status
1. 200 (success) - Berhasil login - Keluaran berupa `{ status:"success", role:"ADMIN", "DOSEN", "MAHASISWA" }`
2. 400 (error) - Email & Password harus diisi
3. 401 (error) - Email / Password salah atau tidak terdaftar
4. 500 (error) - internal error, .env belum di konfigurasi untuk JWT secret token & durasi session

---

### `POST` - /api/auth/logout
- Deskripsi: endpoint untuk melakukan logout dari akun yang sudah logged in
- Prasyarat role: tidak ada
- Perlu token: tidak. logout juga akan menghapus cookie token yang tersimpan dalam browser.

Request Body - Tidak ada

Response Status
1. 200 (success) - Berhasil login - Keluaran berupa `{ status:"success", message:"Berhasil logout" }`

---

### `POST` - /api/auth/change-password
- Deskripsi: endpoint untuk melakukan request change password dengan akun yang sudah sebelumnya terdaftar.
- Prasyarat role: tidak ada
- Perlu token: perlu. handler `authenticate` akan dipanggil untuk memastikan user telah login dengan token yang valid sebelum melakukan request

Request Body

Field | Tipe | Wajib
| --- | --- | --- |
oldPass | String | Ya
newPass | String | Ya

Response Status
1. 200 (success) - Berhasil mengganti password - Keluaran berupa `{ status:"success", message:"password berhasil diubah" }`
2. 400 (error) - Berupa response untuk request yang cacat, bisa berupa
    - field oldPass/newPass yang tidak diisi
    - newPass masih sama dengan oldPass atau berukuran kurang dari 8 karakter
3. 401 (error) - Berupa kegagalan proses yang dapat terjadi karena
    - oldPass tidak sama dengan password yang terdaftar pada user
    - user tidak ditemukan --> request berasal dari token yang masih hidup namun user sudah didelete dari database

---

## Matakuliah
### `GET` - /api/matakuliah/
- Deskripsi: endpoint untuk mengambil data matakuliah. tambahan ?search= untuk menampilkan matakuliah dengan keyword spesifik
- Prasyarat Role: `ADMIN | MAHASISWA | DOSEN`
- Perlu token: perlu. handler `authenticate` akan dipanggil dan `requireRole` akan mengecek role

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
search | String | Tidak

Response Status
1. 200 (success) - Berhasil mengembalikan data matakuliah - Keluaran berupa `{ status: "success", data: data }`

---

### `GET` - /api/matakuliah/kode_mk
- Deskripsi: endpoint untuk mengambil satu entry matakuliah spesifik dari kode_mk
- Prasyarat Role: `ADMIN | MAHASISWA | DOSEN`
- Perlu token: perlu. handler `authenticate` akan dipanggil dan `requireRole` akan mengecek role

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
kode_mk | String | Ya

Response Status
1. 200 (success) - Berhasil menemukan dan mengembalikan data matakuliah - Keluaran berupa `{ status: "success", data: data }`
2. 404 (error) - Gagal menemukan entry matakuliah dengan kode_mk yang diberikan

### `POST` - /api/matakuliah/
- Deskripsi: endpoint untuk memasukkan entry baru matakuliah
- Prasyarat Role: `ADMIN`
- Perlu token: perlu. handler `authenticate` akan dipanggil dan `requireRole` akan mengecek role

Request Body
Field | Tipe | Wajib
| --- | --- | --- |
kode_mk | String | Ya
nama_mk | String | Ya
sks | int | Ya

Response Status
1. 201 (success) - Berhasil memasukkan entry baru ke dalam data matakuliah - Keluaran berupa `{ status: "success", message: "data berhasil dimasukkan ke database" }`
2. 400 (error) - Cacat pada request body, bisa berupa
    - kode_mk/nama_mk/sks yang kosong
    - sks yang tidak bertipe integer, atau tidak > 0
    - kode_mk/nama_mk yang kosong atau berisi spasi saja
    - kode_mk memiliki panjang > 10 atau nama_mk memiliki panjang > 100 karakter
3. 409 (error) - kode_mk yang diberikan sudah terdaftar sebelumnya pada data matakuliah

### `PATCH` - /api/matakuliah/kode_mk
- Deskripsi: endpoint untuk melakukan update pada salah satu data matakuliah
- Prasyarat Role: `ADMIN`
- Perlu token: perlu. handler `authenticate` akan dipanggil dan `requireRole` akan mengecek role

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
1. 200 (success) - Berhasil mengupdate data salah satu entry matakuliah - Keluaran berupa `{ status: "success", data: data }`
2. 400 (error) - Cacat pada request body, bisa berupa
    - kedua nama_mk dan sks tidak berisi apapun. Minimal salah satu field wajib diisi
    - nama_mk berisi spasi saja, atau karakternya > 100 
    - sks tidak berupa integer, atau <= 0
3. 404 (error) - Tidak dapat menemukan matakuliah dengan kode_mk yang diberikan

### `DELETE` - /api/matakuliah/kode_mk
- Deskripsi: endpoint untuk melakukan penghapusan data pada salah satu data matakuliah berdasarkan pada kode_mk
- Prasyarat Role: `ADMIN`
- Perlu token: perlu. handler `authenticate` akan dipanggil dan `requireRole` akan mengecek role

Request Params
Field | Tipe | Wajib
| --- | --- | --- |
kode_mk | String | Ya

Response Status
1. 200 (success) - Berhasil menghapus data matakuliah - Keluaran berupa `{ status: "success", message: "matakuliah berhasil dihapus" }`
2. 404 (error) - Tidak dapat menemukan matakuliah dengan kode_mk yang diberikan