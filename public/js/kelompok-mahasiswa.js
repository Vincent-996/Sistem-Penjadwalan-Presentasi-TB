const mkDanKelas = document.querySelector("#mkDanKelas");
const tbody = document.querySelector("#tbody");
const selectorKelompok = document.querySelector("#selectorKelompok");
const btnPindahKelompok = document.querySelector("#btnPindahKelompok");
const namaMk = document.querySelector("p.identity-name");

const logoutBtn = document.getElementById("logout");

logoutBtn.addEventListener("click", async() => {
    await fetch("/api/auth/logout", { method: "POST" });
    location.replace("/login.html");
});

let data = [];
let kelompok = [];
let i, j, k;
let classID, groupID;

function emptyEverything() {
    tbody.innerHTML = "";
    selectorKelompok.innerHTML = '<option value="">Pilih Kelompok</option>';

    // btnPindahKelompok.enabled = false;
    // selectorKelompok.enabled = false;
}

async function populateMkDanKelas() {
    // fetch data

    mkDanKelas.innerHTML = '<option value="">Pilih mata kuliah &amp; kelas</option>';

    for (i = 0; i < data.kelas?.length ?? 0; i++) {
        const opt = document.createElement("option");
        opt.innerText = `${data.kode_mk} ${data.matakuliah.nama_mk} ${data.nama_kelas}`;
        opt.value = i;
        mkDanKelas.appendChild(opt);
    }
}

async function refreshKelompok() {
    // k = indeks kelas yang dipilih pada mkDanKelas
    k = Number(mkDanKelas.value);
    namaMk.innerText = `${data.kelas[k].kode_mk} ${data.kelas[k].matakuliah.nama_mk} ${data.kelas[k].nama_kelas}`;
    // fetch kelompok kelas saja
    // kelompok = [] fetch semua kelompok dengan data.kelas[k].id_kelas
    
    for (i = 0; i < kelompok.length; i++)
    {
        const row = document.createElement("tr");

        const namaKelompok = document.createElement("td");
        namaKelompok.innerText = kelompok[i].nama_kelompok;
        row.appendChild(namaKelompok);
        
        const anggota = document.createElement("td");
        let names;
        if (!kelompok[i].anggota) names = "-";
        else
        {
            names = kelompok[i].anggota[0].nama;
            for (j = 1; j < anggota.length; j++)
            {
                names += `, ${kelompok[i].anggota[j].nama}`;
            }
        }
        anggota.innerText = names;
        row.appendChild(anggota);

        const kapasitas = document.createElement("td");
        kapasitas.innerText = `${kelompok[i].anggota?.length ?? 0}/${kelompok[i].kuota_kelompok}`;
        row.appendChild(kapasitas);

        const status = document.createElement("td");
        if (kelompok[i].anggota?.length ?? 0 === kelompok[i].kuota_kelompok) status.innerText = "Penuh";
        else status.innerText = data.statusSlotKelompok === "BUKA" ? "Terbuka" : "Terkunci";
        row.appendChild(status);

        tbody.appendChild(row);
    }

    selectorKelompok.innerHTML = '<option value="">Pilih Kelompok</option>';

    for (i = 0; i < kelompok.length; i++)
    {
        if (kelompok[i].anggota ?? 0 < kelompok[i].kuota_kelompok)
        {
            const opt = document.createElement("option");
            opt.value = kelompok[i].id_kelompok;
            selectorKelompok.appendChild(opt);
        }
    }
}

mkDanKelas.addEventListener("select", refreshKelompok);

btnPindahKelompok.addEventListener("select", async () => {
    // update data di db
    // jika res gagal showAlert
    refreshKelompok();
});

console.log(namaMk);
namaMk.innerText = "Tiki Tiki";
populateMkDanKelas();
btnPindahKelompok.disabled = true;
selectorKelompok.disabled = true;