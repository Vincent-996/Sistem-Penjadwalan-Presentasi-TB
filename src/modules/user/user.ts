import "dotenv/config";
import { Router } from "express";
import { db } from "../../config/db.js";
import { authenticate, currentUser, requireRole } from "../auth/middleware.js";
import { hash } from "bcryptjs";
import type { Role } from "../../generated/prisma/enums.js";

export const userRouter = Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// bikin akun baru (admin/dosen/mahasiswa) sekaligus profilnya
userRouter.post("/", authenticate, requireRole("ADMIN"), async (req, res) => {
    const email = req.body.email == null ? null : String(req.body.email).trim();
    const nama = req.body.nama == null ? null : String(req.body.nama).trim();
    const password = req.body.password == null ? null : String(req.body.password).trim();
    const role = req.body.role == null ? null : String(req.body.role).trim();
    const npm = req.body.npm == null ? null : String(req.body.npm).trim();
    const nip = req.body.nip == null ? null : String(req.body.nip).trim();

    // validasi field umum
    if (!email || !nama || !password || !role) {
        res.status(400).json({ status: "error", message: "Semua field harus diisi" });
        return;
    }

    if (!EMAIL_REGEX.test(email)) {
        res.status(400).json({ status: "error", message: "Format email tidak valid" });
        return;
    }

    if (!["ADMIN", "MAHASISWA", "DOSEN"].includes(role)) {
        res.status(400).json({ status: "error", message: "Role tidak valid" });
        return;
    }

    let profil;
    if (role === "MAHASISWA") {
        if (!npm || !/^\d+$/.test(npm) || npm.length !== 10) {
            res.status(400).json({ status: "error", message: "NPM harus berupa 10 digit angka" });
            return;
        }

        const npmExist = await db.mahasiswa.findUnique({ where: { NPM: npm } });
        if (npmExist) {
            res.status(409).json({ status: "error", message: "NPM sudah terdaftar" });
            return;
        }

        profil = { mahasiswa: { create: { NPM: npm } } };
    } else if (role === "DOSEN") {
        if (!nip || !/^\d+$/.test(nip) || nip.length !== 10) {
            res.status(400).json({ status: "error", message: "NIP harus berupa 10 digit angka" });
            return;
        }

        const nipExist = await db.dosen.findUnique({ where: { NIP: nip } });
        if (nipExist) {
            res.status(409).json({ status: "error", message: "NIP sudah terdaftar" });
            return;
        }

        profil = { dosen: { create: { NIP: nip } } };
    } else {
        profil = { admin: { create: {} } };
    }

    // cek email duplikat sebelum hash
    const emaiLExist = await db.user.findUnique({ where: { email: email } });
    if (emaiLExist) {
        res.status(409).json({ status: "error", message: "Email sudah terdaftar" });
        return;
    }

    // hash password & simpen ke DB
    const passwordHash = await hash(password, 10);

    try {
        await db.user.create({
            data: { email: email, nama: nama, password_hash: passwordHash, role: role as Role, ...profil }
        });

        res.status(201).json({ status: "success", message: "Akun berhasil dibuat" });
    } catch (error: any) {
        if (error.code === "P2002") {
            const target = String(error.meta?.target ?? "").toLowerCase();
            if (target.includes("email")) { res.status(409).json({ status: "error", message: "Email sudah terdaftar" }); return; }
            if (target.includes("npm")) { res.status(409).json({ status: "error", message: "NPM sudah terdaftar" }); return; }
            if (target.includes("nip")) { res.status(409).json({ status: "error", message: "NIP sudah terdaftar" }); return; }

            res.status(409).json({ status: "error", message: "Akun sudah terdaftar" });
            return;
        }

        throw error;
    }
});

// ambil daftar user per role buat halaman admin
userRouter.get("/", authenticate, requireRole("ADMIN"), async (req, res) => {
    const role = req.query.role == null ? null : String(req.query.role).trim();

    if (!role || !["ADMIN", "DOSEN", "MAHASISWA"].includes(role)) {
        res.status(400).json({ status: "error", message: "Role tidak valid" });
        return;
    }

    const data = await db.user.findMany({
        where: { role: role as Role },
        select: {
            id_user: true, nama: true, email: true, perlu_ganti_password: true,
            mahasiswa: { select: { NPM: true, anggotaKelas: { select: { kelas: { select: { nama_kelas: true, mataKuliah: { select: { nama_mk: true } } } } } } } },
            dosen: { select: { NIP: true, kelas: { select: { nama_kelas: true, mataKuliah: { select: { nama_mk: true } } } } } }
        },
        orderBy: { nama: "asc" }
    });

    res.status(200).json({ status: "success", data: data });
});

// hapus massal user 1 per 1 (skip diri sendiri & yg masih kepake data lain)
userRouter.delete("/", authenticate, requireRole("ADMIN"), async (req, res) => {
    const ids = req.body.ids;
    if (!Array.isArray(ids) || ids.length === 0 || !ids.every(Number.isInteger)) {
        res.status(400).json({ status: "error", message: "ids harus array berisi id user" });
        return;
    }

    const self = currentUser(req).id_user;
    const dihapus: number[] = [];
    const gagalHapus: { id_user: number; alasan: string }[] = [];

    for (const id of ids) {
        if (id === self) {
            gagalHapus.push({ id_user: id, alasan: "tidak bisa menghapus diri sendiri" });
            continue;
        }

        try {
            await db.user.delete({ where: { id_user: id } });
            dihapus.push(id);
        } catch (e: any) {
            if (e.code === "P2003") {
                gagalHapus.push({ id_user: id, alasan: "akun terikat data lain" });
                continue;
            }

            if (e.code === "P2025") {
                gagalHapus.push({ id_user: id, alasan: "akun tidak ditemukan" });
                continue;
            }

            throw e;
        }
    }

    res.status(200).json({ status: "success", dihapus, gagalHapus, jumlah: dihapus.length });
});

// buka kunci pilihan kelas mahasiswa biar bisa pilih ulang
userRouter.patch("/:id_user/reset-kelas", authenticate, requireRole("ADMIN"), async (req, res) => {
    const id_user = Number(req.params.id_user);
    if (!Number.isInteger(id_user) || id_user <= 0) {
        res.status(400).json({ status: "error", message: "id_user tidak valid" });
        return;
    }

    const mhs = await db.mahasiswa.findUnique({ where: { id_user } });
    if (!mhs) {
        res.status(404).json({ status: "error", message: "mahasiswa tidak ditemukan" });
        return;
    }

    await db.mahasiswa.update({ where: { id_user }, data: { sudah_pilih_kelas: false } });
    res.status(200).json({ status: "success", message: "kunci pemilihan kelas mahasiswa dibuka" });
});

// reset jadi password sementara (wajib ganti pas login lagi)
userRouter.patch("/:id_user/reset-password", authenticate, requireRole("ADMIN"), async (req, res) => {
    const id_user = Number(req.params.id_user);
    const password = typeof req.body.password === "string" ? req.body.password : "";
    if (!Number.isInteger(id_user) || id_user <= 0) {
        res.status(400).json({ status: "error", message: "id_user tidak valid" });
        return;
    }
    if (password.length < 8) {
        res.status(400).json({ status: "error", message: "password sementara minimal 8 karakter" });
        return;
    }

    const user = await db.user.findUnique({ where: { id_user } });
    if (!user) {
        res.status(404).json({ status: "error", message: "akun tidak ditemukan" });
        return;
    }

    const password_hash = await hash(password, 10);
    await db.user.update({ where: { id_user }, data: { password_hash, perlu_ganti_password: true } });
    res.status(200).json({ status: "success", message: "password sementara berhasil direset" });
});