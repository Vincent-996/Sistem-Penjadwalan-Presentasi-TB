const form = document.getElementById("loginForm");

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const emailInput = document.getElementById("email");
    const passInput = document.getElementById("password");
    const errorP = document.getElementById("loginMessage");

    if (emailInput.value === "" || passInput.value === ""){
        errorP.textContent = "email dan password tidak boleh kosong";
        return;
    }

    const req = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json"},
        body: JSON.stringify({ email: emailInput.value, password: passInput.value }),
    });

    const res = await req.json();
    
    const success = req.status === 200;
    if (success) {
        window.location.href = "/";
    } else {
        errorP.textContent = res.message;
        passInput.value = "";
    }
});