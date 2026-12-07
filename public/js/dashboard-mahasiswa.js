import { ambilUser } from "./guard.js";

const SEMESTER = { GANJIL: "Ganjil", GENAP: "Genap" };
const user = await ambilUser("MAHASISWA");

const username = document.getElementById("userName");
const NPM = document.getElementById("userNPM");
const email = document.getElementById("userEmail");
const periode = document.getElementById("periode");

const logoutBtn = document.getElementById("logout");

NPM.textContent = user.mahasiswa.NPM;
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

// 1. DATA PLACEHOLDER
const PLACEHOLDER_KELAS_DIIKUTI = [
    {
        kodeMatkul: "AIF233102",
        namaMatkul: "Rekayasa Perangkat Lunak",
        kelas: "A",
    },
    {
        kodeMatkul: "AIF233102",
        namaMatkul: "Rekayasa Perangkat Lunak",
        kelas: "B",
    },
];

const PLACEHOLDER_PENGINGAT_PRESENTASI = [
    {
        tanggal: "Senin, 12 Juni 2023",
        jam: "09:00 - 10:00",
        ruangan: "Ruang 101",
        kodeMatkul: "AIF233102",
        namaMatkul: "Rekayasa Perangkat Lunak",
        kelas: "A",
        kelompok: "Kelompok 1",
    },
    {
        tanggal: "Rabu, 14 Juni 2023",
        jam: "13:00 - 14:30",
        ruangan: "Ruang 204",
        kodeMatkul: "AIF233102",
        namaMatkul: "Rekayasa Perangkat Lunak",
        kelas: "B",
        kelompok: "Kelompok 3",
    },
];

// Reuse data placeholder pengingat presentasi lalu tambahkan field `status`
const PLACEHOLDER_RIWAYAT_PRESENTASI = PLACEHOLDER_PENGINGAT_PRESENTASI.map(
    (item) => ({
        ...item,
        status: "Selesai",
    })
);

// 2. REFERENSI ELEMEN DOM
const daftarKelasEl = document.querySelector(".daftar_kelas");
const daftarPresentasiEl = document.querySelector(".daftar_presentasi");
const listCardsRiwayatEl = document.querySelector(".daftar_riwayat .list_cards");

// 3. FUNGSI CREATE ELEMENT
//Elemen untuk membuat card kelas diikuti
function createClassCard(kelas) {
    const card = document.createElement("div");
    card.className = "class_card";

    const classNameEl = document.createElement("div");
    classNameEl.className = "class_name";
    classNameEl.textContent = `${kelas.kodeMatkul} ${kelas.namaMatkul} - Kelas ${kelas.kelas}`;

    const classCodeEl = document.createElement("div");
    classCodeEl.className = "class_code";
    classCodeEl.textContent = kelas.kelas;

    card.append(classNameEl, classCodeEl);
    return card;
}

//Elemen untuk membuat card pengingat presentasi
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
    timeEl.textContent = item.jam;

    const roomEl = document.createElement("div");
    roomEl.className = "presentation_room";
    roomEl.textContent = item.ruangan;

    topEl.append(dateEl, timeEl, roomEl);

    const matkulEl = document.createElement("div");
    matkulEl.className = "matkul";
    matkulEl.textContent = `${item.kodeMatkul} ${item.namaMatkul} - Kelas ${item.kelas}`;

    const groupEl = document.createElement("div");
    groupEl.className = "presentation_group";
    groupEl.textContent = item.kelompok;

    card.append(topEl, matkulEl, groupEl);
    return card;
}

//Elemen untuk membuat card pengingat presentasi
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
    jamEl.textContent = item.jam;

    tanggalCardEl.append(hariEl, jamEl);

    const matkulCardEl = document.createElement("div");
    matkulCardEl.className = "matkul_card";
    matkulCardEl.textContent = `${item.kodeMatkul} ${item.namaMatkul} - Kelas ${item.kelas}`;

    const kelompokCardEl = document.createElement("div");
    kelompokCardEl.className = "kelompok_card";
    kelompokCardEl.textContent = item.kelompok;

    const ruanganCardEl = document.createElement("div");
    ruanganCardEl.className = "ruangan_card";
    ruanganCardEl.textContent = item.ruangan;

    const statusCardEl = document.createElement("div");
    statusCardEl.className = "status_card";
    statusCardEl.textContent = item.status ?? "Selesai";

    card.append(tanggalCardEl, matkulCardEl, kelompokCardEl, ruanganCardEl, statusCardEl);
    return card;
}

// 4. FUNGSI RENDER
function renderDaftarKelas(listKelas) {
    if (!daftarKelasEl) return;

    daftarKelasEl.replaceChildren();

    if (!Array.isArray(listKelas) || listKelas.length === 0) {
        const emptyEl = document.createElement("p");
        emptyEl.className = "empty_state";
        emptyEl.textContent = "Belum ada kelas yang diikuti.";
        daftarKelasEl.appendChild(emptyEl);
        return;
    }

    const fragment = document.createDocumentFragment();
    listKelas.forEach((kelas) => {
        fragment.appendChild(createClassCard(kelas));
    });

    daftarKelasEl.appendChild(fragment);
}

function renderPengingatPresentasi(listPresentasi) {
    if (!daftarPresentasiEl) return;

    daftarPresentasiEl.replaceChildren();

    if (!Array.isArray(listPresentasi) || listPresentasi.length === 0) {
        const emptyEl = document.createElement("p");
        emptyEl.className = "empty_state";
        emptyEl.textContent = "Belum ada jadwal pengingat presentasi.";
        daftarPresentasiEl.appendChild(emptyEl);
        return;
    }

    const fragment = document.createDocumentFragment();
    listPresentasi.forEach((item) => {
        fragment.appendChild(createPresentationCard(item));
    });

    daftarPresentasiEl.appendChild(fragment);
}

function renderRiwayatPresentasi(listRiwayat) {
    if (!listCardsRiwayatEl) return;

    listCardsRiwayatEl.replaceChildren();

    if (!Array.isArray(listRiwayat) || listRiwayat.length === 0) {
        const emptyEl = document.createElement("p");
        emptyEl.className = "empty_state";
        emptyEl.textContent = "Belum ada riwayat presentasi.";
        listCardsRiwayatEl.appendChild(emptyEl);
        return;
    }

    const fragment = document.createDocumentFragment();
    listRiwayat.forEach((item) => {
        fragment.appendChild(createRiwayatCard(item));
    });

    listCardsRiwayatEl.appendChild(fragment);
}

// 5. JALANKAN RENDER PLACEHOLDER
renderDaftarKelas(PLACEHOLDER_KELAS_DIIKUTI);
renderPengingatPresentasi(PLACEHOLDER_PENGINGAT_PRESENTASI);
renderRiwayatPresentasi(PLACEHOLDER_RIWAYAT_PRESENTASI);