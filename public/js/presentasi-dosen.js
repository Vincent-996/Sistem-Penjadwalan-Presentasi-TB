import { ambilUser } from "./guard.js";
import { setupNotifikasi } from "./notifikasi-ui.js";

await ambilUser("DOSEN");
const notifCtrl = await setupNotifikasi("notifikasi"); // pasang notif di navbar

const container = document.getElementById("daftarPresentasiContainer");
const subJudul = document.getElementById("subJudulPresentasi");
const filterKelas = document.getElementById("filterKelasPresentasi");
const filterStatus = document.getElementById("filterStatusPresentasi");

const form = document.getElementById("formJadwalPresentasi");
const judulForm = document.getElementById("judulFormPresentasi");
const inputKelas = document.getElementById("inputKelasPresentasi");
const inputKelompok = document.getElementById("inputKelompokPresentasi");
const inputTanggal = document.getElementById("inputTanggalPresentasi");
const inputJamMulai = document.getElementById("inputJamMulai");
const inputJamSelesai = document.getElementById("inputJamSelesai");
const inputRuangan = document.getElementById("inputRuanganPresentasi");
const inputCatatan = document.getElementById("inputCatatanPresentasi");
const btnSubmit = document.getElementById("btnSubmitPresentasi");

const alertBlokir = document.getElementById("alertBentrokRuangan");
const bodyBlokir = document.getElementById("bodyBentrokBlokir");
const alertMhs = document.getElementById("alertBentrokMahasiswa");
const judulMhs = document.getElementById("judulBentrokMahasiswa");
const bodyMhs = document.getElementById("bodyBentrokMahasiswa");

const errBox = document.getElementById("presentasiError");
const errBody = document.getElementById("presentasiErrorBody");
const okBox = document.getElementById("presentasiSuccess");
const okBody = document.getElementById("presentasiSuccessBody");

let kelasList = [];
let ruanganList = [];
let presentasiList = [];
let kelompokByKelas = new Map();
let editIdJadwalP = null;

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

// slot dianggap terkunci kalau statusnya TUTUP atau udah lewat deadline
function isSlotTerkunci(kelas) {
    if (!kelas) return false;
    if (kelas.statusSlotKelompok === "TUTUP") return true;
    if (kelas.deadlineKelompok && new Date(kelas.deadlineKelompok).getTime() <= Date.now()) return true;
    return false;
}

// ambil data kelas, ruangan, & jadwal presentasi sekaligus pas halaman dibuka
async function loadInitialData() {
    const [resKelas, resRuang, resPres] = await Promise.all([
        fetch("/api/kelas"),
        fetch("/api/ruangan"),
        fetch("/api/presentasi")
    ]);
    if (resKelas.status === 401) { location.replace("/login.html"); return; }
    const [kJson, rJson, pJson] = await Promise.all([resKelas.json(), resRuang.json(), resPres.json()]);

    kelasList = kJson.data || [];
    ruanganList = rJson.data || [];
    presentasiList = pJson.data || [];

    filterKelas.replaceChildren(
        Object.assign(document.createElement("option"), { value: "all", textContent: "Semua Kelas" }),
        ...kelasList.map((k) => Object.assign(document.createElement("option"), {
            value: String(k.id_kelas),
            textContent: `${k.kode_mk} · Kelas ${k.nama_kelas}`
        }))
    );

    inputKelas.replaceChildren(
        Object.assign(document.createElement("option"), { value: "", textContent: "Pilih Kelas" }),
        ...kelasList.map((k) => Object.assign(document.createElement("option"), {
            value: String(k.id_kelas),
            textContent: `${k.kode_mk} ${k.mataKuliah.nama_mk} — Kelas ${k.nama_kelas}${isSlotTerkunci(k) ? "" : " [Slot belum dikunci]"}`
        }))
    );

    inputRuangan.replaceChildren(
        Object.assign(document.createElement("option"), { value: "", textContent: "Pilih Ruangan" }),
        ...ruanganList.map((r) => Object.assign(document.createElement("option"), {
            value: String(r.id_ruangan),
            textContent: `${r.nama_ruangan}${r.kapasitas_ruangan ? ` (kap. ${r.kapasitas_ruangan})` : ""}`
        }))
    );

    renderPresentasiList();
    await notifCtrl?.refreshBadge();
}

// muat daftar kelompok di kelas & blokir submit kalau slot kelompoknya blm dikunci
async function loadKelompokForKelas(id_kelas, selectedKelompokId = null) {
    alertBlokir.hidden = true;
    btnSubmit.disabled = false;

    if (!id_kelas) {
        inputKelompok.replaceChildren(Object.assign(document.createElement("option"), { value: "", textContent: "Pilih Kelompok" }));
        return;
    }

    const kelasObj = kelasList.find((k) => String(k.id_kelas) === String(id_kelas));
    if (!editIdJadwalP && kelasObj && !isSlotTerkunci(kelasObj)) {
        bodyBlokir.textContent = "Slot kelompok pada kelas ini belum dikunci. Kunci slot kelompok terlebih dahulu di menu Kelas & Kelompok.";
        alertBlokir.hidden = false;
        btnSubmit.disabled = true;
    }

    const res = await fetch(`/api/kelompok?id_kelas=${id_kelas}`);
    const json = await res.json();
    const list = json.data?.kelompok || [];
    kelompokByKelas.set(String(id_kelas), list);

    inputKelompok.replaceChildren(
        Object.assign(document.createElement("option"), { value: "", textContent: "Pilih Kelompok" }),
        ...list.map((g) => {
            const o = document.createElement("option");
            o.value = String(g.id_kelompok);
            o.textContent = `${g.nama_kelompok} (${g.anggota.length} mhs)${g.id_jadwalP && g.id_jadwalP !== editIdJadwalP ? " [Sudah terjadwal]" : ""}`;
            return o;
        })
    );
    if (selectedKelompokId) inputKelompok.value = String(selectedKelompokId);
}

// filter & render kartu jadwal presentasi (mendatang / selesai)
function renderPresentasiList() {
    const fKelas = filterKelas.value;
    const fStatus = filterStatus.value;

    const filtered = presentasiList.filter((p) => {
        if (fKelas !== "all" && String(p.kelompok?.id_kelas) !== fKelas) return false;
        if (fStatus !== "all" && p.status !== fStatus) return false;
        return true;
    });

    subJudul.textContent = `${filtered.length} presentasi ditampilkan`;

    if (filtered.length === 0) {
        container.innerHTML = `<p class="table-empty">Belum ada jadwal presentasi sesuai filter.</p>`;
        return;
    }

    container.replaceChildren(...filtered.map((p) => {
        const card = document.createElement("div");
        card.className = "item-card";

        const info = document.createElement("div");
        info.className = "item-card-info";

        const meta = document.createElement("span");
        meta.className = "item-card-meta";
        meta.textContent = `${p.tanggal} · ${p.jam_mulai}-${p.jam_selesai} · ${p.nama_ruangan}`;

        const title = document.createElement("strong");
        title.className = "item-card-title";
        title.textContent = p.kelompok
            ? `${p.kelompok.kode_mk} ${p.kelompok.nama_mk}, Kelas ${p.kelompok.nama_kelas}`
            : "Presentasi";

        const anggotaNames = p.kelompok?.anggota?.map((a) => a.nama).join(", ") || "";
        const sub = document.createElement("span");
        sub.className = "item-card-sub";
        sub.textContent = p.kelompok
            ? `${p.kelompok.nama_kelompok} · ${p.kelompok.anggota.length} mahasiswa${anggotaNames ? ` (${anggotaNames})` : ""}`
            : "";

        info.append(meta, title, sub);
        if (p.catatan) {
            const cat = document.createElement("span");
            cat.className = "item-card-meta";
            cat.textContent = `Catatan: ${p.catatan}`;
            info.append(cat);
        }

        const actions = document.createElement("div");
        actions.className = "item-card-actions";

        const badge = document.createElement("span");
        badge.className = p.status === "SELESAI" ? "badge-periode-range" : "badge-minggu";
        badge.textContent = p.status === "SELESAI" ? "Selesai" : "Mendatang";
        actions.append(badge);

        if (p.status === "MENDATANG") {
            const editBtn = document.createElement("button");
            editBtn.type = "button";
            editBtn.className = "btn-link-cancel btn-action-edit";
            editBtn.textContent = "Ubah";
            editBtn.addEventListener("click", () => startEdit(p));

            const delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "btn-link-cancel btn-action-danger";
            delBtn.textContent = "Batalkan";
            delBtn.addEventListener("click", () => batalkan(p));

            actions.append(editBtn, delBtn);
        }

        card.append(info, actions);
        return card;
    }));
}

// masuk mode ubah jadwal (kelas & kelompok dikunci biar gak pindah target)
async function startEdit(p) {
    editIdJadwalP = p.id_jadwalP;
    judulForm.textContent = `Ubah Presentasi (${p.kelompok?.nama_kelompok ?? ""})`;
    btnSubmit.textContent = "Simpan Perubahan";
    inputKelas.value = String(p.kelompok?.id_kelas ?? "");
    inputKelas.disabled = true;
    await loadKelompokForKelas(p.kelompok?.id_kelas, p.kelompok?.id_kelompok);
    inputKelompok.disabled = true;
    inputTanggal.value = p.tanggal;
    inputJamMulai.value = p.jam_mulai;
    inputJamSelesai.value = p.jam_selesai;
    inputRuangan.value = String(p.id_ruangan);
    inputCatatan.value = p.catatan || "";
    await runKonflikCheck();
    document.getElementById("panelFormPresentasi").scrollIntoView({ behavior: "smooth", block: "start" });
}

function resetForm() {
    editIdJadwalP = null;
    form.reset();
    inputJamMulai.value = "08:00";
    inputJamSelesai.value = "09:30";
    inputKelas.disabled = false;
    inputKelompok.disabled = false;
    inputKelompok.replaceChildren(Object.assign(document.createElement("option"), { value: "", textContent: "Pilih Kelompok" }));
    judulForm.textContent = "Jadwalkan Presentasi";
    btnSubmit.textContent = "Jadwalkan";
    btnSubmit.disabled = false;
    alertBlokir.hidden = true;
    alertMhs.hidden = true;
}

// batalin jadwal presentasi & kirim notif ke anggota kelompok
async function batalkan(p) {
    if (!confirm(`Batalkan jadwal presentasi ${p.kelompok?.nama_kelompok ?? ""} pada ${p.tanggal} (${p.jam_mulai}-${p.jam_selesai})?`)) return;
    const res = await fetch(`/api/presentasi/${p.id_jadwalP}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) return showErr(json.message || "Gagal membatalkan presentasi.");
    if (editIdJadwalP === p.id_jadwalP) resetForm();
    showOk("Jadwal presentasi dibatalkan dan notifikasi dikirim ke anggota kelompok.");
    await loadInitialData();
}

// cek konflik ruangan/waktu (hard block) & bentrok mahasiswa/dosen (warning aja)
async function runKonflikCheck() {
    alertBlokir.hidden = true;
    alertMhs.hidden = true;
    btnSubmit.disabled = false;

    const kelasObj = kelasList.find((k) => String(k.id_kelas) === inputKelas.value);
    if (!editIdJadwalP && kelasObj && !isSlotTerkunci(kelasObj)) {
        bodyBlokir.textContent = "Slot kelompok pada kelas ini belum dikunci. Kunci slot kelompok terlebih dahulu di menu Kelas & Kelompok.";
        alertBlokir.hidden = false;
        btnSubmit.disabled = true;
    }

    const id_kelompok = Number(inputKelompok.value);
    const id_ruangan = Number(inputRuangan.value);
    const tanggal = inputTanggal.value;
    const jam_mulai = inputJamMulai.value;
    const jam_selesai = inputJamSelesai.value;

    if (!id_kelompok || !id_ruangan || !tanggal || !jam_mulai || !jam_selesai) return;

    const params = new URLSearchParams({
        id_kelompok: String(id_kelompok),
        id_ruangan: String(id_ruangan),
        tanggal,
        jam_mulai,
        jam_selesai
    });
    if (editIdJadwalP) params.set("ignoreIdJadwalP", String(editIdJadwalP));

    const res = await fetch(`/api/presentasi/cek-konflik?${params.toString()}`);
    if (!res.ok) return;
    const { data } = await res.json();

    if (!data.valid && data.blockReasons?.length) {
        bodyBlokir.textContent = data.blockReasons.join("; ");
        alertBlokir.hidden = false;
        btnSubmit.disabled = true;
    }

    const warnings = [];
    if (data.jumlahMahasiswaBentrok > 0) {
        judulMhs.textContent = `${data.jumlahMahasiswaBentrok} mahasiswa bentrok (peringatan, tetap bisa dijadwalkan)`;
        warnings.push(data.mahasiswaBentrok.map((m) => `${m.nama} (${m.alasan.join(", ")})`).join("; "));
    } else if (data.dosenKonflik?.length) {
        judulMhs.textContent = "Peringatan Jadwal Dosen";
    }
    if (data.dosenKonflik?.length) warnings.push(data.dosenKonflik.join("; "));

    if (warnings.length > 0) {
        bodyMhs.textContent = warnings.join(" | ");
        alertMhs.hidden = false;
    }
}

inputKelas.addEventListener("change", () => loadKelompokForKelas(inputKelas.value));
[inputKelompok, inputTanggal, inputJamMulai, inputJamSelesai, inputRuangan].forEach((el) => {
    el.addEventListener("change", runKonflikCheck);
});

filterKelas.addEventListener("change", renderPresentasiList);
filterStatus.addEventListener("change", renderPresentasiList);

document.getElementById("btnBatalPresentasi").addEventListener("click", resetForm);
document.getElementById("btnFokusFormPresentasi").addEventListener("click", () => {
    resetForm();
    document.getElementById("panelFormPresentasi").scrollIntoView({ behavior: "smooth", block: "start" });
});

// handle submit jadwalkan baru atau simpan perubahan presentasi
form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id_kelompok = Number(inputKelompok.value);
    const id_ruangan = Number(inputRuangan.value);
    const tanggal = inputTanggal.value;
    const jam_mulai = inputJamMulai.value;
    const jam_selesai = inputJamSelesai.value;
    const catatan = inputCatatan.value.trim() || null;

    if (!id_kelompok || !id_ruangan || !tanggal || !jam_mulai || !jam_selesai) {
        return showErr("Lengkapi kelas, kelompok, tanggal, jam, dan ruangan.");
    }

    const msgKonfirmasi = editIdJadwalP
        ? `Simpan perubahan jadwal presentasi pada ${tanggal} (${jam_mulai}-${jam_selesai})?`
        : `Konfirmasi jadwalkan presentasi pada ${tanggal} (${jam_mulai}-${jam_selesai})? Notifikasi akan dikirim ke seluruh anggota kelompok.`;
    if (!confirm(msgKonfirmasi)) return;

    btnSubmit.disabled = true;
    try {
        const res = await fetch(editIdJadwalP ? `/api/presentasi/${editIdJadwalP}` : "/api/presentasi", {
            method: editIdJadwalP ? "PATCH" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(editIdJadwalP
                ? { tanggal, jam_mulai, jam_selesai, id_ruangan, catatan }
                : { id_kelompok, id_ruangan, tanggal, jam_mulai, jam_selesai, catatan })
        });
        const json = await res.json();
        if (!res.ok) {
            return showErr(json.message || "Gagal menyimpan jadwal presentasi.");
        }
        const mhsBentrok = json.data?.jumlahMahasiswaBentrok ?? 0;
        resetForm();
        showOk(mhsBentrok > 0
            ? `Presentasi berhasil dijadwalkan (dengan ${mhsBentrok} mahasiswa bentrok) dan notifikasi telah dikirim.`
            : "Presentasi berhasil dijadwalkan dan notifikasi telah dikirim ke anggota kelompok.");
        await loadInitialData();
    } finally {
        btnSubmit.disabled = false;
    }
});

// untuk tombol logout
document.getElementById("logout").addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    location.replace("/login.html");
});

await loadInitialData();
