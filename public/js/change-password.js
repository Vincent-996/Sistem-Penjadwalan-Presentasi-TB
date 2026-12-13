const form = document.getElementById("pwForm");
const oldPass = document.getElementById("oldPass");
const newPass = document.getElementById("newPass");
const confirmPass = document.getElementById("confirmPass");
const msg = document.getElementById("pwMessage");
const submitBtn = form.querySelector("button[type=submit]");

// helper untuk menunjukkan error yg diterima dari backend
function showError(title, message) {
    msg.hidden = false;
    msg.querySelector(".alert-title").textContent = title;
    msg.querySelector(".alert-body").textContent = message;
}

if (new URLSearchParams(location.search).get("mode") === "manual") { // kalo user mau ganti password lagi setelah pertama kali, gak perlu ada callout
    document.getElementById("pwCallout").hidden = true;
}

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    msg.hidden = true;

    const lama = oldPass.value;
    const baru = newPass.value;

    // validasi frontend (validasi bakal dilakukan di backend juga)
    if (!lama || !baru || !confirmPass.value) {
        return showError("Gagal menyimpan", "Semua kolom harus diisi.");
    }
    if (baru.length < 8) {
        return showError("Gagal menyimpan", "Password baru minimal 8 karakter.");
    }
    if (!/[A-Za-z]/.test(baru) || !/[0-9]/.test(baru)) {
        return showError("Gagal menyimpan", "Password baru harus kombinasi huruf dan angka.");
    }
    if (baru !== confirmPass.value) {
        return showError("Gagal menyimpan", "Konfirmasi password tidak cocok.");
    }

    submitBtn.disabled = true; // agar user gak spam submit, nunggu proses selesai dulu
    try {
        const req = await fetch("/api/auth/change-password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ oldPass: lama, newPass: baru })
        });
        const res = await req.json();

        if (!req.ok) { // kalo gagal, cukup hapus password lama buat di reenter
            showError("Gagal menyimpan", res.message);
            oldPass.value = "";
            return;
        }

        msg.classList.add("alert-success");
        showError("Berhasil", res.message || "Password berhasil diganti, silahkan login kembali.");
        setTimeout(() => location.replace("/login.html"), 1200); // jeda biar notifnya kebaca dulu sebelum login lagi
    } catch {
        showError("Gagal terhubung", "Tidak dapat terhubung dengan server.");
    } finally {
        submitBtn.disabled = false;
    }
});