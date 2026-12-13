import { ambilUser } from "./guard.js";

await ambilUser("ADMIN");

const kategoriEl = document.getElementById("kategori");
const fileInput = document.getElementById("fileInput");
const form = document.getElementById("importForm");
const submitBtn = document.getElementById("submitBtn");
const errorBox = document.getElementById("importError");
const errorBody = document.getElementById("importErrorBody");
const successBox = document.getElementById("importSuccess");
const formatTitle = document.getElementById("formatTitle");
const formatDetail = document.getElementById("formatDetail");
const dlXlsx = document.getElementById("dlXlsx");
const dlCsv = document.getElementById("dlCsv");

let templates = {};

// update link template & info kolom wajib/opsional sesuai kategori
function updateFormatInfo() {
    const kat = kategoriEl.value;
    dlXlsx.href = `/api/import/template/${kat}`;
    dlCsv.href = `/api/import/template/${kat}?format=csv`;
    const tpl = templates[kat];
    if (!tpl) return;
    const cols = [...tpl.required, ...tpl.optional.map((o) => `${o} (opsional)`)];
    formatTitle.textContent = `Kolom Wajib & Opsional (${kat.toUpperCase()})`;
    formatDetail.textContent = `Kolom: ${cols.join(", ")}. ${tpl.deskripsi}`;
}

// ambil daftar template kolom dari backend pas halaman dibuka
try {
    const res = await fetch("/api/import/templates");
    if (res.ok) {
        const json = await res.json();
        templates = json.data || {};
        updateFormatInfo();
    }
} catch { } // ignore

kategoriEl.addEventListener("change", () => {
    errorBox.hidden = true;
    successBox.hidden = true;
    updateFormatInfo();
});

// handle submit upload file import
form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorBox.hidden = true;
    successBox.hidden = true;

    // cek file udah dipilih & ukurannya maksimal 10 MB
    const file = fileInput.files?.[0];
    if (!file) {
        errorBody.textContent = "Pilih berkas Excel (.xlsx/.xls) atau CSV terlebih dahulu.";
        errorBox.hidden = false;
        return;
    }
    if (file.size > 10 * 1024 * 1024) {
        errorBody.textContent = "Ukuran berkas melebihi batas maksimal 10 MB.";
        errorBox.hidden = false;
        return;
    }

    const fd = new FormData();
    fd.append("file", file);
    submitBtn.disabled = true; // biar gak spam submit selama upload diproses
    submitBtn.textContent = "Memproses...";

    try {
        const res = await fetch(`/api/import/${kategoriEl.value}`, { method: "POST", body: fd });
        if (res.status === 401) { location.replace("/login.html"); return; }
        const json = await res.json();

        if (!res.ok) {
            // tampilin detail error per baris kalau ada (dibatesin 5)
            errorBody.textContent = json.details?.length
                ? json.details.slice(0, 5).join(" | ")
                : (json.message || "Format Tidak Sesuai");
            errorBox.hidden = false;
            return;
        }

        successBox.textContent = json.message || "Data berhasil diimpor.";
        successBox.hidden = false;
        form.reset();
        updateFormatInfo();
    } catch {
        errorBody.textContent = "Tidak dapat terhubung ke server.";
        errorBox.hidden = false;
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Import Data";
    }
});

// untuk tombol logout
document.getElementById("logout").addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    location.replace("/login.html");
});
