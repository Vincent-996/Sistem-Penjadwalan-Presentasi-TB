import "dotenv/config";
import { Router } from "express";
import { authenticate, requireRole } from "../auth/middleware.js";
import { db } from "../../config/db.js";
import type { Slot } from "../../generated/prisma/enums.js";

export const kelasRouter = Router();

// Routing CRUD
kelasRouter.post("/", authenticate, requireRole("ADMIN"), async (req, res) => {
    const kode_mk = req.body.kode_mk.trim();
    const id_dosen = req.body.id_dosen;
    const id_ruangan = req.body.id_ruangan;
    
    const kuota = req.body.kuota;
    const nama = req.body.nama.trim();
    const deadline = req.body.deadline;

    if (!kode_mk || !id_dosen || !kuota || !nama) {
        res.status(400).json({ status: "error", message: "kode_mk, id_dosen, dan id_periode, kuota, dan nama harus ada"});
        return;
    }

    if (!Number.isInteger(id_dosen) || (id_ruangan && !Number.isInteger(id_ruangan)) || !Number.isInteger(kuota)) {
        res.status(400).json({ status: "error", message: "id_dosen, id_ruangan, atau kuota tidak valid"});
        return;
    }

    if (kuota <= 0) {
        res.status(400).json({ status: "error", message: "kuota harus lebih besar dari 0"});
        return;
    }

    if (deadline && !(deadline.getTime() > 0)) {
        res.status(400).json({ status: "error", message: "timestamp tidak valid"});
        return;
    }

    const mkExist = await db.matakuliah.findUnique({
        where: { kode_mk: kode_mk }
    });

    if (!mkExist) {
        res.status(404).json({ status: "error", message: "kode_mk tidak terdaftar" });
        return;
    }

    const dosenExist = await db.matakuliah.findUnique({
        where: { kode_mk: kode_mk }
    });

    if (!dosenExist) {
        res.status(404).json({ status: "error", message: "id_dosen tidak terdaftar" });
        return;
    }

    if (id_ruangan) {
        const ruanganExist = await db.matakuliah.findUnique({
            where: { kode_mk: kode_mk }
        });

        if (!ruanganExist) {
            res.status(404).json({ status: "error", message: "id_dosen tidak terdaftar" });
            return;
        }
    }
    
    const curSem = await db.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } });
    const data = await db.kelas.create({
        data: {
            kode_mk: kode_mk,
            id_dosen: id_dosen,
            id_ruangan: id_ruangan ?? null,
            id_periode: curSem?.id_periode ?? 1,

            kuota: kuota,
            nama_kelas: nama,
            
            deadlineKelompok: deadline,
            statusSlotKelompok: "BUKA" as Slot
        }
    });
});

kelasRouter.get("/", authenticate, requireRole("MAHASISWA", "DOSEN"), async (req, res) => {
    const { id_user, role } = (req as any).user;

    if (role === "MAHASISWA") {
        const data = await db.kelas.findMany({ select: { nama_kelas: true, statusSlotKelompok: true,
            deadlineKelompok: true, dosen: { select: { NIP: true, user: { select: { nama: true } } } },
            anggotaKelas: { select: { mahasiswa : { select: { NPM: true, user: { select: { nama: true } } } } } }
          }, where: { anggotaKelas: { some : { id_mahasiswa: id_user } } } });
        res.status(200).json({ status: "success", data: data });
    }
    // asumsi kalau bukan MAHASISWA pasti DOSEN karena sudah disaring requireRole
    else {
        const data = await db.kelas.findMany({ select: { nama_kelas: true, statusSlotKelompok: true,
            deadlineKelompok: true, dosen: { select: { NIP: true, user: { select: { nama: true } } } },
            anggotaKelas: { select: { mahasiswa : { select: { NPM: true, user: { select: { nama: true } } } } } }
          }, where: { id_dosen: id_user } });
        res.status(200).json({ status: "success", data: data });
    }
});