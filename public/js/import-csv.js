const pageCategory = {
    "dosen.html": "dosen",
    "mahasiswa.html": "mahasiswa",
    "ruangan.html": "ruangan",
    "matakuliah.html": "matakuliah",
    "kelas.html": "kelas"
};

// deteksi kategori default dari halaman yg lagi dibuka
function detectCategory() {
    const file = location.pathname.split("/").pop() || "";
    return pageCategory[file] || "matakuliah";
}

// bikin dan tampilkan modal popup untuk import Excel / CSV
export function identifyCSV(forcedCategory) {
    const defaultCat = typeof forcedCategory === "string" ? forcedCategory : detectCategory();

    const overlay = document.createElement("section");
    overlay.className = "popup-window";
    overlay.innerHTML = `
        <div class="form-panel" style="width: min(560px, 92vw); display: block; gap: 0;">
            <h2 class="panel-title">Import Data Excel / CSV</h2>
            <p class="panel-sub">Unggah file .xlsx, .xls, atau .csv sesuai template sistem (maks 10 MB).</p>

            <div class="field">
                <label for="modalImportKategori">Kategori Data</label>
                <select id="modalImportKategori" class="select-input">
                    <option value="dosen">Dosen</option>
                    <option value="mahasiswa">Mahasiswa</option>
                    <option value="ruangan">Ruangan</option>
                    <option value="matakuliah">Mata Kuliah</option>
                    <option value="kelas">Kelas</option>
                    <option value="jadwal">Jadwal Kuliah</option>
                    <option value="ujian">Jadwal Ujian</option>
                </select>
            </div>

            <div style="margin-bottom: 12px; display: flex; gap: 8px; flex-wrap: wrap;">
                <a id="modalDownloadXlsx" class="btn-ghost" href="/api/import/template/${defaultCat}" download>Unduh Template (.xlsx)</a>
                <a id="modalDownloadCsv" class="btn-ghost" href="/api/import/template/${defaultCat}?format=csv" download>Unduh Template (.csv)</a>
            </div>

            <div class="field">
                <label for="modalImportFile">Pilih File</label>
                <input id="modalImportFile" type="file" accept=".xlsx,.xls,.csv">
            </div>

            <div class="alert" id="modalImportErr" role="alert" hidden>
                <strong class="alert-title">Gagal Impor</strong>
                <span class="alert-body"></span>
            </div>
            <div class="alert alert-success" id="modalImportOk" role="status" hidden></div>

            <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px;">
                <button type="button" class="btn-ghost" id="modalImportCancel">Batal</button>
                <button type="button" class="btn-primary" id="modalImportSubmit">Unggah &amp; Impor</button>
            </div>
        </div>
    `;

    const sel = overlay.querySelector("#modalImportKategori");
    const dlXlsx = overlay.querySelector("#modalDownloadXlsx");
    const dlCsv = overlay.querySelector("#modalDownloadCsv");
    const fileInput = overlay.querySelector("#modalImportFile");
    const errBox = overlay.querySelector("#modalImportErr");
    const okBox = overlay.querySelector("#modalImportOk");
    const submitBtn = overlay.querySelector("#modalImportSubmit");
    const cancelBtn = overlay.querySelector("#modalImportCancel");

    // set kategori awal & update link template tiap dropdown berubah
    sel.value = defaultCat;
    sel.addEventListener("change", () => {
        dlXlsx.href = `/api/import/template/${sel.value}`;
        dlCsv.href = `/api/import/template/${sel.value}?format=csv`;
    });

    cancelBtn.addEventListener("click", () => overlay.remove());

    submitBtn.addEventListener("click", async () => {
        errBox.hidden = true;
        okBox.hidden = true;

        // validasi file harus ada & gak lewat batas 10 MB
        const file = fileInput.files?.[0];
        if (!file) {
            errBox.hidden = false;
            errBox.querySelector(".alert-body").textContent = "Pilih file .xlsx, .xls, atau .csv terlebih dahulu.";
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            errBox.hidden = false;
            errBox.querySelector(".alert-body").textContent = "Ukuran file melebihi batas maksimal 10 MB.";
            return;
        }

        const fd = new FormData();
        fd.append("file", file);
        submitBtn.disabled = true;
        submitBtn.textContent = "Memproses...";

        // upload file ke endpoint import sesuai kategori
        try {
            const res = await fetch(`/api/import/${sel.value}`, { method: "POST", body: fd });
            if (res.status === 401) { location.replace("/login.html"); return; }
            const json = await res.json();
            if (!res.ok) {
                errBox.hidden = false;
                errBox.querySelector(".alert-body").textContent = json.message || "Format Tidak Sesuai";
                return;
            }
            okBox.textContent = json.message || "Data berhasil diimpor";
            okBox.hidden = false;
            setTimeout(() => { // jeda bentar biar notif sukses kebaca sebelum reload
                overlay.remove();
                location.reload();
            }, 900);
        } catch {
            errBox.hidden = false;
            errBox.querySelector(".alert-body").textContent = "Tidak dapat terhubung ke server.";
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = "Unggah & Impor";
        }
    });

    document.body.appendChild(overlay);
}
