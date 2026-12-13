import { ambilUser } from "./guard.js";
import { setupNotifikasi } from "./notifikasi-ui.js";

const user = await ambilUser("MAHASISWA");
await setupNotifikasi("notifikasi"); // pasang notif di navbar

const selectKelas = document.getElementById("selectKelas");
const badgeKelompokSaya = document.getElementById("badgeKelompokSaya");
const badgeSlotStatus = document.getElementById("badgeSlotStatus");
const container = document.getElementById("daftarKelompokContainer");
const listAnggotaEl = document.getElementById("listAnggotaKelas");
const errBox = document.getElementById("kelError");
const errBody = document.getElementById("kelErrorBody");
const okBox = document.getElementById("kelSuccess");
const okBody = document.getElementById("kelSuccessBody");

let kelasList = [];

function showErr(msg) {
    okBox.hidden = true;
    errBody.textContent = msg;
    errBox.hidden = false;
}

function showOk(msg) {
    errBox.hidden = true;
    okBody.textContent = msg;
    okBox.hidden = false;
}

// ambil daftar kelas yg diikutin mahasiswa buat dropdown
async function loadKelas() {
    const res = await fetch("/api/kelas");
    if (res.status === 401) { location.replace("/login.html"); return; }
    const json = await res.json();
    kelasList = json.data || [];

    if (kelasList.length === 0) {
        selectKelas.innerHTML = `<option value="">Belum ada kelas diikuti</option>`;
        container.innerHTML = `<p class="table-empty">Anda belum terdaftar di kelas manapun. Silakan pilih kelas di halaman Jadwal.</p>`;
        return;
    }

    selectKelas.replaceChildren(...kelasList.map((k) => Object.assign(document.createElement("option"), {
        value: String(k.id_kelas),
        textContent: `${k.kode_mk} ${k.mataKuliah.nama_mk} — Kelas ${k.nama_kelas}`
    })));

    await loadDetail();
}

// muat slot kelompok & daftar anggota sesuai kelas yg dipilih
async function loadDetail() {
    const id_kelas = Number(selectKelas.value);
    if (!id_kelas) return;
    const res = await fetch(`/api/kelompok?id_kelas=${id_kelas}`);
    const json = await res.json();
    if (!res.ok) return showErr(json.message || "Gagal memuat data kelompok.");

    const { kelas, kelompok, anggotaKelas } = json.data;
    const terkunci = kelas.statusSlotKelompok === "TUTUP";
    const deadlineText = kelas.deadlineKelompok ? ` (batas: ${new Date(kelas.deadlineKelompok).toLocaleString("id-ID")})` : "";
    badgeSlotStatus.textContent = `Slot: ${kelas.statusSlotKelompok}${deadlineText}`;
    badgeSlotStatus.style.color = terkunci ? "#B42318" : "#067647";

    const kelompokSaya = kelompok.find((k) => k.anggota.some((a) => a.id_mahasiswa === user.id_user));
    badgeKelompokSaya.textContent = kelompokSaya ? `Terdaftar: ${kelompokSaya.nama_kelompok}` : "Belum gabung kelompok";

    // Render anggota kelas
    listAnggotaEl.replaceChildren(...anggotaKelas.map((m) => {
        const row = document.createElement("div");
        row.style.fontSize = "12.5px";
        row.style.padding = "5px 8px";
        row.style.border = "1px solid var(--card-border)";
        row.style.borderRadius = "4px";
        row.textContent = `${m.NPM} — ${m.nama}`;
        return row;
    }));

    if (kelompok.length === 0) {
        container.innerHTML = `<p class="table-empty">Dosen belum membuka slot kelompok untuk kelas ini.</p>`;
        return;
    }

    container.replaceChildren(...kelompok.map((k) => {
        const card = document.createElement("div");
        card.className = "item-card item-card-alt";

        const isMember = k.anggota.some((a) => a.id_mahasiswa === user.id_user);
        const penuh = k.anggota.length >= k.kuota_kelompok;

        const head = document.createElement("div");
        head.className = "item-card-header";
        const presInfo = k.jadwalP
            ? `Presentasi: ${k.jadwalP.tanggal} ${k.jadwalP.jam_mulai}-${k.jadwalP.jam_selesai} (${k.jadwalP.nama_ruangan})`
            : "Belum ada jadwal presentasi";

        head.innerHTML = `
            <div>
                <strong class="item-card-title">${k.nama_kelompok}</strong>
                <span class="badge-minggu" style="margin-left:6px;">${k.anggota.length}/${k.kuota_kelompok} anggota</span>
                <div class="item-card-meta">${presInfo}</div>
            </div>
        `;

        // tombol keluar atau gabung kelompok sesuai status keanggotaan
        const actionDiv = document.createElement("div");
        if (isMember) {
            const leaveBtn = document.createElement("button");
            leaveBtn.type = "button";
            leaveBtn.className = "btn-danger";
            leaveBtn.disabled = terkunci;
            leaveBtn.textContent = terkunci ? "Terkunci" : "Keluar Kelompok";
            leaveBtn.addEventListener("click", async () => {
                if (!confirm(`Keluar dari ${k.nama_kelompok}?`)) return;
                const r = await fetch(`/api/kelompok/${k.id_kelompok}/keluar`, { method: "DELETE" });
                const j = await r.json();
                if (!r.ok) return showErr(j.message || "Gagal keluar kelompok.");
                showOk("Berhasil keluar dari kelompok.");
                await loadDetail();
            });
            actionDiv.append(leaveBtn);
        } else {
            const joinBtn = document.createElement("button");
            joinBtn.type = "button";
            joinBtn.className = "btn-primary";
            joinBtn.disabled = terkunci;
            joinBtn.textContent = terkunci ? "Terkunci" : (penuh ? "Penuh" : "Gabung ke Kelompok");
            joinBtn.addEventListener("click", async () => {
                const r = await fetch(`/api/kelompok/${k.id_kelompok}/gabung`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ konfirmasi: false })
                });
                const j = await r.json();
                if (j.status === "confirm_needed") { // udah punya kelompok lain, minta konfirmasi pindah dulu
                    if (!confirm(j.message)) return;
                    const r2 = await fetch(`/api/kelompok/${k.id_kelompok}/gabung`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ konfirmasi: true })
                    });
                    const j2 = await r2.json();
                    if (!r2.ok) return showErr(j2.message || "Gagal mengganti kelompok.");
                    showOk(j2.message || "Berhasil mengganti kelompok.");
                    await loadDetail();
                    return;
                }
                if (!r.ok) return showErr(j.message || "Gagal bergabung ke kelompok.");
                showOk(j.message || "Berhasil bergabung ke kelompok.");
                await loadDetail();
            });
            actionDiv.append(joinBtn);
        }
        head.append(actionDiv);

        const members = document.createElement("div");
        members.style.marginTop = "6px";
        members.style.fontSize = "12.5px";
        members.style.color = "var(--muted)";
        members.textContent = k.anggota.length > 0
            ? "Anggota: " + k.anggota.map((a) => `${a.nama} (${a.NPM})`).join(", ")
            : "Belum ada anggota.";

        card.append(head, members);
        return card;
    }));
}

selectKelas.addEventListener("change", loadDetail);

// untuk tombol logout
document.getElementById("logout").addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    location.replace("/login.html");
});

await loadKelas();
