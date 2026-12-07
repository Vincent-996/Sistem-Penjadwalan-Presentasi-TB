import "dotenv/config";
import { Router } from "express";
import { authenticate, requireRole } from "../auth/middleware.js";
import { db } from "../../config/db.js";

export const dashboardRouter = Router();

// ambil statistik jumlah records di database
dashboardRouter.get("/", authenticate, requireRole("ADMIN"), async (_req, res) => {
    const [dosen, mahasiswa, matakuliah, ruangan, periode] = await Promise.all([
        db.dosen.count(),
        db.mahasiswa.count(),
        db.matakuliah.count(),
        db.ruangan.count(),
        db.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } })
    ]);

    res.status(200).json({ status: "success", data: { dosen, mahasiswa, matakuliah, ruangan, periode } });
});

// ambil data periode untuk mahasiswa & dosen
dashboardRouter.get("/periode", authenticate, requireRole("MAHASISWA", "DOSEN"), async (_req, res) => {
    const periode = await db.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } });
    res.status(200).json({ status: "success", data: { periode } });
});