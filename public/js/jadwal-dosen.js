import { ambilUser } from "./guard.js";
import { renderTimelineTable } from "./timeline-ui.js";
import { setupNotifikasi } from "./notifikasi-ui.js";

await ambilUser("DOSEN");
await setupNotifikasi("notifikasi"); // pasang notif di navbar

const workspace = document.getElementById("jadwalWorkspace");
const panelKegiatan = document.getElementById("panelKegiatanKhusus");
const panelKelola = document.getElementById("panelKelolaJadwal");
const onboardingCallout = document.getElementById("onboardingCallout");
const errBox = document.getElementById("jadwalError");
const errBody = document.getElementById("jadwalErrorBody");
const okBox = document.getElementById("jadwalSuccess");
const okBody = document.getElementById("jadwalSuccessBody");

const filterKelompok = document.getElementById("filterKelompokKonflik");
const inputKelasJadwal = document.getElementById("inputKelasJadwal");
const inputTanggalJadwal = document.getElementById("inputTanggalJadwal");
const inputJamMulai = document.getElementById("inputJamMulai");
const inputJamSelesai = document.getElementById("inputJamSelesai");
const inputRuanganJadwal = document.getElementById("inputRuanganJadwal");
const listJadwalTercatat = document.getElementById("listJadwalTercatat");

const kelasKegiatan = document.getElementById("kelasKegiatan");
const slotWaktuKegiatan = document.getElementById("slotWaktuKegiatan");
const listKegiatanTercatat = document.getElementById("listKegiatanTercatat");

let currentWeekStart = null;
let lastTimeline = null;
let opsiKegiatan = { kelas: [], ujian: [] };

const timelineEls = {
    labelRentangMinggu: document.getElementById("labelRentangMinggu"),
    badgeMingguKe: document.getElementById("badgeMingguKe"),
    badgePeriodeRange: document.querySelector(".badge-periode-range"),
    thDays: [
        document.getElementById("thSenin"),
        document.getElementById("thSelasa"),
        document.getElementById("thRabu"),
        document.getElementById("thKamis"),
        document.getElementById("thJumat")
    ],
    timelineBody: document.getElementById("timelineBody"),
    btnPrevWeek: document.getElementById("btnPrevWeek"),
    btnNextWeek: document.getElementById("btnNextWeek")
};

function showErr(msg) {
    okBox.hidden = true;
    errBody.textContent = msg;
    errBox.hidden = false;
}

function showOk(msg) {
    errBox.hidden = true;
    okBody.textContent = msg;
    okBox.hidden = false;
}

// toggle layout penuh kalau kedua panel samping lagi ketutup
function updateWorkspaceState() {
    const anyOpen = !panelKegiatan.hidden || !panelKelola.hidden;
    workspace.classList.toggle("is-panel-closed", !anyOpen);
}

function openPanel(which) {
    panelKegiatan.hidden = which !== "kegiatan";
    panelKelola.hidden = which !== "kelola";
    updateWorkspaceState();
}

function closePanels() {
    panelKegiatan.hidden = true;
    panelKelola.hidden = true;
    updateWorkspaceState();
}

// geser tanggal ISO ke depan/belakang buat navigasi minggu (pakai UTC biar ga kena offset timezone)
function addDaysISO(iso, days) {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().slice(0, 10);
}

// ambil data jadwal mingguan dari backend lalu render ke tabel timeline
async function loadTimeline() {
    const params = new URLSearchParams();
    if (currentWeekStart) params.set("weekStart", currentWeekStart);
    if (filterKelompok.value) params.set("id_kelompok", filterKelompok.value);

    const res = await fetch(`/api/jadwal/timeline?${params.toString()}`);
    if (res.status === 401) { location.replace("/login.html"); return; }
    const json = await res.json();
    if (!res.ok) return showErr(json.message || "Gagal memuat timeline jadwal.");

    lastTimeline = json.data;
    currentWeekStart = lastTimeline.week.start;
    renderTimelineTable(lastTimeline, timelineEls);
}

// muat semua opsi dropdown, filter kelompok, & daftar jadwal ngajar / kegiatan khusus
async function loadDosenOptionsAndList() {
    const [resKelas, resRuang, resJadwal, resOpsi, resKeg] = await Promise.all([
        fetch("/api/kelas"),
        fetch("/api/ruangan"),
        fetch("/api/jadwal"),
        fetch("/api/jadwal/kegiatan-khusus/opsi"),
        fetch("/api/jadwal/kegiatan-khusus")
    ]);
    const [kJson, rJson, jJson, oJson, kegJson] = await Promise.all([
        resKelas.json(), resRuang.json(), resJadwal.json(), resOpsi.json(), resKeg.json()
    ]);

    const kelasList = kJson.data || [];
    const ruangList = rJson.data || [];
    const jadwalList = jJson.data || [];
    opsiKegiatan = oJson.data || { kelas: [], ujian: [] };
    const kegList = kegJson.data || [];

    inputKelasJadwal.replaceChildren(
        Object.assign(document.createElement("option"), { value: "", textContent: "Pilih mata kuliah & kelas" }),
        ...kelasList.map((k) => Object.assign(document.createElement("option"), {
            value: k.id_kelas,
            textContent: `${k.kode_mk} ${k.mataKuliah.nama_mk} — Kelas ${k.nama_kelas}`
        }))
    );

    inputRuanganJadwal.replaceChildren(
        Object.assign(document.createElement("option"), { value: "", textContent: "Pilih ruangan" }),
        ...ruangList.map((r) => Object.assign(document.createElement("option"), {
            value: r.id_ruangan,
            textContent: r.nama_ruangan
        }))
    );

    // kumpulin daftar kelompok dari semua kelas yg diampu buat dropdown filter konflik
    const groupOpts = [Object.assign(document.createElement("option"), { value: "", textContent: "Tampilan Umum (Semua Jadwal)" })];
    const kelArrays = await Promise.all(kelasList.map((k) => fetch(`/api/kelompok?id_kelas=${k.id_kelas}`).then((r) => r.json())));
    kelArrays.forEach((kg, idx) => {
        const kls = kelasList[idx];
        for (const grp of kg.data?.kelompok || []) {
            const opt = document.createElement("option");
            opt.value = grp.id_kelompok;
            opt.textContent = `${kls.kode_mk} ${kls.nama_kelas} — ${grp.nama_kelompok} (${grp.anggota.length} mhs)`;
            groupOpts.push(opt);
        }
    });
    filterKelompok.replaceChildren(...groupOpts);

    onboardingCallout.hidden = jadwalList.length > 0;
    // kalau dosen blm punya jadwal ngajar, bukain panel kelola jadwal otomatis
    if (jadwalList.length === 0) {
        openPanel("kelola");
    }

    if (jadwalList.length === 0) {
        listJadwalTercatat.innerHTML = `<span style="font-size:12px; color:var(--muted);">Belum ada jadwal mengajar tercatat.</span>`;
    } else {
        listJadwalTercatat.replaceChildren(...jadwalList.map((j) => {
            const div = document.createElement("div");
            div.style.display = "flex";
            div.style.justifyContent = "space-between";
            div.style.alignItems = "center";
            div.style.fontSize = "12px";
            div.style.padding = "6px 8px";
            div.style.border = "1px solid var(--card-border)";
            div.style.borderRadius = "6px";
            div.innerHTML = `<div><strong>${j.kelas.kode_mk} ${j.kelas.nama_kelas}</strong><div style="color:var(--muted);">${j.hari} ${j.jam_mulai}-${j.jam_selesai} · ${j.ruangan.nama_ruangan}</div></div>`;
            const del = document.createElement("button");
            del.type = "button";
            del.className = "btn-link-cancel btn-action-danger";
            del.textContent = "Hapus";
            del.addEventListener("click", async () => {
                if (!confirm("Hapus jadwal mengajar ini?")) return;
                const r = await fetch(`/api/jadwal/${j.id_jadwal}`, { method: "DELETE" });
                const jr = await r.json();
                if (!r.ok) return showErr(jr.message || "Gagal menghapus jadwal.");
                showOk("Jadwal mengajar dihapus.");
                await Promise.all([loadDosenOptionsAndList(), loadTimeline()]);
            });
            div.append(del);
            return div;
        }));
    }

    refreshKegiatanOpsi();
    renderListKegiatan(kegList);
}

// render daftar kegiatan khusus (ambil alih kelas / ngawas ujian)
function renderListKegiatan(kegList) {
    if (!listKegiatanTercatat) return;
    if (kegList.length === 0) {
        listKegiatanTercatat.innerHTML = `<span style="font-size:12px; color:var(--muted);">Belum ada kegiatan khusus.</span>`;
        return;
    }
    listKegiatanTercatat.replaceChildren(...kegList.map((k) => {
        const div = document.createElement("div");
        div.style.display = "flex";
        div.style.justifyContent = "space-between";
        div.style.alignItems = "center";
        div.style.fontSize = "12px";
        div.style.padding = "6px 8px";
        div.style.border = "1px solid var(--card-border)";
        div.style.borderRadius = "6px";
        const label = k.jenis === "AMBIL_ALIH_KELAS"
            ? `Dosen Pengganti ${k.kelas?.kode_mk ?? ""} ${k.kelas?.nama_kelas ?? ""}`
            : `Ngawas ${k.jadwalUjian?.jenis ?? ""} ${k.jadwalUjian?.kode_mk ?? ""}`;
        div.innerHTML = `<div><strong>${label}</strong><div style="color:var(--muted);">${k.tanggal} ${k.jam_mulai}-${k.jam_selesai}</div></div>`;
        const del = document.createElement("button");
        del.type = "button";
        del.className = "btn-link-cancel btn-action-danger";
        del.textContent = "Hapus";
        del.addEventListener("click", async () => {
            if (!confirm(`Hapus kegiatan khusus "${label.trim()}" pada ${k.tanggal}?`)) return;
            const r = await fetch(`/api/jadwal/kegiatan-khusus/${k.id_kegiatan}`, { method: "DELETE" });
            const jr = await r.json().catch(() => ({}));
            if (!r.ok) return showErr(jr.message || "Gagal menghapus kegiatan khusus.");
            showOk("Kegiatan khusus dihapus.");
            await Promise.all([loadDosenOptionsAndList(), loadTimeline()]);
        });
        div.append(del);
        return div;
    }));
}

// ganti isi dropdown antara jadwal kelas atau ujian sesuai radio jenis kegiatan
function refreshKegiatanOpsi() {
    const jenis = document.querySelector('input[name="jenisKegiatan"]:checked')?.value || "MENGAMBIL_ALIH_KELAS";
    const tanggalWrap = document.getElementById("wrapTanggalKegiatan");
    if (jenis === "MENGAMBIL_ALIH_KELAS") {
        if (tanggalWrap) tanggalWrap.hidden = false;
        kelasKegiatan.replaceChildren(
            Object.assign(document.createElement("option"), { value: "", textContent: "Pilih jadwal kelas" }),
            ...opsiKegiatan.kelas.map((j) => Object.assign(document.createElement("option"), {
                value: j.id_jadwal,
                textContent: `${j.kode_mk} ${j.nama_kelas} (${j.hari} ${j.jam_mulai}-${j.jam_selesai})`
            }))
        );
    } else {
        if (tanggalWrap) tanggalWrap.hidden = true;
        kelasKegiatan.replaceChildren(
            Object.assign(document.createElement("option"), { value: "", textContent: "Pilih jadwal ujian" }),
            ...opsiKegiatan.ujian.map((u) => Object.assign(document.createElement("option"), {
                value: u.id_jadwal_ujian,
                textContent: `${u.jenis} ${u.kode_mk} (${u.tanggal} ${u.jam_mulai}-${u.jam_selesai})`
            }))
        );
    }
}

document.querySelectorAll('input[name="jenisKegiatan"]').forEach((r) => {
    r.addEventListener("change", refreshKegiatanOpsi);
});

document.getElementById("btnPrevWeek").addEventListener("click", () => {
    if (!currentWeekStart) return;
    currentWeekStart = addDaysISO(currentWeekStart, -7);
    loadTimeline();
});

document.getElementById("btnNextWeek").addEventListener("click", () => {
    if (!currentWeekStart) return;
    currentWeekStart = addDaysISO(currentWeekStart, 7);
    loadTimeline();
});

filterKelompok.addEventListener("change", loadTimeline);

document.getElementById("btnToggleKelolaJadwal").addEventListener("click", () => {
    if (panelKelola.hidden) openPanel("kelola"); else closePanels();
});
document.getElementById("btnToggleKegiatan").addEventListener("click", () => {
    if (panelKegiatan.hidden) openPanel("kegiatan"); else closePanels();
});
document.getElementById("btnBatalKelolaJadwal").addEventListener("click", closePanels);
document.getElementById("btnBatalKegiatan").addEventListener("click", closePanels);

// simpan jadwal mengajar baru lalu refresh timeline
document.getElementById("formJadwalMengajar").addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await fetch("/api/jadwal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            id_kelas: Number(inputKelasJadwal.value),
            tanggal: inputTanggalJadwal.value,
            jam_mulai: inputJamMulai.value,
            jam_selesai: inputJamSelesai.value,
            id_ruangan: Number(inputRuanganJadwal.value)
        })
    });
    const json = await res.json();
    if (!res.ok) return showErr(json.message || "Gagal menyimpan jadwal mengajar.");
    showOk("Jadwal mengajar berhasil disimpan.");
    await Promise.all([loadDosenOptionsAndList(), loadTimeline()]);
});

// simpan kegiatan khusus (pengganti kelas atau ngawas ujian)
document.getElementById("formKegiatanKhusus").addEventListener("submit", async (e) => {
    e.preventDefault();
    const jenis = document.querySelector('input[name="jenisKegiatan"]:checked')?.value;
    const payload = jenis === "MENGAMBIL_ALIH_KELAS"
        ? { jenis, id_jadwal: Number(kelasKegiatan.value), tanggal: slotWaktuKegiatan.value }
        : { jenis, id_jadwal_ujian: Number(kelasKegiatan.value) };

    const res = await fetch("/api/jadwal/kegiatan-khusus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!res.ok) return showErr(json.message || "Gagal menambah kegiatan khusus.");
    showOk("Kegiatan khusus disimpan.");
    await Promise.all([loadDosenOptionsAndList(), loadTimeline()]);
});

// untuk tombol logout
document.getElementById("logout").addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    location.replace("/login.html");
});

closePanels();
await Promise.all([loadDosenOptionsAndList(), loadTimeline()]);
