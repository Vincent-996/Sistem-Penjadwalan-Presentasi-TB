import "dotenv/config";
import { Router } from "express";
import { authenticate, requireRole } from "../auth/middleware.js";
import { db } from "../../config/db.js";

export const mkRouter = Router();

// Routing CRUD
mkRouter.get("/", authenticate, requireRole("ADMIN", "MAHASISWA", "DOSEN"), async (req, res) => {
    const search = String(req.query.name ?? "").trim();
    const data = await db.matakuliah.findMany({
        where: search ? { nama_mk: { contains: search } } : undefined,
        select: { kode_mk: true, nama_mk: true, sks: true, _count: { select: { kelas: true } } },
        orderBy: { nama_mk: "asc" }
    });

    res.json({ status: "success", data: data });
});

mkRouter.get("/:kode_mk", authenticate, requireRole("ADMIN", "MAHASISWA", "DOSEN"), async (req, res) => {
    const id = String(req.params.kode_mk);

    const data = await db.matakuliah.findUnique({
            where: { kode_mk: id }
    });

    if (!data) {
        res.status(404).json({ status: "error", message: "tidak dapat menemukan matakuliah dengan kode tersebut" });
        return;
    }

    res.json({ status: "success", data: data});
});

mkRouter.post("/", authenticate, requireRole("ADMIN"), async (req, res) => {
    const kode_mk = req.body.kode_mk;
    const nama_mk = req.body.nama_mk;
    const sks = Number(req.body.sks);

    if (!kode_mk || !nama_mk || !sks || !Number.isInteger(sks) || kode_mk.length > 10 || nama_mk.length > 100) {
        res.status(400).json({ status: "error", message: "kode_mk harus diisi dengan maks 10 karakter, nama_mk dengan maks 100 karakter, dan sks berupa angka"});
        return;
    }

    if (sks <= 0) {
        res.status(400).json({ status: "error", message: "sks harus lebih besar dari 0" });
        return;
    }

    if (!String(kode_mk).trim() || !String(nama_mk).trim()) {
        res.status(400).json({ status: "error", message: "kode_mk dan nama_mk tidak boleh kosong atau hanya spasi"});
        return; 
    }

    const mkExist = await db.matakuliah.findUnique({
        where: { kode_mk: String(kode_mk).trim() }
    });

    if (mkExist) {
        res.status(409).json({ status: "error", message: "kode_mk sudah terdaftar sebelumnya" });
        return;
    }

    await db.matakuliah.create({
        data: { kode_mk: String(kode_mk).trim(), nama_mk: String(nama_mk).trim(), sks: sks }
    });
    res.status(201).json( {status: "success", message: "data berhasil dimasukkan ke database" });
});

mkRouter.patch("/:kode_mk", authenticate, requireRole("ADMIN"), async (req, res) => {
    const kode_mk = String(req.params.kode_mk);
    const nama_mk = req.body.nama_mk;
    const sks = req.body.sks;

    // validasi sks dulu agar tidak masuk db jika bukan integer, nama_mk <= 100 karakter, dan salah satunya harus di update
    if (!Number.isInteger(Number(sks)) && sks !== undefined) {
        res.status(400).json({ status: "error", message: "sks harus merupakan angka" });
        return;
    }

    if ((!nama_mk && !sks) || String(nama_mk).trim().length > 100) {
        res.status(400).json({ status: "error", message: "salah satu dari nama_mk atau sks harus diisi, dan nama_mk harus <= 100 karakter"});
        return;
    }

    if ((nama_mk !== undefined && String(nama_mk).trim().length == 0) || (sks !== undefined && Number(sks) <= 0)) {
        res.status(400).json({ status: "error", message: "nama_mk tidak boleh spasi saja, dan sks harus diatas 0"});
        return;
    }

    const mkExist = await db.matakuliah.findUnique({
        where: { kode_mk: kode_mk }
    });

    if (!mkExist) {
        res.status(404).json({ status: "error", message: "kode_mk tidak terdaftar" });
        return;
    }

    const data = await db.matakuliah.update({
        where: { kode_mk: kode_mk},
        data: { 
            ...(nama_mk !== undefined ? { nama_mk: String(nama_mk).trim() } : {}),
            ...(sks !== undefined ? { sks: Number(sks) } : {}),
        },
    });

    res.status(200).json({ status: "success", data: data });
});

mkRouter.delete("/:kode_mk", authenticate, requireRole("ADMIN"), async (req, res) => {
    const kode_mk = String(req.params.kode_mk).trim();

    const mkExist = await db.matakuliah.findUnique({
        where: { kode_mk: kode_mk }
    });

    if (!mkExist) {
        res.status(404).json({ status: "error", message: "kode_mk tidak terdaftar" });
        return;
    }

    await db.matakuliah.delete({
        where: { kode_mk: kode_mk }
    });

    res.status(200).json({ status: "success", message: "matakuliah berhasil dihapus" });
});