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



