import { ambilUser } from "./guard.js";
import { setupNotifikasi } from "./notifikasi-ui.js";

const SEMESTER = { GANJIL: "Ganjil", GENAP: "Genap" };
const user = await ambilUser("MAHASISWA");
await setupNotifikasi("notifikasi"); // pasang notif di navbar

const username = document.getElementById("userName");
const NPM = document.getElementById("userNPM");
const email = document.getElementById("userEmail");
const periode = document.getElementById("periode");
const subPeriode = document.getElementById("subPeriode");

const daftarKelasEl = document.querySelector(".daftar_kelas");
const daftarPresentasiEl = document.querySelector(".daftar_presentasi");
const listCardsRiwayatEl = document.querySelector(".daftar_riwayat .list_cards");

NPM.textContent = `NPM: ${user.mahasiswa.NPM}`;
username.textContent = user.nama;
email.textContent = user.email;

// bikin card buat kelas yg diikuti mahasiswa
function createClassCard(kelas) {
    const card = document.createElement("div");
    card.className = "class_card";

    const classNameEl = document.createElement("div");
    classNameEl.className = "class_name";
    classNameEl.textContent = `${kelas.kode_mk} ${kelas.mataKuliah.nama_mk} - Kelas ${kelas.nama_kelas}`;

    const classCodeEl = document.createElement("div");
    classCodeEl.className = "class_code";
    classCodeEl.textContent = kelas.nama_kelas;

    card.append(classNameEl, classCodeEl);
    return card;
}

// bikin card buat presentasi mendatang 
function createPresentationCard(item) {
    const card = document.createElement("div");
    card.className = "presentation_card";

    const topEl = document.createElement("div");
    topEl.className = "top";

    const dateEl = document.createElement("div");
    dateEl.className = "presentation_date";
    dateEl.textContent = item.tanggal;

    const timeEl = document.createElement("div");
    timeEl.className = "presentation_time";
    timeEl.textContent = `${item.jam_mulai} - ${item.jam_selesai}`;

    const roomEl = document.createElement("div");
    roomEl.className = "presentation_room";
    roomEl.textContent = item.nama_ruangan;

    topEl.append(dateEl, timeEl, roomEl);

    const matkulEl = document.createElement("div");
    matkulEl.className = "matkul";
    matkulEl.textContent = `${item.kode_mk} ${item.nama_mk} - Kelas ${item.nama_kelas}`;

    const groupEl = document.createElement("div");
    groupEl.className = "presentation_group";
    groupEl.textContent = item.nama_kelompok;

    card.append(topEl, matkulEl, groupEl);
    return card;
}

// bikin card buat riwayat presentasi
function createRiwayatCard(item) {
    const card = document.createElement("div");
    card.className = "riwayat_card";

    const tanggalCardEl = document.createElement("div");
    tanggalCardEl.className = "tanggal_card";

    const hariEl = document.createElement("div");
    hariEl.className = "hari";
    hariEl.textContent = item.tanggal;

    const jamEl = document.createElement("div");
    jamEl.className = "jam";
    jamEl.textContent = `${item.jam_mulai} - ${item.jam_selesai}`;

    tanggalCardEl.append(hariEl, jamEl);

    const matkulCardEl = document.createElement("div");
    matkulCardEl.className = "matkul_card";
    matkulCardEl.textContent = `${item.kode_mk} ${item.nama_mk} - Kelas ${item.nama_kelas}`;

    const kelompokCardEl = document.createElement("div");
    kelompokCardEl.className = "kelompok_card";
    kelompokCardEl.textContent = item.nama_kelompok;

    const ruanganCardEl = document.createElement("div");
    ruanganCardEl.className = "ruangan_card";
    ruanganCardEl.textContent = item.nama_ruangan;

    const statusCardEl = document.createElement("div");
    statusCardEl.className = "status_card";
    statusCardEl.textContent = "Selesai";

    card.append(tanggalCardEl, matkulCardEl, kelompokCardEl, ruanganCardEl, statusCardEl);
    return card;
}

// helper buat render semua jenis kartu & fallback messagenya kalau datanya masih kosong
function renderList(container, items, createFn, emptyMessage) {
    if (!container) return;
    container.replaceChildren();
    if (!Array.isArray(items) || items.length === 0) {
        const emptyEl = document.createElement("p");
        emptyEl.className = "empty_state";
        emptyEl.style.color = "var(--muted)";
        emptyEl.style.fontSize = "13px";
        emptyEl.textContent = emptyMessage;
        container.appendChild(emptyEl);
        return;
    }
    const fragment = document.createDocumentFragment();
    items.forEach((item) => fragment.appendChild(createFn(item)));
    container.appendChild(fragment);
}

// ambil semua data untuk dashboard mahasiswa, lalu build pagenya dengan isi data
try {
    const res = await fetch("/api/dashboard/mahasiswa");
    if (res.status === 401) { location.replace("/login.html"); throw new Error("401"); }
    if (!res.ok) throw new Error("gagal");

    const { data } = await res.json();
    const periodeLabel = data.periode ? `${SEMESTER[data.periode.semester]} ${data.periode.tahun_ajaran}` : "-";
    periode.textContent = periodeLabel;
    if (subPeriode) subPeriode.textContent = periodeLabel;

    renderList(daftarKelasEl, data.kelas, createClassCard, "Belum ada kelas yang diikuti.");
    renderList(daftarPresentasiEl, data.presentasiMendatang, createPresentationCard, "Belum ada jadwal pengingat presentasi.");
    renderList(listCardsRiwayatEl, data.riwayatPresentasi, createRiwayatCard, "Belum ada riwayat presentasi.");
} catch {
    document.getElementById("dashError").hidden = false;
}

// untuk tombol logout
document.getElementById("logout").addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    location.replace("/login.html");
});
