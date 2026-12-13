import { ambilUser } from "./guard.js";
import { identifyCSV } from "./import-csv.js";
const PER_HALAMAN = 10;
await ambilUser("ADMIN");

const tbody = document.getElementById("tbody");
const empty = document.getElementById("empty");
const pagination = document.getElementById("pagination");
const hapusBtn = document.getElementById("hapusBtn");
const pilihHalaman = document.getElementById("pilihHalaman");
const cari = document.getElementById("cari");
const listError = document.getElementById("listError");
const formError = document.getElementById("formError");
const formSukses = document.getElementById("formSukses");
const form = document.getElementById("formMataKuliah");
const formPanel = document.getElementById("formPanel");
const panelTitle = document.getElementById("panelTitle");
const submitBtn = document.getElementById("submitBtn");
const kodeMkInput = document.getElementById("kodeMk");
const namaMkInput = document.getElementById("namaMk");
const sksInput = document.getElementById("sks");
const banyakKelasInput = document.getElementById("banyakKelas");
const wrapBanyakKelas = document.getElementById("wrapBanyakKelas");
const kelasContainer = document.getElementById("kelasContainer");

let data = [];
let dosenList = [];
let ruanganList = [];
let halaman = 1;
let kataCari = "";
let editKode = null; // kode_mk yg lagi diedit, null berarti tambah baru
const terpilih = new Set(); // nyimpen kode_mk yg dicentang buat hapus massal

// ambil list dosen & ruangan buat dropdown pas bikin kelas otomatis
async function muatDosenDanRuangan() {
    try {
        const [rD, rR] = await Promise.all([fetch("/api/user?role=DOSEN"), fetch("/api/ruangan")]);
        if (rD.ok) dosenList = (await rD.json()).data || [];
        if (rR.ok) ruanganList = (await rR.json()).data || [];
    } catch { } // ignore
}

// generate baris input kelas otomatis pas nambah matkul baru (maks 10)
function renderKelasInputs() {
    const count = Number(banyakKelasInput.value || 0);
    kelasContainer.replaceChildren();
    if (editKode !== null || !Number.isInteger(count) || count <= 0) return;

    for (let i = 0; i < Math.min(count, 10); i++) {
        const huruf = String.fromCharCode(65 + i);
        const row = document.createElement("div");
        row.className = "form-grid";
        row.style.padding = "8px";
        row.style.border = "1px solid var(--card-border)";
        row.style.borderRadius = "6px";
        row.dataset.kelasIdx = String(i);

        const dosenOpts = dosenList.map((d) => `<option value="${d.id_user}">${d.nama}</option>`).join("");
        const ruangOpts = `<option value="">-- Opsional --</option>` + ruanganList.map((r) => `<option value="${r.id_ruangan}">${r.nama_ruangan}</option>`).join("");

        row.innerHTML = `
            <div class="field"><label>Kelas ${huruf}</label><input class="inp-nama-kelas" value="${huruf}" maxlength="5"></div>
            <div class="field"><label>Dosen</label><select class="select-input inp-dosen-kelas">${dosenOpts}</select></div>
            <div class="field"><label>Ruangan</label><select class="select-input inp-ruangan-kelas">${ruangOpts}</select></div>
            <div class="field"><label>Kuota</label><input class="inp-kuota-kelas" type="number" min="1" value="40"></div>
        `;
        kelasContainer.append(row);
    }
}

banyakKelasInput.addEventListener("input", renderKelasInputs);

function showAlert(element, message) {
    element.hidden = false;
    element.querySelector(".alert-body").textContent = message;
}

function createCell(teks) {
    const cell = document.createElement("td");
    cell.textContent = teks;
    return cell;
}

// filter matkul berdasarkan nama atau kode
function visibleRows() {
    if (!kataCari) return data;
    return data.filter((mataKuliah) =>
        mataKuliah.nama_mk.toLowerCase().includes(kataCari) ||
        mataKuliah.kode_mk.toLowerCase().includes(kataCari)
    );
}

function pageRows(baris) {
    const mulai = (halaman - 1) * PER_HALAMAN;
    return baris.slice(mulai, mulai + PER_HALAMAN);
}

function pageButton(label, aktif, aksi) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "page-btn";
    button.textContent = label;
    button.disabled = !aktif;
    button.addEventListener("click", aksi);
    return button;
}

function renderPagination(total) {
    const info = document.createElement("span");
    info.className = "page-info";
    info.textContent = `Halaman ${halaman} dari ${total}`;

    pagination.replaceChildren(
        pageButton("Sebelumnya", halaman > 1, () => { halaman -= 1; render(); }),
        info,
        pageButton("Berikutnya", halaman < total, () => { halaman += 1; render(); })
    );
}

function checkCell(mataKuliah) {
    const cell = document.createElement("td");
    cell.className = "col-check";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.dataset.kode = mataKuliah.kode_mk;
    checkbox.checked = terpilih.has(mataKuliah.kode_mk);
    checkbox.setAttribute("aria-label", `Pilih ${mataKuliah.nama_mk}`);
    cell.append(checkbox);

    return cell;
}

function actionCell(mataKuliah) {
    const cell = document.createElement("td");
    cell.className = "table-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "btn-ghost";
    editButton.textContent = "Edit";
    editButton.addEventListener("click", () => startEdit(mataKuliah));

    const kelasLink = document.createElement("a");
    kelasLink.className = "btn-ghost";
    kelasLink.href = "./kelas.html";
    kelasLink.textContent = "Kelas";

    const ujianLink = document.createElement("a");
    ujianLink.className = "btn-ghost";
    ujianLink.href = "./jadwal.html";
    ujianLink.textContent = "Ujian";

    cell.append(editButton, kelasLink, ujianLink);

    return cell;
}

// render tabel matkul per halaman & sinkronin checkbox / hapus
function render() {
    const hasilCari = visibleRows();
    const total = Math.max(1, Math.ceil(hasilCari.length / PER_HALAMAN));
    halaman = Math.min(halaman, total);

    const baris = pageRows(hasilCari);
    tbody.replaceChildren();
    for (const mataKuliah of baris) {
        const row = document.createElement("tr");
        if (terpilih.has(mataKuliah.kode_mk)) row.classList.add("is-selected");

        row.append(
            checkCell(mataKuliah),
            createCell(mataKuliah.kode_mk),
            createCell(mataKuliah.nama_mk),
            createCell(String(mataKuliah.sks)),
            createCell(String(mataKuliah._count.kelas)),
            actionCell(mataKuliah)
        );
        tbody.append(row);
    }

    empty.textContent = data.length === 0
        ? "Belum ada mata kuliah."
        : "Tidak ada mata kuliah yang cocok.";
    empty.hidden = baris.length !== 0;

    hapusBtn.disabled = terpilih.size === 0;
    pilihHalaman.disabled = baris.length === 0;
    pilihHalaman.checked = baris.length > 0
        && baris.every((mataKuliah) => terpilih.has(mataKuliah.kode_mk));

    renderPagination(total);
}

function resetForm() {
    editKode = null;
    form.reset();
    kodeMkInput.readOnly = false;
    wrapBanyakKelas.hidden = false;
    kelasContainer.replaceChildren();
    panelTitle.textContent = "Tambah Mata Kuliah";
    submitBtn.textContent = "Simpan";
    formError.hidden = true;
}

// isi form buat mode edit (kode_mk readonly & generate kelas disembunyiin)
function startEdit(mataKuliah) {
    editKode = mataKuliah.kode_mk;
    kodeMkInput.value = mataKuliah.kode_mk;
    kodeMkInput.readOnly = true;
    wrapBanyakKelas.hidden = true;
    kelasContainer.replaceChildren();
    namaMkInput.value = mataKuliah.nama_mk;
    sksInput.value = mataKuliah.sks;
    panelTitle.textContent = "Edit Mata Kuliah";
    submitBtn.textContent = "Simpan Perubahan";
    formError.hidden = true;
    formSukses.hidden = true;
    formPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    namaMkInput.focus({ preventScroll: true });
}

// ambil daftar matkul dari backend lalu refresh tabel
async function load() {
    listError.hidden = true;
    try {
        const res = await fetch("/api/matakuliah");
        if (res.status === 401) { location.replace("/login.html"); return; }

        const json = await res.json();
        if (!res.ok) throw new Error(json.message);

        data = json.data;
        terpilih.clear();
        render();
    } catch {
        showAlert(listError, "Daftar mata kuliah tidak dapat diambil. Coba muat ulang halaman.");
    }
}

// hapus matkul yg dicentang satu-satu
async function deleteSelected() {
    const daftarKode = [...terpilih];
    const pesan = `Hapus ${daftarKode.length} mata kuliah terpilih?\n\nSeluruh kelas dan jadwal ujian milik mata kuliah tersebut ikut terhapus dan tidak dapat dikembalikan.`;
    if (!confirm(pesan)) return;

    hapusBtn.disabled = true;
    listError.hidden = true;
    try {
        for (const kode of daftarKode) {
            const res = await fetch(`/api/matakuliah/${encodeURIComponent(kode)}`, {
                method: "DELETE"
            });
            if (res.status === 401) { location.replace("/login.html"); return; }

            const json = await res.json();
            if (!res.ok) throw new Error(json.message);
        }

        if (editKode !== null && terpilih.has(editKode)) resetForm(); // reset form kalau matkul yg lagi diedit ikut kehapus
        await load();
    } catch (error) {
        showAlert(listError, error.message || "Gagal menghapus mata kuliah.");
        hapusBtn.disabled = terpilih.size === 0;
    }
}

// update Set terpilih pas checkbox baris dicentang
tbody.addEventListener("change", (event) => {
    if (event.target.type !== "checkbox") return;

    const kode = event.target.dataset.kode;
    if (event.target.checked) terpilih.add(kode);
    else terpilih.delete(kode);

    event.target.closest("tr").classList.toggle("is-selected", event.target.checked);
    hapusBtn.disabled = terpilih.size === 0;

    const baris = pageRows(visibleRows());
    pilihHalaman.checked = baris.length > 0
        && baris.every((mataKuliah) => terpilih.has(mataKuliah.kode_mk));
});

// centang atau batalin semua baris di halaman aktif
pilihHalaman.addEventListener("change", () => {
    for (const mataKuliah of pageRows(visibleRows())) {
        if (pilihHalaman.checked) terpilih.add(mataKuliah.kode_mk);
        else terpilih.delete(mataKuliah.kode_mk);
    }
    render();
});

hapusBtn.addEventListener("click", deleteSelected);

cari.addEventListener("input", () => {
    kataCari = cari.value.trim().toLowerCase();
    halaman = 1;
    render();
});

document.getElementById("tambahBtn").addEventListener("click", () => {
    resetForm();
    formPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    kodeMkInput.focus({ preventScroll: true });
});

// handle submit tambah atau edit mata kuliah
form.addEventListener("submit", async (event) => {
    event.preventDefault();
    formError.hidden = true;
    formSukses.hidden = true;

    const kode = kodeMkInput.value.trim();
    const nama = namaMkInput.value.trim();
    const sks = Number(sksInput.value);

    if (!editKode && !kode) {
        showAlert(formError, "Kode MK harus diisi.");
        return;
    }
    if (!nama) {
        showAlert(formError, "Nama mata kuliah harus diisi.");
        return;
    }
    if (!Number.isInteger(sks) || sks <= 0) {
        showAlert(formError, "SKS harus bilangan bulat lebih dari 0.");
        return;
    }

    const sedangEdit = editKode !== null;
    let payload = sedangEdit
        ? { nama_mk: nama, sks }
        : { kode_mk: kode, nama_mk: nama, sks };

    // sekalian kirim daftar kelas awal kalau user isi banyak kelas
    if (!sedangEdit && kelasContainer.children.length > 0) {
        payload.kelas_list = [...kelasContainer.children].map((row) => ({
            nama_kelas: row.querySelector(".inp-nama-kelas").value.trim(),
            id_dosen: Number(row.querySelector(".inp-dosen-kelas").value),
            id_ruangan: row.querySelector(".inp-ruangan-kelas").value ? Number(row.querySelector(".inp-ruangan-kelas").value) : null,
            kuota: Number(row.querySelector(".inp-kuota-kelas").value)
        }));
    }

    submitBtn.disabled = true; // biar gak spam submit selama request jalan
    try {
        const res = await fetch(
            sedangEdit ? `/api/matakuliah/${encodeURIComponent(editKode)}` : "/api/matakuliah",
            {
                method: sedangEdit ? "PATCH" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            }
        );
        if (res.status === 401) { location.replace("/login.html"); return; }

        const json = await res.json();
        if (!res.ok) {
            showAlert(formError, json.message || "Gagal menyimpan mata kuliah.");
            return;
        }

        resetForm();
        await load();

        formSukses.textContent = sedangEdit
            ? `Mata kuliah ${nama} berhasil diperbarui.`
            : `Mata kuliah ${nama} berhasil ditambahkan.`;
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

document.getElementById("importBtn").addEventListener("click", identifyCSV);

await Promise.all([muatDosenDanRuangan(), load()]);