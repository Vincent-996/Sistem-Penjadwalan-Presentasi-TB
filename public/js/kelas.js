import { ambilUser } from "./guard.js";

await ambilUser("ADMIN");

const tbody = document.getElementById("tbody");
const empty = document.getElementById("empty");
const listError = document.getElementById("listError");
const formError = document.getElementById("formError");
const formSukses = document.getElementById("formSukses");
const form = document.getElementById("formKelas");
const formPanel = document.getElementById("formPanel");
const panelTitle = document.getElementById("panelTitle");
const submitBtn = document.getElementById("submitBtn");
const pilihMk = document.getElementById("kodeMk");
const inputNama = document.getElementById("namaKelas");
const pilihDosen = document.getElementById("idDosen");
const pilihRuangan = document.getElementById("idRuangan");
const inputKuota = document.getElementById("kuota");

const anggotaPanel = document.getElementById("anggotaPanel");
const anggotaTitle = document.getElementById("anggotaTitle");
const pilihMhsTambah = document.getElementById("pilihMhsTambah");
const tbodyAnggota = document.getElementById("tbodyAnggota");
const emptyAnggota = document.getElementById("emptyAnggota");
const anggotaError = document.getElementById("anggotaError");

let data = [];
let editId = null; // nyimpen id kelas kalau lagi mode edit
let anggotaKelasId = null; // id kelas yg panel anggotanya lagi dibuka

function showAlert(element, pesan) {
    element.hidden = false;
    element.querySelector(".alert-body").textContent = pesan;
}

function createCell(teks) {
    const cell = document.createElement("td");
    cell.textContent = teks;
    return cell;
}

function actionCell(kelas) {
    const cell = document.createElement("td");
    cell.className = "table-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn-ghost";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => mulaiEdit(kelas));

    const anggotaBtn = document.createElement("button");
    anggotaBtn.type = "button";
    anggotaBtn.className = "btn-ghost";
    anggotaBtn.textContent = "Anggota";
    anggotaBtn.addEventListener("click", () => bukaAnggota(kelas));

    const hapusBtn = document.createElement("button");
    hapusBtn.type = "button";
    hapusBtn.className = "btn-danger";
    hapusBtn.textContent = "Hapus";
    hapusBtn.addEventListener("click", () => hapus(kelas));

    cell.append(editBtn, anggotaBtn, hapusBtn);
    return cell;
}

// render seluruh baris kelas di tabel
function render() {
    tbody.replaceChildren();

    for (const kelas of data) {
        const row = document.createElement("tr");
        row.append(
            createCell(kelas.kode_mk),
            createCell(kelas.mataKuliah.nama_mk),
            createCell(kelas.nama_kelas),
            createCell(kelas.dosen.user.nama),
            createCell(kelas.ruangan ? kelas.ruangan.nama_ruangan : "-"),
            createCell(String(kelas.kuota)),
            createCell(String(kelas._count.anggotaKelas)),
            actionCell(kelas)
        );
        tbody.append(row);
    }

    empty.hidden = data.length !== 0;
}

function resetForm() {
    editId = null;
    form.reset();
    pilihMk.disabled = false;
    pilihRuangan.value = "";
    panelTitle.textContent = "Tambah Kelas";
    submitBtn.textContent = "Simpan";
    formError.hidden = true;
}

// masuk mode edit (kode_mk dikunci biar gak diubah)
function mulaiEdit(kelas) {
    editId = kelas.id_kelas;
    pilihMk.value = kelas.kode_mk;
    pilihMk.disabled = true;
    inputNama.value = kelas.nama_kelas;
    pilihDosen.value = String(kelas.dosen.id_user);
    pilihRuangan.value = kelas.id_ruangan ? String(kelas.id_ruangan) : "";
    inputKuota.value = kelas.kuota;
    panelTitle.textContent = "Edit Kelas " + kelas.nama_kelas;
    submitBtn.textContent = "Simpan Perubahan";
    formError.hidden = true;
    formSukses.hidden = true;
    formPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ambil data matkul, dosen, ruangan, & mahasiswa buat isi dropdown form
async function muatPilihan() {
    const [resMk, resDosen, resRuang, resMhs] = await Promise.all([
        fetch("/api/matakuliah"),
        fetch("/api/user?role=DOSEN"),
        fetch("/api/ruangan"),
        fetch("/api/user?role=MAHASISWA")
    ]);

    const [mk, dosen, ruang, mhs] = await Promise.all([resMk.json(), resDosen.json(), resRuang.json(), resMhs.json()]);

    pilihMk.replaceChildren(...(mk.data || []).map((m) => {
        const opt = document.createElement("option");
        opt.value = m.kode_mk;
        opt.textContent = m.kode_mk + " - " + m.nama_mk;
        return opt;
    }));

    pilihDosen.replaceChildren(...(dosen.data || []).map((d) => {
        const opt = document.createElement("option");
        opt.value = d.id_user;
        opt.textContent = d.nama + (d.dosen ? " (" + d.dosen.NIP + ")" : "");
        return opt;
    }));

    const blankRoom = document.createElement("option");
    blankRoom.value = "";
    blankRoom.textContent = "-- Tidak dipilih --";
    pilihRuangan.replaceChildren(blankRoom, ...(ruang.data || []).map((r) => {
        const opt = document.createElement("option");
        opt.value = r.id_ruangan;
        opt.textContent = r.nama_ruangan;
        return opt;
    }));

    pilihMhsTambah.replaceChildren(...(mhs.data || []).map((u) => {
        const opt = document.createElement("option");
        opt.value = u.id_user;
        opt.textContent = `${u.mahasiswa?.NPM ?? "-"} - ${u.nama}`;
        return opt;
    }));
}

// buka panel kelola anggota buat kelas yg dipilih
async function bukaAnggota(kelas) {
    anggotaKelasId = kelas.id_kelas;
    anggotaTitle.textContent = `Anggota Kelas ${kelas.kode_mk} ${kelas.nama_kelas}`;
    anggotaError.hidden = true;
    anggotaPanel.hidden = false;
    await loadAnggota();
    anggotaPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

// muat daftar mahasiswa di kelas & pasang tombol keluarkan
async function loadAnggota() {
    if (!anggotaKelasId) return;
    const res = await fetch(`/api/kelas/${anggotaKelasId}/anggota`);
    const json = await res.json();
    const list = json.data || [];
    tbodyAnggota.replaceChildren();
    for (const a of list) {
        const tr = document.createElement("tr");
        const act = document.createElement("td");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-danger";
        btn.textContent = "Keluarkan";
        btn.addEventListener("click", async () => {
            if (!confirm(`Keluarkan ${a.mahasiswa.user.nama} dari kelas ini?`)) return;
            anggotaError.hidden = true;
            const r = await fetch(`/api/kelas/${anggotaKelasId}/anggota`, {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ids: [a.id_mahasiswa] })
            });
            const j = await r.json();
            if (!r.ok || j.gagal?.length) {
                showAlert(anggotaError, j.gagal?.[0]?.alasan || j.message || "Gagal mengeluarkan mahasiswa.");
                return;
            }
            await Promise.all([loadAnggota(), load()]);
        });
        act.append(btn);
        tr.append(
            createCell(a.mahasiswa.NPM),
            createCell(a.mahasiswa.user.nama),
            createCell(a.mahasiswa.user.email),
            act
        );
        tbodyAnggota.append(tr);
    }
    emptyAnggota.hidden = list.length !== 0;
}

document.getElementById("tutupAnggotaBtn").addEventListener("click", () => {
    anggotaPanel.hidden = true;
    anggotaKelasId = null;
});

// tambahin mahasiswa terpilih ke anggota kelas
document.getElementById("btnTambahAnggota").addEventListener("click", async () => {
    if (!anggotaKelasId) return;
    anggotaError.hidden = true;
    const id_mhs = Number(pilihMhsTambah.value);
    if (!Number.isInteger(id_mhs)) return;
    const res = await fetch(`/api/kelas/${anggotaKelasId}/anggota`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [id_mhs] })
    });
    const json = await res.json();
    if (!res.ok || json.gagal?.length) {
        showAlert(anggotaError, json.gagal?.[0]?.alasan || json.message || "Gagal menambahkan mahasiswa.");
        return;
    }
    await Promise.all([loadAnggota(), load()]);
});

// ambil daftar kelas dari backend lalu render tabel
async function load() {
    listError.hidden = true;
    try {
        const res = await fetch("/api/kelas");
        if (res.status === 401) { location.replace("/login.html"); return; }

        const json = await res.json();
        if (!res.ok) throw new Error(json.message);

        data = json.data;
        render();
    } catch {
        showAlert(listError, "Daftar kelas tidak dapat diambil. Coba muat ulang halaman.");
    }
}

// hapus kelas beserta anggota yg nempel di dalamnya
async function hapus(kelas) {
    const pesan = "Hapus kelas " + kelas.nama_kelas + " (" + kelas.kode_mk + ")?\n\nAnggota kelas ikut dilepas dan tidak dapat dikembalikan.";
    if (!confirm(pesan)) return;

    listError.hidden = true;
    try {
        const res = await fetch("/api/kelas/" + kelas.id_kelas, { method: "DELETE" });
        if (res.status === 401) { location.replace("/login.html"); return; }

        const json = await res.json();
        if (!res.ok) { showAlert(listError, json.message || "Gagal menghapus kelas."); return; }

        if (editId === kelas.id_kelas) resetForm();
        await load();
    } catch {
        showAlert(listError, "Tidak dapat terhubung dengan server.");
    }
}

document.getElementById("tambahBtn").addEventListener("click", () => {
    resetForm();
    formPanel.scrollIntoView({ behavior: "smooth", block: "start" });
});

// handle submit tambah atau update kelas
form.addEventListener("submit", async (event) => {
    event.preventDefault();
    formError.hidden = true;
    formSukses.hidden = true;

    const kode_mk = pilihMk.value;
    const nama = inputNama.value.trim();
    const id_dosen = Number(pilihDosen.value);
    const id_ruangan = pilihRuangan.value ? Number(pilihRuangan.value) : null;
    const kuota = Number(inputKuota.value);

    if (!nama || nama.length > 5) { showAlert(formError, "Nama kelas wajib diisi, maksimal 5 karakter."); return; }
    if (!Number.isInteger(kuota) || kuota <= 0) { showAlert(formError, "Kuota harus bilangan bulat lebih dari 0."); return; }
    if (!Number.isInteger(id_dosen)) { showAlert(formError, "Pilih dosen pengampu."); return; }
    if (editId === null && !kode_mk) { showAlert(formError, "Pilih mata kuliah."); return; }

    const sedangEdit = editId !== null;
    submitBtn.disabled = true; // biar gak spam submit selama request jalan

    try {
        const res = await fetch(sedangEdit ? "/api/kelas/" + editId : "/api/kelas", {
            method: sedangEdit ? "PATCH" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(sedangEdit
                ? { nama_kelas: nama, id_dosen, id_ruangan, kuota }
                : { kode_mk, nama_kelas: nama, id_dosen, id_ruangan, kuota })
        });
        if (res.status === 401) { location.replace("/login.html"); return; }

        const json = await res.json();
        if (!res.ok) { showAlert(formError, json.message || "Gagal menyimpan kelas."); return; }

        resetForm();
        await load();

        formSukses.textContent = sedangEdit
            ? "Kelas " + nama + " berhasil diperbarui."
            : "Kelas " + nama + " berhasil ditambahkan.";
        formSukses.hidden = false;
    } catch {
        showAlert(formError, "Tidak dapat terhubung dengan server.");
    } finally {
        submitBtn.disabled = false;
    }
});

// untuk tombol logout
document.getElementById("logout").addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    location.replace("/login.html");
});

await muatPilihan();
await load();