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
}

seed();