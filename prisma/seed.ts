import "dotenv/config"
import { hash } from "bcryptjs"
import { db } from "../src/config/db.js"

// Script dijalankan sekali di awal untuk inject 1 user admin ke dalam database
const email = process.env.ROOT_EMAIL;
const name = "root"
const password = process.env.ROOT_PASSWORD;



async function seed() {
    if (!email || !password) {
        throw Error("Email/Password root admin tidak boleh kosong. Gagal menarik dari env")
    }

    const hashedPassword = await hash(password, 10);
    //console.log("Seeding Root Admin Account");

    // console.log("Admin Name: " + name);
    // console.log("Admin Email: " + email);
    // console.log("Admin Password: " + password);
    // console.log("Hashed Password: " + hashedPassword);

    // Seeding 1 admin
    await db.user.upsert({
        where: { email: email },
        update: {},
        create: { email: email, nama: name, password_hash: hashedPassword, role: "ADMIN", perlu_ganti_password: false, admin: { create: {} } }
    })

    // Seeding 1 periode akademik
    await db.periodeAkademik.upsert({
        where: { tahun_ajaran_semester: { tahun_ajaran: "2026/2027", semester: "GANJIL" } },
        update: {},
        create: { tahun_ajaran: "2026/2027", semester: "GANJIL", tgl_mulai_uts: "2026-10-19T00:00:00.000Z", tgl_selesai_uas: "2027-01-15T00:00:00.000Z" },
    });

    // Seeding Hari Libur Nasional 2026-2027 (tanggal merah)
    const hariLibur: { tanggal: string; keterangan: string }[] = [
        { tanggal: "2026-08-17", keterangan: "Hari Kemerdekaan RI" },
        { tanggal: "2026-08-25", keterangan: "Maulid Nabi Muhammad SAW" },
        { tanggal: "2026-12-25", keterangan: "Hari Raya Natal" },
        { tanggal: "2027-01-01", keterangan: "Tahun Baru 2027 Masehi" },
        { tanggal: "2027-01-05", keterangan: "Isra Mikraj Nabi Muhammad SAW" },
        { tanggal: "2027-02-06", keterangan: "Tahun Baru Imlek 2578 Kongzili" },
        { tanggal: "2027-03-09", keterangan: "Hari Suci Nyepi" },
        { tanggal: "2027-03-10", keterangan: "Hari Raya Idul Fitri 1448 H" },
        { tanggal: "2027-03-11", keterangan: "Hari Raya Idul Fitri 1448 H" },
        { tanggal: "2027-03-26", keterangan: "Wafat Yesus Kristus" },
        { tanggal: "2027-05-01", keterangan: "Hari Buruh Internasional" },
        { tanggal: "2027-05-06", keterangan: "Kenaikan Yesus Kristus" },
        { tanggal: "2027-05-17", keterangan: "Hari Raya Idul Adha 1448 H" },
        { tanggal: "2027-05-20", keterangan: "Hari Raya Waisak 2571 BE" },
        { tanggal: "2027-06-01", keterangan: "Hari Lahir Pancasila" },
        { tanggal: "2027-06-06", keterangan: "Tahun Baru Islam 1449 H" }
    ];

    for (const h of hariLibur) {
        await db.hariLibur.upsert({
            where: { tanggal: new Date(`${h.tanggal}T00:00:00.000Z`) },
            update: {},
            create: { tanggal: new Date(`${h.tanggal}T00:00:00.000Z`), keterangan: h.keterangan }
        });
    }
}

seed().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await db.$disconnect(); });