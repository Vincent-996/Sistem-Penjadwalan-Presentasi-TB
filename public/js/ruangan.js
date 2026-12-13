import { ambilUser } from "./guard.js";
import { identifyCSV } from "./import-csv.js";
const PER_HALAMAN = 10;
await ambilUser("ADMIN");

const tbody = document.getElementById("tbody");
const empty = document.getElementById("empty");
const pagination = document.getElementById("pagination");
const hapusBtn = document.getElementById("hapusBtn");
const pilihHalaman = document.getElementById("pilihHalaman");
const listError = document.getElementById("listError");
const formError = document.getElementById("formError");
const formSukses = document.getElementById("formSukses");
const form = document.getElementById("formRuangan");
const formPanel = document.getElementById("formPanel");
const panelTitle = document.getElementById("panelTitle");
const submitBtn = document.getElementById("submitBtn");
const namaInput = document.getElementById("namaRuangan");
const kapasitasInput = document.getElementById("kapasitasRuangan");
const cari = document.getElementById("cari");

let data = [];
let halaman = 1;
let kataCari = "";
let editId = null; // null = mode tambah, isi id = mode edit
const terpilih = new Set(); // nyimpen id ruangan yg dicentang buat hapus massal

function showAlert(element, message) {
    element.hidden = false;
    element.querySelector(".alert-body").textContent = message;
}

function createCell(teks) {
    const cell = document.createElement("td");
    cell.textContent = teks;
    return cell;
}

// filter ruangan sesuai keyword pencarian
function visibleRows() {
    if (!kataCari) return data;
    return data.filter((ruangan) =>
        ruangan.nama_ruangan.toLowerCase().includes(kataCari)
    );
}

function pageRows() {
    const mulai = (halaman - 1) * PER_HALAMAN;
    return visibleRows().slice(mulai, mulai + PER_HALAMAN);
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

function checkCell(ruangan) {
    const cell = document.createElement("td");
    cell.className = "col-check";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.dataset.id = ruangan.id_ruangan;
    checkbox.checked = terpilih.has(ruangan.id_ruangan);
    checkbox.setAttribute("aria-label", `Pilih ${ruangan.nama_ruangan}`);
    cell.append(checkbox);

    return cell;
}

function actionCell(ruangan) {
    const cell = document.createElement("td");
    cell.className = "table-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "btn-ghost";
    editButton.textContent = "Edit";
    editButton.addEventListener("click", () => startEdit(ruangan));
    cell.append(editButton);

    return cell;
}

// render tabel ruangan per halaman & sinkronin tombol hapus / checkbox
function render() {
    const total = Math.max(1, Math.ceil(visibleRows().length / PER_HALAMAN));
    halaman = Math.min(halaman, total);

    const baris = pageRows();
    tbody.replaceChildren();
    for (const ruangan of baris) {
        const row = document.createElement("tr");
        if (terpilih.has(ruangan.id_ruangan)) row.classList.add("is-selected");

        row.append(
            checkCell(ruangan),
            createCell(ruangan.nama_ruangan),
            createCell(ruangan.kapasitas_ruangan === null ? "-" : String(ruangan.kapasitas_ruangan)),
            actionCell(ruangan)
        );
        tbody.append(row);
    }

    empty.textContent = data.length === 0 ? "Belum ada ruangan." : "Tidak ada ruangan yang cocok.";
    empty.hidden = baris.length !== 0;

    hapusBtn.disabled = terpilih.size === 0;
    pilihHalaman.disabled = baris.length === 0;
    pilihHalaman.checked = baris.length > 0
        && baris.every((ruangan) => terpilih.has(ruangan.id_ruangan));

    renderPagination(total);
}

function resetForm() {
    editId = null;
    form.reset();
    panelTitle.textContent = "Tambah Ruangan";
    submitBtn.textContent = "Simpan";
    formError.hidden = true;
}

// isi form dengan data ruangan yg mau diedit lalu scroll ke panel form
function startEdit(ruangan) {
    editId = ruangan.id_ruangan;
    namaInput.value = ruangan.nama_ruangan;
    kapasitasInput.value = ruangan.kapasitas_ruangan === null ? "" : ruangan.kapasitas_ruangan;
    panelTitle.textContent = "Edit Ruangan";
    submitBtn.textContent = "Simpan Perubahan";
    formError.hidden = true;
    formSukses.hidden = true;
    formPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    namaInput.focus({ preventScroll: true });
}

// ambil daftar ruangan dari backend lalu refresh tabel
async function load() {
    listError.hidden = true;
    try {
        const res = await fetch("/api/ruangan");
        if (res.status === 401) { location.replace("/login.html"); return; }

        const json = await res.json();
        if (!res.ok) throw new Error(json.message);

        data = json.data;
        terpilih.clear();
        render();
    } catch {
        showAlert(listError, "Daftar ruangan tidak dapat diambil. Coba muat ulang halaman.");
    }
}

// hapus ruangan yg dicentang satu-satu
async function deleteSelected() {
    const daftarId = [...terpilih];
    const pesan = `Hapus ${daftarId.length} ruangan terpilih?\n\nRuangan yang sudah dipakai jadwal tidak dapat dihapus, dan kelas yang memakainya akan kehilangan ruangan.`;
    if (!confirm(pesan)) return;

    hapusBtn.disabled = true;
    listError.hidden = true;
    try {
        for (const id of daftarId) {
            const res = await fetch(`/api/ruangan/${id}`, { method: "DELETE" });
            if (res.status === 401) { location.replace("/login.html"); return; }

            const json = await res.json();
            if (!res.ok) throw new Error(json.message);
        }

        if (editId !== null && terpilih.has(editId)) resetForm(); // reset form kalau ruangan yg lagi diedit ikut kehapus
        await load();
    } catch (error) {
        showAlert(listError, error.message || "Gagal menghapus ruangan.");
        hapusBtn.disabled = terpilih.size === 0;
    }
}

// update Set terpilih pas checkbox baris dicentang
tbody.addEventListener("change", (event) => {
    if (event.target.type !== "checkbox") return;

    const id = Number(event.target.dataset.id);
    if (event.target.checked) terpilih.add(id);
    else terpilih.delete(id);

    event.target.closest("tr").classList.toggle("is-selected", event.target.checked);
    hapusBtn.disabled = terpilih.size === 0;

    const baris = pageRows();
    pilihHalaman.checked = baris.length > 0
        && baris.every((ruangan) => terpilih.has(ruangan.id_ruangan));
});

// centang atau batalin semua baris di halaman aktif
pilihHalaman.addEventListener("change", () => {
    for (const ruangan of pageRows()) {
        if (pilihHalaman.checked) terpilih.add(ruangan.id_ruangan);
        else terpilih.delete(ruangan.id_ruangan);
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
    namaInput.focus({ preventScroll: true });
});

// handle submit tambah atau edit ruangan
form.addEventListener("submit", async (event) => {
    event.preventDefault();
    formError.hidden = true;
    formSukses.hidden = true;

    const nama = namaInput.value.trim();
    const kapasitas = kapasitasInput.value.trim();

    if (!nama) {
        showAlert(formError, "Nama ruangan harus diisi.");
        return;
    }
    if (kapasitas && (!Number.isInteger(Number(kapasitas)) || Number(kapasitas) <= 0)) {
        showAlert(formError, "Kapasitas harus bilangan bulat lebih dari 0.");
        return;
    }

    const sedangEdit = editId !== null;
    const body = sedangEdit
        ? { nama_ruangan: nama, ...(kapasitas ? { kapasitas_ruangan: Number(kapasitas) } : {}) }
        : { nama_ruangan: nama, ...(kapasitas ? { kapasitas_ruangan: Number(kapasitas) } : {}) };

    submitBtn.disabled = true; // biar gak spam submit selama request jalan
    try {
        const res = await fetch(
            sedangEdit ? `/api/ruangan/${editId}` : "/api/ruangan",
            {
                method: sedangEdit ? "PATCH" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body)
            }
        );
        if (res.status === 401) { location.replace("/login.html"); return; }

        const json = await res.json();
        if (!res.ok) {
            showAlert(formError, json.message || "Gagal menyimpan ruangan.");
            return;
        }

        resetForm();
        await load();

        formSukses.textContent = sedangEdit ? `Ruangan ${nama} berhasil diperbarui.` : `Ruangan ${nama} berhasil ditambahkan.`;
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

await load();