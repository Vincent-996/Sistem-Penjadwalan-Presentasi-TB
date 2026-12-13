// guard halaman untuk cek sesi login & role sebelum script halaman jalan
export async function ambilUser(role) {
    const res = await fetch("/api/auth/me");

    if (!res.ok) { 
        location.replace("/login.html"); 
        throw new Error("401"); 
    }
    const { user } = await res.json();

    if (user.perlu_ganti_password) { // wajib ganti password sementara dulu sblm lanjut
        location.replace("/change-password.html"); 
        throw new Error("pw"); 
    }

    // mahasiswa yg blm pilih kelas diarahkan ke jadwal.html dulu
    if (user.role === "MAHASISWA" && user.mahasiswa && !user.mahasiswa.sudah_pilih_kelas
        && !location.pathname.endsWith("jadwal.html")) {
        location.replace("/Mahasiswa/jadwal.html");
        throw new Error("kelas");
    }

    if (role && user.role !== role) { // tolak akses kalau rolenya gak sesuai
        location.replace("/"); throw new Error("role"); 
    }

    return user;
}