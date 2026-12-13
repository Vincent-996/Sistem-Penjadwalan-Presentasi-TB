import { ambilUser } from "./guard.js";
import { setupNotifikasi } from "./notifikasi-ui.js";

const SEMESTER = { GANJIL: "Ganjil", GENAP: "Genap" };
const user = await ambilUser("DOSEN");
await setupNotifikasi("notifikasi"); // pasang notif di navbar

const username = document.getElementById("userName");
const NIP = document.getElementById("userNIP");
const email = document.getElementById("userEmail");
const periode = document.getElementById("periode");
const listKelas = document.getElementById("listKelasDiajar");
const listJadwal = document.getElementById("listJadwalMengajar");
const listMendatang = document.getElementById("listPresentasiMendatang");
const listRiwayat = document.getElementById("listRiwayatPresentasi");

NIP.textContent = `NIP: ${user.dosen.NIP}`;
username.textContent = user.nama;
email.textContent = user.email;

// helper buat pesan fallback kalau ada yg datanya masih kosong
function renderEmpty(el, text) {
    const p = document.createElement("p");
    p.className = "table-empty";
    p.style.padding = "8px 0";
    p.textContent = text;
    el.replaceChildren(p);
}

// buat render presentasi upcoming & yg sudah lewat
function renderPresentasi(el, items, emptyText, isHistory) {
    if (!items || items.length === 0) return renderEmpty(el, emptyText);
    el.replaceChildren(...items.map((p) => {
        const card = document.createElement("div");
        card.className = "item-card";
        const info = document.createElement("div");
        info.className = "item-card-info";

        const meta = document.createElement("span");
        meta.className = "item-card-meta";
        meta.textContent = `${p.tanggal} · ${p.jam_mulai}-${p.jam_selesai} · ${p.nama_ruangan}`;

        const title = document.createElement("strong");
        title.className = "item-card-title";
        title.textContent = `${p.kode_mk} ${p.nama_mk} — Kelas ${p.nama_kelas}`;

        const sub = document.createElement("span");
        sub.className = "item-card-sub";
        sub.textContent = `${p.nama_kelompok} · ${p.jumlah_anggota} mahasiswa`;

        info.append(meta, title, sub);
        const badge = document.createElement("span");
        badge.className = isHistory ? "badge-periode-range" : "badge-minggu";
        badge.textContent = isHistory ? "Selesai" : "Mendatang";

        card.append(info, badge);
        return card;
    }));
}

// ambil data yang diperlukan untuk dashboard dosen
try {
    const res = await fetch("/api/dashboard/dosen");
    if (res.status === 401) { location.replace("/login.html"); throw new Error("401"); }
    if (!res.ok) throw new Error("gagal");

    const { data } = await res.json();
    periode.textContent = data.periode ? `${SEMESTER[data.periode.semester]} ${data.periode.tahun_ajaran}` : "-";

    // render daftar kelas
    if (!data.kelas || data.kelas.length === 0) {
        renderEmpty(listKelas, "Belum ada kelas yang diampu.");
    } else {
        listKelas.replaceChildren(...data.kelas.map((k) => {
            const row = document.createElement("div");
            row.className = "kelas-container";
            const left = document.createElement("div");
            left.className = "identifikasi-kelas";
            left.textContent = `${k.kode_mk} ${k.mataKuliah.nama_mk} (${k._count.anggotaKelas} mhs)`;
            const right = document.createElement("div");
            right.className = "abjad-kelas";
            right.textContent = k.nama_kelas;
            row.append(left, right);
            return row;
        }));
    }

    // render jadwal ngajar
    if (!data.jadwalMengajar || data.jadwalMengajar.length === 0) {
        renderEmpty(listJadwal, "Belum ada jadwal mengajar. Tambahkan di menu Jadwal.");
    } else {
        listJadwal.replaceChildren(...data.jadwalMengajar.map((j) => {
            const row = document.createElement("div");
            row.className = "kelas-container";
            const waktu = document.createElement("div");
            waktu.className = "waktu-mengajar";
            const hari = document.createElement("span");
            hari.className = "tanggal-mengajar";
            hari.textContent = `${j.hari} (${j.kode_mk} ${j.nama_kelas})`;
            const jam = document.createElement("span");
            jam.className = "jam-mengajar";
            jam.textContent = `${j.jam_mulai}-${j.jam_selesai}`;
            waktu.append(hari, jam);
            const ruang = document.createElement("div");
            ruang.className = "ruang-kelas";
            ruang.textContent = j.nama_ruangan;
            row.append(waktu, ruang);
            return row;
        }));
    }

    // render jadwal presentasi (mendatang & riwayat)
    renderPresentasi(listMendatang, data.presentasiMendatang, "Belum ada jadwal presentasi mendatang.", false);
    renderPresentasi(listRiwayat, data.riwayatPresentasi, "Belum ada riwayat presentasi.", true);
} catch {
    document.getElementById("dashError").hidden = false;
}

// buat tombol logout
document.getElementById("logout").addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    location.replace("/login.html");
});