import { ambilUser } from "./guard.js";
import { renderTimelineTable } from "./timeline-ui.js";
import { setupNotifikasi } from "./notifikasi-ui.js";

const user = await ambilUser("MAHASISWA");
// sembunyiin notif kalau mahasiswa blm selesai onboarding pilih kelas
if (user.mahasiswa?.sudah_pilih_kelas) {
    await setupNotifikasi("notifikasi");
} else {
    const notifBtn = document.getElementById("notifikasi");
    if (notifBtn) notifBtn.hidden = true;
}

const workspace = document.getElementById("jadwalWorkspace");
const panelEdit = document.getElementById("panelTambahJadwal");
const onboardingCallout = document.getElementById("onboardingCallout");
const formJadwal = document.getElementById("formJadwalKuliah");
const daftarMatkul = document.getElementById("daftarMatkul");
const filterPresentasi = document.getElementById("filterPresentasiKonflik");
const errorAlert = document.getElementById("jadwalError");
const errorBody = document.getElementById("jadwalErrorBody");
const successAlert = document.getElementById("jadwalSuccess");
const successBody = document.getElementById("jadwalSuccessBody");

let currentWeekStart = null;
let selectedKelasIds = new Set();
let kelasById = new Map();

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

function tampilkanError(pesan) {
    successAlert.hidden = true;
    errorBody.textContent = pesan;
    errorAlert.hidden = false;
}

function tampilkanSukses(pesan) {
    errorAlert.hidden = true;
    successBody.textContent = pesan;
    successAlert.hidden = false;
}

function addDaysISO(iso, days) {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().slice(0, 10);
}

// ekstrak jam:menit dari string ISO timestamp jadi total menit
function toMinsFromIsoTime(t) {
    const [h, m] = t.slice(11, 16).split(":").map(Number);
    return h * 60 + m;
}

// cek bentrok jadwal antar kelas yg dipilih di frontend sebelum disubmit
function cariBentrokPilihan(idList) {
    for (let i = 0; i < idList.length; i++) {
        for (let j = i + 1; j < idList.length; j++) {
            const k1 = kelasById.get(idList[i]);
            const k2 = kelasById.get(idList[j]);
            if (!k1 || !k2) continue;
            for (const j1 of k1.jadwal || []) {
                const m1 = toMinsFromIsoTime(j1.jam_mulai);
                const s1 = toMinsFromIsoTime(j1.jam_selesai);
                for (const j2 of k2.jadwal || []) {
                    if (j1.hari !== j2.hari) continue;
                    const m2 = toMinsFromIsoTime(j2.jam_mulai);
                    const s2 = toMinsFromIsoTime(j2.jam_selesai);
                    if (m1 < s2 && s1 > m2) {
                        return `Jadwal ${k1.kode_mk} ${k1.nama_kelas} bentrok dengan ${k2.kode_mk} ${k2.nama_kelas} (${j1.hari} ${j1.jam_mulai.slice(11, 16)}-${j1.jam_selesai.slice(11, 16)}).`;
                    }
                }
            }
        }
    }
    return null;
}

// bikin tombol pilihan kelas lengkap sama kuota & jam kuliahnya
function buatTombolKelas(kelas) {
    const terisi = kelas._count.anggotaKelas;
    const sudahIkut = selectedKelasIds.has(kelas.id_kelas);
    const penuh = !sudahIkut && terisi >= kelas.kuota;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-ghost btn_kelas" + (sudahIkut ? " kelas_terpilih" : "");
    btn.dataset.idKelas = kelas.id_kelas;
    if (penuh) btn.disabled = true;

    const nama = document.createElement("div");
    nama.className = "matkul_kelas";
    nama.textContent = "Kelas " + kelas.nama_kelas;

    const info = document.createElement("div");
    info.className = "matkul_kelas_waktu";
    const jad = (kelas.jadwal || [])
        .map((j) => `${j.hari.slice(0, 3)} ${j.jam_mulai.slice(11, 16)}-${j.jam_selesai.slice(11, 16)}`)
        .join(", ");
    info.textContent = penuh ? "Penuh" : `${terisi}/${kelas.kuota}${jad ? ` · ${jad}` : ""}`;

    btn.append(nama, info);
    return btn;
}

// bikin kartu per matkul, cuma boleh pilih 1 kelas per kartu & lgsg cek bentrok pas diklik
function buatKartuMatkul(grup) {
    const card = document.createElement("div");
    card.className = "matkul_card";

    const header = document.createElement("div");
    header.className = "matkul_card_header";

    const kode = document.createElement("div");
    kode.className = "kode_matkul";
    kode.textContent = grup.kode_mk;

    const namaMk = document.createElement("div");
    namaMk.className = "nama_matkul";
    namaMk.textContent = grup.nama_mk;

    header.append(kode, namaMk);

    const opsi = document.createElement("div");
    opsi.className = "opsi_kelas";

    const tombol = grup.kelasList.map(buatTombolKelas);
    opsi.append(...tombol);

    tombol.forEach((btn) => {
        btn.addEventListener("click", () => {
            const sudahDipilih = btn.classList.contains("kelas_terpilih");
            tombol.forEach((b) => b.classList.remove("kelas_terpilih"));
            if (!sudahDipilih) btn.classList.add("kelas_terpilih");

            const terpilihIds = [...daftarMatkul.querySelectorAll(".kelas_terpilih")].map((b) => Number(b.dataset.idKelas));
            const msgBentrok = cariBentrokPilihan(terpilihIds);
            if (msgBentrok) tampilkanError(msgBentrok);
            else errorAlert.hidden = true;
        });
    });

    card.append(header, opsi);
    return card;
}

// ambil semua kelas yg tersedia & kelompokkan per mata kuliah
async function loadKelasSelector() {
    try {
        const resTersedia = await fetch("/api/kelas/tersedia");
        if (!resTersedia.ok) throw new Error("gagal");
        const { data } = await resTersedia.json();

        if (user.mahasiswa.sudah_pilih_kelas) {
            const resSaya = await fetch("/api/kelas");
            if (resSaya.ok) {
                const sayaJson = await resSaya.json();
                selectedKelasIds = new Set((sayaJson.data || []).map((k) => k.id_kelas));
            }
        }

        kelasById = new Map(data.kelas.map((k) => [k.id_kelas, k]));
        const perMk = new Map();
        for (const k of data.kelas) {
            if (!perMk.has(k.kode_mk)) {
                perMk.set(k.kode_mk, { kode_mk: k.kode_mk, nama_mk: k.mataKuliah.nama_mk, kelasList: [] });
            }
            perMk.get(k.kode_mk).kelasList.push(k);
        }

        daftarMatkul.replaceChildren(...[...perMk.values()].map(buatKartuMatkul));
    } catch {
        tampilkanError("Daftar kelas tidak dapat dimuat. Coba muat ulang halaman.");
    }
}

// isi dropdown filter presentasi kelompok buat cek bentrok di timeline
async function loadPresentasiFilter() {
    if (!user.mahasiswa.sudah_pilih_kelas) return;
    const res = await fetch("/api/presentasi");
    if (!res.ok) return;
    const json = await res.json();
    const list = json.data || [];
    filterPresentasi.replaceChildren(
        Object.assign(document.createElement("option"), { value: "", textContent: "Tampilan Jadwal Saya" }),
        ...list.filter((p) => p.kelompok).map((p) => Object.assign(document.createElement("option"), {
            value: String(p.kelompok.id_kelompok),
            textContent: `Konflik: ${p.kelompok.kode_mk} ${p.kelompok.nama_kelas} (${p.kelompok.nama_kelompok})`
        }))
    );
}

// ambil timeline jadwal mingguan (cuma jalan kalau udah pilih kelas)
async function loadTimeline() {
    if (!user.mahasiswa.sudah_pilih_kelas) return;
    const params = new URLSearchParams();
    if (currentWeekStart) params.set("weekStart", currentWeekStart);
    if (filterPresentasi.value) params.set("id_kelompok", filterPresentasi.value);

    const res = await fetch(`/api/jadwal/timeline?${params.toString()}`);
    if (!res.ok) return;
    const json = await res.json();
    currentWeekStart = json.data.week.start;
    renderTimelineTable(json.data, timelineEls);
}

const btnToggleEditKelas = document.getElementById("btnToggleEditKelas");
// Onboarding vs normal mode: setelah simpan jadwal, pilihan kelas dikunci
if (!user.mahasiswa.sudah_pilih_kelas) {
    onboardingCallout.hidden = false;
    panelEdit.hidden = false;
    btnToggleEditKelas.hidden = false;
    workspace.classList.remove("is-panel-closed");
} else {
    panelEdit.hidden = true;
    btnToggleEditKelas.hidden = true;
    workspace.classList.add("is-panel-closed");
}

btnToggleEditKelas.addEventListener("click", () => {
    if (user.mahasiswa.sudah_pilih_kelas) return;
    panelEdit.hidden = !panelEdit.hidden;
    workspace.classList.toggle("is-panel-closed", panelEdit.hidden);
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

filterPresentasi.addEventListener("change", loadTimeline);

// validasi bentrok, minta konfirmasi, lalu simpan pilihan kelas permanen
formJadwal.addEventListener("submit", async (event) => {
    event.preventDefault();
    errorAlert.hidden = true;

    const id_kelas = [...daftarMatkul.querySelectorAll(".kelas_terpilih")]
        .map((btn) => Number(btn.dataset.idKelas));

    const msgBentrok = cariBentrokPilihan(id_kelas);
    if (msgBentrok) {
        tampilkanError(msgBentrok);
        return;
    }

    if (!confirm("Simpan jadwal kuliah? Pilihan kelas akan dikunci setelah disimpan.")) return;

    const res = await fetch("/api/kelas/saya", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_kelas })
    });

    if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        tampilkanError(body.message ?? "Pilihan tidak dapat disimpan.");
        return;
    }

    tampilkanSukses("Jadwal kuliah berhasil disimpan.");
    setTimeout(() => location.reload(), 500); // jeda bentar biar notif sukses kebaca sebelum reload
});

// untuk tombol logout
document.getElementById("logout").addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    location.replace("/login.html");
});

await Promise.all([loadKelasSelector(), loadPresentasiFilter(), loadTimeline()]);
