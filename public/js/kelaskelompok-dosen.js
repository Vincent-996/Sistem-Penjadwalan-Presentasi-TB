import { ambilUser } from "./guard.js";
import { setupNotifikasi } from "./notifikasi-ui.js";

await ambilUser("DOSEN");
await setupNotifikasi("notifikasi"); // pasang notif di navbar

const selectKelas = document.getElementById("selectKelas");
const badgeTotalMhs = document.getElementById("badgeTotalMhs");
const badgeTotalKelompok = document.getElementById("badgeTotalKelompok");
const badgeStatusSlot = document.getElementById("badgeStatusSlot");
const container = document.getElementById("daftarKelompokContainer");
const listMhsEl = document.getElementById("listMahasiswaKelas");
const errBox = document.getElementById("kelasError");
const errBody = document.getElementById("kelasErrorBody");
const okBox = document.getElementById("kelasSuccess");
const okBody = document.getElementById("kelasSuccessBody");
const panelTutup = document.getElementById("panelTutupSlot");

let kelasList = [];
let currentDetail = null;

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

// ambil daftar kelas yg diampu dosen buat dropdown
async function loadKelas() {
    const res = await fetch("/api/kelas");
    if (res.status === 401) { location.replace("/login.html"); return; }
    const json = await res.json();
    kelasList = json.data || [];

    if (kelasList.length === 0) {
        selectKelas.innerHTML = `<option value="">Belum ada kelas yang diampu</option>`;
        container.innerHTML = `<p class="table-empty">Anda belum ditugaskan pada kelas manapun.</p>`;
        listMhsEl.innerHTML = "";
        return;
    }

    selectKelas.replaceChildren(...kelasList.map((k) => {
        const o = document.createElement("option");
        o.value = k.id_kelas;
        o.textContent = `${k.kode_mk} ${k.mataKuliah.nama_mk} — Kelas ${k.nama_kelas}`;
        return o;
    }));

    await loadDetail();
}

// ambil data kelompok & mahasiswa untuk kelas yg dipilih
async function loadDetail() {
    const id_kelas = Number(selectKelas.value);
    if (!id_kelas) return;
    const res = await fetch(`/api/kelompok?id_kelas=${id_kelas}`);
    const json = await res.json();
    if (!res.ok) return showErr(json.message || "Gagal memuat data kelompok.");

    currentDetail = json.data;
    renderDetail();
}

// render info ringkasan, sidebar anggota kelas, & kartu tiap kelompok
function renderDetail() {
    if (!currentDetail) return;
    const { kelas, kelompok, anggotaKelas } = currentDetail;

    badgeTotalMhs.textContent = `${anggotaKelas.length} Mahasiswa`;
    badgeTotalKelompok.textContent = `${kelompok.length} Kelompok`;
    const deadlineInfo = kelas.deadlineKelompok ? ` (s/d ${new Date(kelas.deadlineKelompok).toLocaleString("id-ID")})` : "";
    badgeStatusSlot.textContent = `Slot: ${kelas.statusSlotKelompok}${deadlineInfo}`;
    badgeStatusSlot.style.color = kelas.statusSlotKelompok === "BUKA" ? "#067647" : "#B42318";

    // mapping mahasiswa ke nama kelompoknya buat badge status di sidebar
    const mhsKelompok = new Map();
    for (const k of kelompok) {
        for (const a of k.anggota) mhsKelompok.set(a.id_mahasiswa, k.nama_kelompok);
    }

    if (anggotaKelas.length === 0) {
        listMhsEl.innerHTML = `<span style="font-size:12px; color:var(--muted);">Belum ada mahasiswa di kelas ini.</span>`;
    } else {
        listMhsEl.replaceChildren(...anggotaKelas.map((m) => {
            const div = document.createElement("div");
            div.style.display = "flex";
            div.style.justifyContent = "space-between";
            div.style.alignItems = "center";
            div.style.fontSize = "12px";
            div.style.padding = "4px 0";
            div.innerHTML = `<span><strong>${m.NPM}</strong> ${m.nama}</span><span class="badge-periode-range">${mhsKelompok.get(m.id_mahasiswa) || "Belum pilih"}</span>`;
            return div;
        }));
    }

    if (kelompok.length === 0) {
        container.innerHTML = `<p class="table-empty">Belum ada slot kelompok. Gunakan panel di sebelah kanan untuk membuat slot kelompok.</p>`;
        return;
    }

    container.replaceChildren(...kelompok.map((k) => {
        const card = document.createElement("div");
        card.className = "item-card item-card-alt";

        const head = document.createElement("div");
        head.className = "item-card-header";
        const presLabel = k.jadwalP ? `Presentasi: ${k.jadwalP.tanggal} ${k.jadwalP.jam_mulai}-${k.jadwalP.jam_selesai} (${k.jadwalP.nama_ruangan})` : "Belum dijadwalkan";
        head.innerHTML = `
            <div>
                <strong class="item-card-title">${k.nama_kelompok}</strong>
                <span class="badge-minggu" style="margin-left:6px;">${k.anggota.length}/${k.kuota_kelompok} anggota</span>
                <div class="item-card-meta">${presLabel}</div>
            </div>
        `;

        const headBtns = document.createElement("div");
        headBtns.className = "table-actions";
        // kelompok yg udah dijadwalin presentasi gak boleh dihapus
        if (!k.jadwalP) {
            const delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "btn-danger";
            delBtn.textContent = "Hapus";
            delBtn.addEventListener("click", async () => {
                if (!confirm(`Hapus ${k.nama_kelompok}?`)) return;
                const r = await fetch(`/api/kelompok/${k.id_kelompok}`, { method: "DELETE" });
                const j = await r.json();
                if (!r.ok) return showErr(j.message || "Gagal menghapus kelompok.");
                showOk(`${k.nama_kelompok} dihapus.`);
                await loadDetail();
            });
            headBtns.append(delBtn);
        }
        head.append(headBtns);

        const membersList = document.createElement("div");
        membersList.style.display = "flex";
        membersList.style.flexDirection = "column";
        membersList.style.gap = "6px";
        membersList.style.marginTop = "8px";

        if (k.anggota.length === 0) {
            membersList.innerHTML = `<span style="font-size:12px; color:var(--muted);">Slot masih kosong.</span>`;
        } else {
            for (const m of k.anggota) {
                const mRow = document.createElement("div");
                mRow.style.display = "flex";
                mRow.style.justifyContent = "space-between";
                mRow.style.alignItems = "center";
                mRow.style.fontSize = "12.5px";
                mRow.style.padding = "4px 8px";
                mRow.style.background = "#fff";
                mRow.style.borderRadius = "4px";
                mRow.style.border = "1px solid var(--card-border)";

                const lbl = document.createElement("span");
                lbl.textContent = `${m.NPM} — ${m.nama}`;
                const rmBtn = document.createElement("button");
                rmBtn.type = "button";
                rmBtn.className = "btn-link-cancel btn-action-danger";
                rmBtn.textContent = "Keluarkan";
                rmBtn.addEventListener("click", async () => {
                    const r = await fetch(`/api/kelompok/${k.id_kelompok}/anggota/${m.id_mahasiswa}`, { method: "DELETE" });
                    const j = await r.json();
                    if (!r.ok) return showErr(j.message || "Gagal mengeluarkan anggota.");
                    showOk(`${m.nama} dikeluarkan dari ${k.nama_kelompok}.`);
                    await loadDetail();
                });
                mRow.append(lbl, rmBtn);
                membersList.append(mRow);
            }
        }

        const assignRow = document.createElement("div");
        assignRow.style.display = "flex";
        assignRow.style.gap = "8px";
        assignRow.style.marginTop = "10px";
        assignRow.style.flexWrap = "wrap";

        const selMhs = document.createElement("select");
        selMhs.className = "select-input";
        selMhs.style.flex = "1";
        selMhs.style.minWidth = "180px";
        const kandidat = anggotaKelas.filter((a) => !k.anggota.some((x) => x.id_mahasiswa === a.id_mahasiswa));
        selMhs.innerHTML = `<option value="">-- Masukkan mahasiswa --</option>` + kandidat.map((a) => `<option value="${a.id_mahasiswa}">${a.NPM} - ${a.nama}</option>`).join("");

        let selReplace = null;
        // kalau slot udah penuh, sediain dropdown buat nukar anggota yg ada
        if (k.anggota.length >= k.kuota_kelompok && k.anggota.length > 0) {
            selReplace = document.createElement("select");
            selReplace.className = "select-input";
            selReplace.style.maxWidth = "190px";
            selReplace.innerHTML = `<option value="">Ganti anggota...</option>` + k.anggota.map((a) => `<option value="${a.id_mahasiswa}">Ganti: ${a.nama}</option>`).join("");
        }

        const btnAssign = document.createElement("button");
        btnAssign.type = "button";
        btnAssign.className = "btn-ghost";
        btnAssign.textContent = "Masukkan";
        btnAssign.addEventListener("click", async () => {
            const id_mahasiswa = Number(selMhs.value);
            if (!id_mahasiswa) return showErr("Pilih mahasiswa terlebih dahulu.");
            const body = { id_mahasiswa };
            if (selReplace && selReplace.value) body.replace_id_mahasiswa = Number(selReplace.value);
            const r = await fetch(`/api/kelompok/${k.id_kelompok}/anggota`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body)
            });
            const j = await r.json();
            if (!r.ok) return showErr(j.message || "Gagal memasukkan mahasiswa.");
            showOk("Mahasiswa berhasil dimasukkan ke kelompok.");
            await loadDetail();
        });

        assignRow.append(selMhs);
        if (selReplace) assignRow.append(selReplace);
        assignRow.append(btnAssign);

        card.append(head, membersList, assignRow);
        return card;
    }));
}

selectKelas.addEventListener("change", loadDetail);

// generate banyak kelompok sekaligus dengan ukuran merata
document.getElementById("formGenerateKelompok").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id_kelas = Number(selectKelas.value);
    const jumlah_kelompok = Number(document.getElementById("inputJumlahKelompok").value);
    const replace = document.getElementById("chkReplaceKelompok").checked;
    const r = await fetch("/api/kelompok/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_kelas, jumlah_kelompok, replace })
    });
    const j = await r.json();
    if (!r.ok) return showErr(j.message || "Gagal membuat slot kelompok.");
    showOk(`Berhasil membuat ${jumlah_kelompok} kelompok dengan ukuran merata.`);
    await loadDetail();
});

// bikin 1 kelompok manual
document.getElementById("formBuatKelompok").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id_kelas = Number(selectKelas.value);
    const nama_kelompok = document.getElementById("inputNamaKelompok").value.trim();
    const kuota_kelompok = Number(document.getElementById("inputKuotaKelompok").value);
    const r = await fetch("/api/kelompok", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_kelas, nama_kelompok, kuota_kelompok })
    });
    const j = await r.json();
    if (!r.ok) return showErr(j.message || "Gagal menambah kelompok.");
    document.getElementById("inputNamaKelompok").value = "";
    showOk(`Kelompok '${nama_kelompok}' ditambahkan.`);
    await loadDetail();
});

// buka pendaftaran slot kelompok buat mahasiswa (reset deadline)
document.getElementById("btnBukaSlot").addEventListener("click", async () => {
    const id_kelas = Number(selectKelas.value);
    if (!id_kelas) return;
    const r = await fetch(`/api/kelas/${id_kelas}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statusSlotKelompok: "BUKA", deadlineKelompok: null })
    });
    const j = await r.json();
    if (!r.ok) return showErr(j.message || "Gagal membuka slot.");
    panelTutup.hidden = true;
    showOk("Slot kelompok dibuka untuk mahasiswa.");
    await loadDetail();
});

document.getElementById("btnTutupSlot").addEventListener("click", () => {
    panelTutup.hidden = !panelTutup.hidden;
});

// kunci slot kelompok langsung
document.getElementById("btnTutupSekarang").addEventListener("click", async () => {
    const id_kelas = Number(selectKelas.value);
    if (!id_kelas) return;
    const r = await fetch(`/api/kelas/${id_kelas}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statusSlotKelompok: "TUTUP" })
    });
    const j = await r.json();
    if (!r.ok) return showErr(j.message || "Gagal menutup slot.");
    panelTutup.hidden = true;
    showOk("Slot kelompok dikunci.");
    await loadDetail();
});

// pasang batas waktu otomatis penutupan slot kelompok
document.getElementById("btnSetDeadline").addEventListener("click", async () => {
    const id_kelas = Number(selectKelas.value);
    const val = document.getElementById("inputDeadlineSlot").value;
    if (!id_kelas || !val) return showErr("Pilih tanggal & waktu batas penutupan.");
    const r = await fetch(`/api/kelas/${id_kelas}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statusSlotKelompok: "BUKA", deadlineKelompok: new Date(val).toISOString() })
    });
    const j = await r.json();
    if (!r.ok) return showErr(j.message || "Gagal menyimpan batas waktu.");
    panelTutup.hidden = true;
    showOk("Batas waktu penutupan slot kelompok disimpan.");
    await loadDetail();
});

// untuk tombol logout
document.getElementById("logout").addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    location.replace("/login.html");
});

await loadKelas();
