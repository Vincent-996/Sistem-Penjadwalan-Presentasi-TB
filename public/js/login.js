const form = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passInput = document.getElementById("password");
const errorP = document.getElementById("loginMessage");
const submitBtn = form.querySelector("button[type=submit]");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// handle submit form login
form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearError();

    const email = emailInput.value.trim();
    const password = passInput.value.trim();

    // validasi input frontend sebelum dikirim
    if (!email || !password) {
        showError("Gagal masuk", "Email & Password tidak boleh kosong!");
        return;
    }

    if (!EMAIL_REGEX.test(email)) {
        showError("Gagal masuk", "Format email tidak valid!");
        return;
    }

    submitBtn.disabled = true; // biar gak spam submit selama request jalan
    try {
        const req = await fetch("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });

        const res = await req.json();

        if (!req.ok) { // kalau gagal login, kosongin input biar diisi ulang
            showError("Gagal masuk", res.message);
            emailInput.value = "";
            passInput.value = "";
            return;
        }

        window.location.href = res.perlu_ganti_password ? "/change-password.html" : "/"; // redirect ke ganti password kalau akun baru
    } catch {
        showError("Gagal terhubung", "Tidak dapat terhubung dengan server");
    } finally {
        submitBtn.disabled = false;
    }
});

// helper buat nampilin pesan error & border merah di input
function showError(title, message) {
    errorP.hidden = false;
    errorP.querySelector(".alert-title").textContent = title;
    errorP.querySelector(".alert-body").textContent = message;
    emailInput.classList.add("is-error");
    passInput.classList.add("is-error");
}

function clearError() {
    errorP.hidden = true;
    emailInput.classList.remove("is-error");
    passInput.classList.remove("is-error");
}