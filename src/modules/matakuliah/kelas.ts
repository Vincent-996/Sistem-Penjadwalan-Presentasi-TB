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

    const dosenExist = await db.user.findUnique({
        where: { id_user: id_dosen }
    });

    if (!dosenExist) {
        res.status(404).json({ status: "error", message: "id_dosen tidak terdaftar" });
        return;
    }

    if (id_ruangan) {
        const ruanganExist = await db.ruangan.findUnique({
            where: { id_ruangan: id_ruangan }
        });

        if (!ruanganExist) {
            res.status(404).json({ status: "error", message: "id_ruangan tidak terdaftar" });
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

kelasRouter.patch("/:id_kelas", authenticate, requireRole("ADMIN", "DOSEN"), async (req, res) => {
    const [user_id] = (req as any).user;
    const id_kelas = Number(req.query.id_kelas);
    if (!Number.isInteger(id_kelas)) {
        res.status(400).json({ status: "error", message: "id_kelas harus angka"});
        return;
    }

    const [id_dosen, id_ruangan, deadline, kuota] = req.body;
    const nama = req.body.nama.trim();
    const status = req.body.status.trim();

    if (!id_dosen || !kuota || !nama) {
        res.status(400).json({ status: "error", message: "id_dosen, dan id_periode, kuota, dan nama harus ada"});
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

    if (!["BUKA", "TUTUP"].includes(status)) {
        res.status(400).json({ status: "success", message: "status tidak valid" });
        return;
    }

    const dosenExist = await db.user.findUnique({
        where: { id_user: id_dosen }
    });

    if (!dosenExist) {
        res.status(404).json({ status: "error", message: "id_dosen tidak terdaftar" });
        return;
    }

    if (id_ruangan) {
        const ruanganExist = await db.ruangan.findUnique({
            where: { id_ruangan: id_ruangan }
        });

        if (!ruanganExist) {
            res.status(404).json({ status: "error", message: "id_ruangan tidak terdaftar" });
            return;
        }
    }

    const kelasExist = await db.kelas.findUnique( { select: { id_dosen: true }, where: { id_kelas: id_kelas } });
    if (!kelasExist) {
        res.status(404).json({ status: "success", message: "id_kelas tidak terdaftar"});
        return;
    }
    
    if ((req as any).user.role === "DOSEN" && kelasExist.id_dosen !== user_id) {
        res.status(401).json({ status: "error", message: "dosen tidak dapat mengubah dosen kelas yang tidak ia pegang" });
        return;
    }

    await db.kelas.update({ where: { id_kelas: id_kelas },
        data: { ...({ id_dosen: id_dosen }), ...({ id_ruangan: id_ruangan }), ...({ deadline: deadline }),
            ...({ kuota: kuota }), ...({ nama_kelas: nama }) }
    });
    res.status(200).json({ status: "success" });
});

kelasRouter.delete("/:id_kelas", authenticate, requireRole("ADMIN"), async (req, res) => {
    const id_kelas = Number(req.query.id_kelas);
    if (!Number.isInteger(id_kelas)) {
        res.status(400).json({ status: "error", message: "id_kelas harus angka"});
        return;
    }

    await db.kelas.delete({ where: { id_kelas: id_kelas } });
    res.status(200).json({ status: "success", message: "kelas berhasil didelete" });
});