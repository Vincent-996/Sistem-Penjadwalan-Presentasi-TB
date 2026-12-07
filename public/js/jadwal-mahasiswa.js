const formJadwal = document.getElementById("formJadwalKuliah");
const errorAlert = document.getElementById("jadwalError");
const errorTitle = document.getElementById("jadwalErrorTitle");
const errorBody = document.getElementById("jadwalErrorBody");
const successAlert = document.getElementById("jadwalSuccess");
const successBody = document.getElementById("jadwalSuccessBody");

function tampilkanError(pesan) {
    if (successAlert) successAlert.hidden = true;
    if (errorTitle) errorTitle.textContent = "Validasi Jadwal";
    if (errorBody) errorBody.textContent = pesan;
    if (errorAlert) errorAlert.hidden = false;
}

function tampilkanSukses(pesan) {
    if (errorAlert) errorAlert.hidden = true;
    if (successBody) successBody.textContent = pesan;
    if (successAlert) successAlert.hidden = false;
}

// Interaksi pilih kelas & checkbox per kartu mata kuliah
document.querySelectorAll(".matkul_card").forEach((card) => {
    const checkbox = card.querySelector(".subscribe");
    const tombolKelasList = card.querySelectorAll(".btn_kelas");

    tombolKelasList.forEach((btn) => {
        btn.addEventListener("click", () => {
            // Reset pilihan kelas di matkul ini, lalu aktifkan yang diklik
            tombolKelasList.forEach((b) => b.classList.remove("kelas_terpilih"));
            btn.classList.add("kelas_terpilih");

            // Otomatis centang mata kuliah saat kelas dipilih
            if (checkbox) checkbox.checked = true;
        });
    });

    checkbox?.addEventListener("change", () => {
        if (!checkbox.checked) {
            tombolKelasList.forEach((b) => b.classList.remove("kelas_terpilih"));
        }
    });
});

// Handle submit form
formJadwal?.addEventListener("submit", (event) => {
    event.preventDefault();

    const payload = [];
    let adaMatkulTanpaKelas = "";

    document.querySelectorAll(".matkul_card").forEach((card) => {
        const checkbox = card.querySelector(".subscribe");
        if (!checkbox?.checked) return;

        const kodeMatkul = card.dataset.kodeMatkul || card.querySelector(".kode_matkul")?.textContent?.trim();
        const kelasAktifBtn = card.querySelector(".btn_kelas.kelas_terpilih");
        const kelas = kelasAktifBtn?.dataset.kelas || null;

        if (!kelas) {
            adaMatkulTanpaKelas = kodeMatkul || "mata kuliah terpilih";
            return;
        }

        payload.push({
            kode_matkul: kodeMatkul,
            kelas: kelas,
        });
    });

    if (adaMatkulTanpaKelas) {
        tampilkanError(`Pilih salah satu kelas untuk mata kuliah ${adaMatkulTanpaKelas}.`);
        return;
    }

    if (payload.length === 0) {
        tampilkanError("Pilih minimal satu mata kuliah dan kelasnya terlebih dahulu.");
        return;
    }

    tampilkanSukses("Jadwal berhasil disimpan");
    console.log("Payload jadwal yang akan dikirim:", payload);
    // Nanti kalau endpoint sudah siap, kirim `JSON.stringify({ jadwal: payload })` via fetch()
});