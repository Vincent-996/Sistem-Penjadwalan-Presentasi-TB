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
    console.log("Seeding Root Admin Account");
    
    // console.log("Admin Name: " + name);
    // console.log("Admin Email: " + email);
    // console.log("Admin Password: " + password);
    // console.log("Hashed Password: " + hashedPassword);

    const rootExist = await db.user.findUnique({ where: { email:email }});
    if (rootExist) {
        console.log("Akun root sudah terdaftar di database");
        return;
    }

    const newUser = await db.user.create({
        data: { email: email, nama: name, password_hash: hashedPassword, role: "ADMIN" },
    });

    const rootAdmin = await db.admin.create({
        data: { id_user: newUser.id_user },
    });
}

seed();