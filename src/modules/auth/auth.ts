import "dotenv/config";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { Router } from "express";
import { compare, hash } from "bcryptjs";
import { db } from "../../config/db.js";
import { authenticate, currentUser, revokeToken } from "./middleware.js";

export const authRouter = Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Routing POST
authRouter.post("/login", async (req, res) => {
    const email = typeof req.body.email === "string" ? req.body.email.trim() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!email || !password) {
        res.status(400).json({ status: "error", message: "email dan password harus diisi." });
        return;
    }

    if (!EMAIL_REGEX.test(email)) {
        res.status(400).json({ status: "error", message: "format email tidak valid." });
        return;
    }

    const acc = await db.user.findUnique({ where: { email: email } });

    if (acc) {
        const validPassword = await compare(password, acc.password_hash);
        if (validPassword) {
            const secret = process.env.JWT_SECRET;
            const expireDuration = process.env.JWT_EXPIRE_IN;

            if (!secret || !expireDuration) {
                res.status(500).json({ status: "error", message: "secret/durasi session belum diatur." });
                return;
            }

            const token = jwt.sign({ id_user: acc.id_user, role: acc.role }, secret, { expiresIn: Number(expireDuration), jwtid: randomUUID() }); // expiresIn satuannya detik
            res.cookie("token", token, { httpOnly: true, sameSite: "lax", maxAge: Number(expireDuration) * 1000 }); // maxAge satuannya milidetik
            res.status(200).json({ status: "success", role: acc.role, perlu_ganti_password: acc.perlu_ganti_password });
        } else {
            res.status(401).json({ status: "error", message: "Email atau password salah/tidak terdaftar." });
            return;
        }
    } else {
        res.status(401).json({ status: "error", message: "Email atau password salah/tidak terdaftar." });
        return;
    }
});

authRouter.post("/logout", (req, res) => {
    revokeToken(req.cookies?.token, process.env.JWT_SECRET);
    res.clearCookie("token", { httpOnly: true, sameSite: "lax" });
    res.status(200).json({ status: "success", message: "Berhasil logout" });
});

authRouter.post("/change-password", authenticate, async (req, res) => {
    const user_id = currentUser(req).id_user;
    const oldPassword = req.body.oldPass;
    const newPassword = req.body.newPass;

    // Password lama dan baru harus diisi
    if (!oldPassword || !newPassword) {
        res.status(400).json({ status: "error", message: "password lama dan baru harus diisi" });
        return;
    }

    const user = await db.user.findUnique({ where: { id_user: user_id } });

    // Jika user tidak terdaftar (deleted user yang masih memiliki session valid)
    if (!user) {
        res.status(401).json({ status: "error", message: "akun tidak ditemukan" });
        return;
    }

    // Cek validitas password lama
    const validPassword = await compare(oldPassword, user.password_hash);
    if (!validPassword) {
        res.status(401).json({ status: "error", message: "password lama tidak cocok" });
        return;
    }

    // Password baru harus berbeda dari password lama & >= 8 karakter
    if (newPassword === oldPassword || newPassword.length < 8) {
        res.status(400).json({ status: "error", message: "password baru harus >= 8 karakter dan berbeda dari password lama." });
        return;
    }

    // hash password baru dan update DB
    const newHashedPassword = await hash(newPassword, 10);
    await db.user.update({ where: { id_user: user_id }, data: { password_hash: newHashedPassword, perlu_ganti_password: false } });
    revokeToken(req.cookies?.token, process.env.JWT_SECRET);
    res.clearCookie("token", { httpOnly: true, sameSite: "lax" });
    res.status(200).json({ status: "success", message: "Password berhasil diganti, silahkan login kembali." });
});

// Routing GET  
authRouter.get("/me", authenticate, async (req, res) => {
    const { id_user } = currentUser(req);
    const user = await db.user.findUnique({
        where: { id_user },
        select: {
            id_user: true, email: true, nama: true, role: true, perlu_ganti_password: true,
            mahasiswa: { select: { NPM: true, sudah_pilih_kelas: true } }, dosen: { select: { NIP: true } }
        }
    });

    if (!user) {
        res.status(401).json({ status: "error", message: "akun tidak ditemukan" });
        return;

    }
    res.status(200).json({ status: "success", user: user });
});