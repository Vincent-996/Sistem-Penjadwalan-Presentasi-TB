import "dotenv/config";
import { Router } from "express";
import { authenticate, requireRole } from "../auth/middleware.js";
import { db } from "../../config/db.js";

export const ruanganRouter = Router();

// ambil semua ruangan urut nama
ruanganRouter.get("/", authenticate, requireRole("ADMIN", "MAHASISWA", "DOSEN"), async (_req, res) => {
    const data = await db.ruangan.findMany({
        select: { id_ruangan: true, nama_ruangan: true, kapasitas_ruangan: true },
        orderBy: { nama_ruangan: "asc" }
    });

    res.status(200).json({ status: "success", data: data });
});

// tambah ruangan baru & cek nama unik
ruanganRouter.post("/", authenticate, requireRole("ADMIN"), async (req, res) => {
    const nama_ruangan = req.body.nama_ruangan == null ? null : String(req.body.nama_ruangan).trim();
    const kapasitas_ruangan = req.body.kapasitas_ruangan;

    if (!nama_ruangan) {
        res.status(400).json({ status: "error", message: "nama_ruangan harus diisi" });
        return;
    }

    if (nama_ruangan.length > 50) {
        res.status(400).json({ status: "error", message: "nama_ruangan maksimal 50 karakter" });
        return;
    }

    if (kapasitas_ruangan !== undefined && (!Number.isInteger(Number(kapasitas_ruangan)) || Number(kapasitas_ruangan) <= 0)) {
        res.status(400).json({ status: "error", message: "kapasitas_ruangan harus bilangan bulat lebih dari 0" });
        return;
    }

    const ruanganExist = await db.ruangan.findUnique({
        where: { nama_ruangan: nama_ruangan }
    });

    if (ruanganExist) {
        res.status(409).json({ status: "error", message: "nama_ruangan sudah terdaftar" });
        return;
    }

    const data = await db.ruangan.create({
        data: {
            nama_ruangan: nama_ruangan,
            ...(kapasitas_ruangan !== undefined ? { kapasitas_ruangan: Number(kapasitas_ruangan) } : {})
        }
    });

    res.status(201).json({ status: "success", data: data });
});

// update nama atau kapasitas ruangan
ruanganRouter.patch("/:id_ruangan", authenticate, requireRole("ADMIN"), async (req, res) => {
    const id_ruangan = Number(req.params.id_ruangan);
    const nama_ruangan = req.body.nama_ruangan == null ? null : String(req.body.nama_ruangan).trim();
    const kapasitas_ruangan = req.body.kapasitas_ruangan;

    if (!Number.isInteger(id_ruangan)) {
        res.status(400).json({ status: "error", message: "id_ruangan tidak valid" });
        return;
    }

    if (nama_ruangan === null && kapasitas_ruangan === undefined) {
        res.status(400).json({ status: "error", message: "nama_ruangan atau kapasitas_ruangan harus diisi" });
        return;
    }

    if (nama_ruangan !== null && (nama_ruangan.length === 0 || nama_ruangan.length > 50)) {
        res.status(400).json({ status: "error", message: "nama_ruangan tidak boleh kosong dan maksimal 50 karakter" });
        return;
    }

    if (kapasitas_ruangan !== undefined && (!Number.isInteger(Number(kapasitas_ruangan)) || Number(kapasitas_ruangan) <= 0)) {
        res.status(400).json({ status: "error", message: "kapasitas_ruangan harus bilangan bulat lebih dari 0" });
        return;
    }

    const ruanganExist = await db.ruangan.findUnique({
        where: { id_ruangan: id_ruangan }
    });

    if (!ruanganExist) {
        res.status(404).json({ status: "error", message: "ruangan tidak ditemukan" });
        return;
    }

    try {
        const data = await db.ruangan.update({
            where: { id_ruangan: id_ruangan },
            data: {
                ...(nama_ruangan !== null ? { nama_ruangan: nama_ruangan } : {}),
                ...(kapasitas_ruangan !== undefined ? { kapasitas_ruangan: Number(kapasitas_ruangan) } : {})
            }
        });

        res.status(200).json({ status: "success", data: data });
    } catch (error: any) {
        if (error.code === "P2002") {
            res.status(409).json({ status: "error", message: "nama_ruangan sudah terdaftar" });
            return;
        }

        throw error;
    }
});

// hapus ruangan (ditolak kalau masih dipake jadwal/kelas)
ruanganRouter.delete("/:id_ruangan", authenticate, requireRole("ADMIN"), async (req, res) => {
    const id_ruangan = Number(req.params.id_ruangan);

    if (!Number.isInteger(id_ruangan)) {
        res.status(400).json({ status: "error", message: "id_ruangan tidak valid" });
        return;
    }

    const ruanganExist = await db.ruangan.findUnique({
        where: { id_ruangan: id_ruangan }
    });

    if (!ruanganExist) {
        res.status(404).json({ status: "error", message: "ruangan tidak ditemukan" });
        return;
    }

    try {
        await db.ruangan.delete({
            where: { id_ruangan: id_ruangan }
        });

        res.status(200).json({ status: "success", message: "ruangan berhasil dihapus" });
    } catch (error: any) {
        if (error.code === "P2003") {
            res.status(409).json({ status: "error", message: "ruangan masih dipakai jadwal atau kelas" });
            return;
        }

        throw error;
    }
});