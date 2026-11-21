import "dotenv/config";
import { Router } from "express";
import { db } from "../../config/db.js";
import { authenticate, requireRole } from "../auth/middleware.js";

export const userRouter = Router();

// Routing CRUD
userRouter.post("/", authenticate, requireRole("ADMIN"), async (req, res) => {
    const email = req.body.email;
    const nama = req.body.nama;
    const password = req.body.password;
    const role = req.body.role;

    // Validasi data dasar, dan cek role
    if (!email || !nama || !password || !role) {
        res.status(400).json({ status: "error", message: "Semua field harus diisi" });
        return;
    }

    const sEmail = String(email).trim();
    const sNama = String(nama).trim();
    const sPassword = String(password).trim();
    const sRole = String(role).trim();

    if (sEmail === "" || sNama === "" || sPassword === "" || sRole === "") {
        res.status(400).json({ status: "error", message: "Semua field harus diisi" });
        return;
    }

    const emailExist = await db.user.findUnique({
        where: { email: sEmail }
    })

    if (emailExist) {
        res.status(409).json({ status: "error", message: "Email sudah terdaftar sebelumnya" });
        return;
    }

    const validRole = ["ADMIN", "MAHASISWA", "DOSEN"].includes(sRole);

    if (!validRole) {
        res.status(400).json({ status: "error", message: "Role tidak valid" });
        return;
    }

    
});