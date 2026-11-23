import { ambilUser } from "./guard.js";

const SEMESTER = { GANJIL: "Ganjil", GENAP: "Genap" };
const user = await ambilUser("DOSEN");

const username = document.getElementById("userName");
const NIP = document.getElementById("userNIP");
const email = document.getElementById("userEmail");
const periode = document.getElementById("periode");

const logoutBtn = document.getElementById("logout");

NIP.textContent = user.dosen.NIP;
username.textContent = user.nama;
email.textContent = user.email;

try {
    const res = await fetch("/api/dashboard");

    if (res.status === 401) {
        location.replace("/login.html");
        throw new Error("401");
    }
    if (!res.ok) throw new Error("gagal");

    const { data } = await res.json();

    periode.textContent = data.periode ? `${SEMESTER[data.periode.semester]} ${data.periode.tahun_ajaran}` : "-";
} catch {
    document.getElementById("dashError").hidden = false;
}

logoutBtn.addEventListener("click", async() => {
    await fetch("/api/auth/logout", { method: "POST" });
    location.replace("/login.html");
});