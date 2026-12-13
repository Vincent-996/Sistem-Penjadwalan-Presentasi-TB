import { ambilUser } from "./guard.js";

await ambilUser("ADMIN");

const errBox = document.getElementById("globalError");
const okBox = document.getElementById("globalSuccess");

const tahunAjaran = document.getElementById("tahunAjaran");
const semesterSelect = document.getElementById("semesterSelect");
const tglMulaiUts = document.getElementById("tglMulaiUts");
const tglSelesaiUas = document.getElementById("tglSelesaiUas");

const jadwalKelas = document.getElementById("jadwalKelas");
const jadwalHari = document.getElementById("jadwalHari");
const jadwalMulai = document.getElementById("jadwalMulai");
const jadwalSelesai = document.getElementById("jadwalSelesai");
const jadwalRuangan = document.getElementById("jadwalRuangan");

const ujianMk = document.getElementById("ujianMk");
const ujianJenis = document.getElementById("ujianJenis");
const ujianTanggal = document.getElementById("ujianTanggal");
const ujianMulai = document.getElementById("ujianMulai");
const ujianSelesai = document.getElementById("ujianSelesai");
const ujianRuangan = document.getElementById("ujianRuangan");

const liburTanggal = document.getElementById("liburTanggal");
const liburKet = document.getElementById("liburKet");

let activePeriodeId = null; // kalau ada periode aktif, form periode masuk mode PATCH

function showErr(msg) {
    okBox.hidden = true;
    errBox.querySelector(".alert-body").textContent = msg;
    errBox.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function showOk(msg) {
    errBox.hidden = true;
    okBox.textContent = msg;
    okBox.hidden = false;
}

function td(text) {
    const el = document.createElement("td");
    el.textContent = text;
    return el;
}

// ambil data kelas, matkul, & ruangan buat isi semua dropdown form
async function loadOptions() {
    const [resKelas, resMk, resRuang] = await Promise.all([
        fetch("/api/kelas"),
        fetch("/api/matakuliah"),
        fetch("/api/ruangan")
    ]);
    const [kJson, mJson, rJson] = await Promise.all([resKelas.json(), resMk.json(), resRuang.json()]);

    jadwalKelas.replaceChildren(...(kJson.data || []).map((k) => {
        const o = document.createElement("option");
        o.value = k.id_kelas;
        o.textContent = `${k.kode_mk} ${k.mataKuliah.nama_mk} - Kelas ${k.nama_kelas}`;
        return o;
    }));

    ujianMk.replaceChildren(...(mJson.data || []).map((m) => {
        const o = document.createElement("option");
        o.value = m.kode_mk;
        o.textContent = `${m.kode_mk} - ${m.nama_mk}`;
        return o;
    }));

    for (const sel of [jadwalRuangan, ujianRuangan]) {
        sel.replaceChildren(...(rJson.data || []).map((r) => {
            const o = document.createElement("option");
            o.value = r.id_ruangan;
            o.textContent = r.nama_ruangan;
            return o;
        }));
    }
}

// ambil periode terbaru & pre-fill ke form periode
async function loadPeriode() {
    const res = await fetch("/api/akademik/periode");
    const json = await res.json();
    const latest = json.data?.[0];
    if (latest) {
        activePeriodeId = latest.id_periode;
        tahunAjaran.value = latest.tahun_ajaran;
        semesterSelect.value = latest.semester;
        tglMulaiUts.value = latest.tgl_mulai_uts;
        tglSelesaiUas.value = latest.tgl_selesai_uas;
    }
}

// render tabel jadwal kuliah & tombol hapusnya
async function loadJadwal() {
    const res = await fetch("/api/jadwal");
    const json = await res.json();
    const tbody = document.getElementById("tbodyJadwal");
    const empty = document.getElementById("emptyJadwal");
    const rows = json.data || [];

    tbody.replaceChildren();
    for (const j of rows) {
        const tr = document.createElement("tr");
        const act = document.createElement("td");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-danger";
        btn.textContent = "Hapus";
        btn.addEventListener("click", async () => {
            if (!confirm(`Hapus jadwal ${j.kelas.kode_mk} ${j.kelas.nama_kelas} (${j.hari} ${j.jam_mulai})?`)) return;
            const d = await fetch(`/api/jadwal/${j.id_jadwal}`, { method: "DELETE" });
            const dj = await d.json();
            if (!d.ok) return showErr(dj.message || "Gagal menghapus jadwal.");
            showOk("Jadwal kuliah dihapus.");
            await loadJadwal();
        });
        act.append(btn);
        tr.append(
            td(`${j.kelas.kode_mk} ${j.kelas.mataKuliah.nama_mk} - ${j.kelas.nama_kelas}`),
            td(j.hari),
            td(`${j.jam_mulai} - ${j.jam_selesai}`),
            td(j.ruangan.nama_ruangan),
            act
        );
        tbody.append(tr);
    }
    empty.hidden = rows.length !== 0;
}

// render tabel jadwal ujian (UTS/UAS) & tombol hapusnya
async function loadUjian() {
    const res = await fetch("/api/akademik/ujian");
    const json = await res.json();
    const tbody = document.getElementById("tbodyUjian");
    const empty = document.getElementById("emptyUjian");
    const rows = json.data || [];

    tbody.replaceChildren();
    for (const u of rows) {
        const tr = document.createElement("tr");
        const act = document.createElement("td");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-danger";
        btn.textContent = "Hapus";
        btn.addEventListener("click", async () => {
            if (!confirm(`Hapus jadwal ${u.jenis} ${u.kode_mk} pada ${u.tanggal}?`)) return;
            const d = await fetch(`/api/akademik/ujian/${u.id_jadwal_ujian}`, { method: "DELETE" });
            const dj = await d.json();
            if (!d.ok) return showErr(dj.message || "Gagal menghapus jadwal ujian.");
            showOk("Jadwal ujian dihapus.");
            await loadUjian();
        });
        act.append(btn);
        tr.append(
            td(`${u.kode_mk} - ${u.mataKuliah.nama_mk}`),
            td(u.jenis),
            td(u.tanggal),
            td(`${u.jam_mulai} - ${u.jam_selesai}`),
            td(u.ruangan.nama_ruangan),
            act
        );
        tbody.append(tr);
    }
    empty.hidden = rows.length !== 0;
}

// render daftar hari libur nasional & tombol hapusnya
async function loadLibur() {
    const res = await fetch("/api/akademik/libur");
    const json = await res.json();
    const tbody = document.getElementById("tbodyLibur");
    const empty = document.getElementById("emptyLibur");
    const rows = json.data || [];

    tbody.replaceChildren();
    for (const h of rows) {
        const tr = document.createElement("tr");
        const act = document.createElement("td");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-danger";
        btn.textContent = "Hapus";
        btn.addEventListener("click", async () => {
            if (!confirm(`Hapus hari libur ${h.tanggal} (${h.keterangan})?`)) return;
            const d = await fetch(`/api/akademik/libur/${h.tanggal}`, { method: "DELETE" });
            const dj = await d.json();
            if (!d.ok) return showErr(dj.message || "Gagal menghapus hari libur.");
            showOk("Hari libur dihapus.");
            await loadLibur();
        });
        act.append(btn);
        tr.append(td(h.tanggal), td(h.keterangan), act);
        tbody.append(tr);
    }
    empty.hidden = rows.length !== 0;
}

// simpan atau update periode aktif
document.getElementById("formPeriode").addEventListener("submit", async (e) => {
    e.preventDefault();
    const body = {
        tahun_ajaran: tahunAjaran.value.trim(),
        semester: semesterSelect.value,
        tgl_mulai_uts: tglMulaiUts.value,
        tgl_selesai_uas: tglSelesaiUas.value
    };
    const res = await fetch(activePeriodeId ? `/api/akademik/periode/${activePeriodeId}` : "/api/akademik/periode", {
        method: activePeriodeId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });
    const json = await res.json();
    if (!res.ok) return showErr(json.message || "Gagal menyimpan periode.");
    showOk("Periode akademik berhasil disimpan.");
    await loadPeriode();
});

// buat bikin periode baru
document.getElementById("btnBuatPeriodeBaru").addEventListener("click", async () => {
    const res = await fetch("/api/akademik/periode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            tahun_ajaran: tahunAjaran.value.trim(),
            semester: semesterSelect.value,
            tgl_mulai_uts: tglMulaiUts.value,
            tgl_selesai_uas: tglSelesaiUas.value
        })
    });
    const json = await res.json();
    if (!res.ok) return showErr(json.message || "Gagal membuat periode baru.");
    showOk("Periode akademik baru dibuat.");
    await loadPeriode();
});

// tambah jadwal kuliah baru
document.getElementById("formJadwal").addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await fetch("/api/jadwal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            id_kelas: Number(jadwalKelas.value),
            hari: jadwalHari.value,
            jam_mulai: jadwalMulai.value,
            jam_selesai: jadwalSelesai.value,
            id_ruangan: Number(jadwalRuangan.value)
        })
    });
    const json = await res.json();
    if (!res.ok) return showErr(json.message || "Gagal menambah jadwal kuliah.");
    showOk("Jadwal kuliah berhasil ditambahkan.");
    await loadJadwal();
});

// tambah jadwal ujian baru
document.getElementById("formUjian").addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await fetch("/api/akademik/ujian", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            kode_mk: ujianMk.value,
            jenis: ujianJenis.value,
            tanggal: ujianTanggal.value,
            jam_mulai: ujianMulai.value,
            jam_selesai: ujianSelesai.value,
            id_ruangan: Number(ujianRuangan.value)
        })
    });
    const json = await res.json();
    if (!res.ok) return showErr(json.message || "Gagal menambah jadwal ujian.");
    showOk("Jadwal ujian berhasil ditambahkan.");
    await loadUjian();
});

// tambah tanggal libur nasional
document.getElementById("formLibur").addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await fetch("/api/akademik/libur", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            tanggal: liburTanggal.value,
            keterangan: liburKet.value.trim()
        })
    });
    const json = await res.json();
    if (!res.ok) return showErr(json.message || "Gagal menambah hari libur.");
    liburKet.value = "";
    showOk("Hari libur berhasil ditambahkan.");
    await loadLibur();
});

// untuk tombol logout
document.getElementById("logout").addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    location.replace("/login.html");
});

await Promise.all([loadOptions(), loadPeriode(), loadJadwal(), loadUjian(), loadLibur()]);
