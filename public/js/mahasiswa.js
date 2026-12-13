import { ambilUser } from "./guard.js";
import { identifyCSV } from "./import-csv.js";
const PER_HALAMAN = 10;
await ambilUser("ADMIN");

const tbody = document.getElementById("tbody");
const pagination = document.getElementById("pagination");
const empty = document.getElementById("empty");
const hapusBtn = document.getElementById("hapusBtn");
const pilihHalaman = document.getElementById("pilihHalaman");
const listError = document.getElementById("listError");
const formError = document.getElementById("formError");
const formSukses = document.getElementById("formSukses");
const form = document.getElementById("tambahForm");
const formPanel = document.getElementById("formPanel");
const namaInput = document.getElementById("nama");

let data = [];
let halaman = 1;
const terpilih = new Set(); // nyimpen id mahasiswa yg dicentang buat hapus massal

function showAlert(element, message) {
    element.hidden = false;
    element.querySelector(".alert-body").textContent = message;
}

function classLabel(mahasiswa) {
    if (!mahasiswa || mahasiswa.anggotaKelas.length === 0) return "-";
    return mahasiswa.anggotaKelas
        .map((anggota) => `${anggota.kelas.mataKuliah.nama_mk} ${anggota.kelas.nama_kelas}`)
        .join(", ");
}

function createCell(teks) {
    const cell = document.createElement("td");
    cell.textContent = teks;
    return cell;
}

function pageRows() {
    const mulai = (halaman - 1) * PER_HALAMAN;
    return data.slice(mulai, mulai + PER_HALAMAN);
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

function renderPagination() {
    const total = Math.max(1, Math.ceil(data.length / PER_HALAMAN));
    const info = document.createElement("span");
    info.className = "page-info";
    info.textContent = `Halaman ${halaman} dari ${total}`;

    pagination.replaceChildren(
        pageButton("Sebelumnya", halaman > 1, () => { halaman -= 1; render(); }),
        info,
        pageButton("Berikutnya", halaman < total, () => { halaman += 1; render(); })
    );
}

// render baris tabel per halaman & sinkronin tombol hapus / checkbox
function render() {
    const baris = pageRows();

    tbody.replaceChildren();
    for (const user of baris) {
        const row = document.createElement("tr");
        if (terpilih.has(user.id_user)) row.classList.add("is-selected");

        const checkCell = document.createElement("td");
        checkCell.className = "col-check";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.dataset.id = user.id_user;
        checkbox.checked = terpilih.has(user.id_user);
        checkbox.setAttribute("aria-label", `Pilih ${user.nama}`);
        checkCell.append(checkbox);

        const aksiCell = document.createElement("td");
        aksiCell.className = "table-actions";
        const unlockBtn = document.createElement("button");
        unlockBtn.type = "button";
        unlockBtn.className = "btn-ghost";
        unlockBtn.textContent = "Buka Kunci Kelas";
        // buka kunci pilihan kelas biar mahasiswa bisa edit jadwal lagi
        unlockBtn.addEventListener("click", async () => {
            if (!confirm(`Buka kunci pilihan kelas untuk ${user.nama}?`)) return;
            const r = await fetch(`/api/user/${user.id_user}/reset-kelas`, { method: "PATCH" });
            const j = await r.json();
            if (!r.ok) return showAlert(listError, j.message || "Gagal membuka kunci kelas.");
            formSukses.textContent = `Kunci pilihan kelas untuk ${user.nama} berhasil dibuka.`;
            formSukses.hidden = false;
            await load();
        });
        aksiCell.append(unlockBtn);

        row.append(
            checkCell,
            createCell(user.nama),
            createCell(user.mahasiswa ? user.mahasiswa.NPM : "-"),
            createCell(user.email),
            createCell(classLabel(user.mahasiswa)),
            createCell(user.perlu_ganti_password ? "Password sementara" : "Aktif"),
            aksiCell
        );
        tbody.append(row);
    }

    empty.hidden = data.length !== 0;
    hapusBtn.disabled = terpilih.size === 0;
    pilihHalaman.disabled = baris.length === 0;
    pilihHalaman.checked = baris.length > 0 && baris.every((user) => terpilih.has(user.id_user));
    renderPagination();
}

// ambil daftar mahasiswa dari backend lalu refresh tabel
async function load() {
    listError.hidden = true;
    try {
        const res = await fetch("/api/user?role=MAHASISWA");
        if (res.status === 401) { location.replace("/login.html"); return; }

        const json = await res.json();
        if (!res.ok) throw new Error(json.message);

        data = json.data;
        terpilih.clear();
        halaman = Math.min(halaman, Math.max(1, Math.ceil(data.length / PER_HALAMAN))); // jaga halaman gak out-of-range kalau abis hapus data
        render();
    } catch {
        showAlert(listError, "Daftar mahasiswa tidak dapat diambil. Coba muat ulang halaman.");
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
    pilihHalaman.checked = baris.length > 0 && baris.every((user) => terpilih.has(user.id_user));
});

// centang atau batalin semua baris di halaman aktif
pilihHalaman.addEventListener("change", () => {
    for (const user of pageRows()) {
        if (pilihHalaman.checked) terpilih.add(user.id_user);
        else terpilih.delete(user.id_user);
    }
    render();
});

// hapus akun mahasiswa yg dicentang secara massal
hapusBtn.addEventListener("click", async () => {
    const ids = [...terpilih];
    if (!confirm(`Hapus ${ids.length} akun mahasiswa?`)) return;

    hapusBtn.disabled = true;
    listError.hidden = true;
    try {
        const res = await fetch("/api/user", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids })
        });
        if (res.status === 401) { location.replace("/login.html"); return; }

        const json = await res.json();
        if (!res.ok) throw new Error(json.message);

        await load();
    } catch (error) {
        showAlert(listError, error.message || "Gagal menghapus akun.");
        hapusBtn.disabled = terpilih.size === 0;
    }
});

document.getElementById("tambahBtn").addEventListener("click", () => {
    formPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    namaInput.focus({ preventScroll: true });
});

// handle submit form tambah akun mahasiswa baru
form.addEventListener("submit", async (event) => {
    event.preventDefault();
    formError.hidden = true;
    formSukses.hidden = true;

    const nama = namaInput.value.trim();
    const npm = document.getElementById("npm").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    // validasi input frontend sebelum dikirim
    if (!nama || !npm || !email || !password) {
        showAlert(formError, "Semua kolom harus diisi.");
        return;
    }
    if (!/^\d{10}$/.test(npm)) {
        showAlert(formError, "NPM harus 10 digit angka.");
        return;
    }
    if (password.length < 8) {
        showAlert(formError, "Password sementara minimal 8 karakter.");
        return;
    }

    const submitBtn = form.querySelector("button[type=submit]");
    submitBtn.disabled = true; // biar gak spam submit selama request jalan
    try {
        const res = await fetch("/api/user", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ nama, email, password, role: "MAHASISWA", npm })
        });
        if (res.status === 401) { location.replace("/login.html"); return; }

        const json = await res.json();
        if (!res.ok) {
            showAlert(formError, json.message || "Gagal membuat akun.");
            return;
        }

        form.reset();
        await load();

        formSukses.textContent = `Akun ${nama} berhasil dibuat.`;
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