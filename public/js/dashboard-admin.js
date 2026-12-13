import { ambilUser } from "./guard.js";
import { identifyCSV } from "./import-csv.js";
const SEMESTER = { GANJIL: "Ganjil", GENAP: "Genap" };
const user = await ambilUser("ADMIN");

const username = document.getElementById("userName");
const email = document.getElementById("userEmail");
const dosen = document.getElementById("jumlahDosen");
const mahasiswa = document.getElementById("jumlahMahasiswa");
const matkul = document.getElementById("jumlahMatakuliah");
const ruangan = document.getElementById("jumlahRuangan");
const periode = document.getElementById("periode");

const logoutBtn = document.getElementById("logout");

username.textContent = user.nama;
email.textContent = user.email;

// fetch statistik dan informasi dashboard admin
try {
    const res = await fetch("/api/dashboard/admin");

    if (res.status === 401) { // unauthorized (blm login atau sesi expired)
        location.replace("/login.html");
        throw new Error("401");
    }
    if (!res.ok) throw new Error("gagal");

    const { data } = await res.json();

    dosen.textContent = data.dosen.toLocaleString("id-ID");
    mahasiswa.textContent = data.mahasiswa.toLocaleString("id-ID");
    matkul.textContent = data.matakuliah.toLocaleString("id-ID");
    ruangan.textContent = data.ruangan.toLocaleString("id-ID");
    periode.textContent = data.periode ? `${SEMESTER[data.periode.semester]} ${data.periode.tahun_ajaran}` : "-";
} catch {
    document.getElementById("dashError").hidden = false;
}

// untuk tombol logout
logoutBtn.addEventListener("click", async() => {
    await fetch("/api/auth/logout", { method: "POST" });
    location.replace("/login.html");
});

document.getElementById("importBtn").addEventListener("click", identifyCSV);