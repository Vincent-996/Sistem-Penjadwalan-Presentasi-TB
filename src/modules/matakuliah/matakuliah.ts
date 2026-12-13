import "dotenv/config";
import { Router } from "express";
import { authenticate, requireRole } from "../auth/middleware.js";
import { db } from "../../config/db.js";
import { withTx } from "../../config/tx.js";

export const mkRouter = Router();

// ambil list matkul + filter search nama
mkRouter.get("/", authenticate, requireRole("ADMIN", "MAHASISWA", "DOSEN"), async (req, res) => {
    const search = String(req.query.search ?? req.query.name ?? "").trim();
    const data = await db.matakuliah.findMany({
        where: search ? { nama_mk: { contains: search, mode: "insensitive" } } : undefined,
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

    res.json({ status: "success", data: data });
});

// tambah matkul baru (bisa sekalian bikin tugas besar & banyak kelas)
mkRouter.post("/", authenticate, requireRole("ADMIN"), async (req, res) => {
    const kode_mk = req.body.kode_mk;
    const nama_mk = req.body.nama_mk;
    const sks = Number(req.body.sks);

    if (!kode_mk || !nama_mk || !sks || !Number.isInteger(sks) || kode_mk.length > 10 || nama_mk.length > 100) {
        res.status(400).json({ status: "error", message: "kode_mk harus diisi dengan maks 10 karakter, nama_mk dengan maks 100 karakter, dan sks berupa angka" });
        return;
    }

    if (sks <= 0) {
        res.status(400).json({ status: "error", message: "sks harus lebih besar dari 0" });
        return;
    }

    if (!String(kode_mk).trim() || !String(nama_mk).trim()) {
        res.status(400).json({ status: "error", message: "kode_mk dan nama_mk tidak boleh kosong atau hanya spasi" });
        return;
    }

    const mkExist = await db.matakuliah.findUnique({
        where: { kode_mk: String(kode_mk).trim() }
    });

    if (mkExist) {
        res.status(409).json({ status: "error", message: "kode_mk sudah terdaftar sebelumnya" });
        return;
    }

    const kodeTrim = String(kode_mk).trim();
    const namaTrim = String(nama_mk).trim();
    const kelasList = Array.isArray(req.body.kelas_list) ? req.body.kelas_list : null;

    // kalau ada kelas_list, buat matkul + tugasBesar + kelasnya sekalian dlm 1 transaksi
    if (kelasList && kelasList.length > 0) {
        const periode = await db.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } });
        if (!periode) {
            res.status(409).json({ status: "error", message: "belum ada periode akademik" });
            return;
        }
        try {
            await withTx(async (tx) => {
                await tx.matakuliah.create({ data: { kode_mk: kodeTrim, nama_mk: namaTrim, sks } });
                await tx.tugasBesar.upsert({
                    where: { kode_mk_id_periode: { kode_mk: kodeTrim, id_periode: periode.id_periode } },
                    update: {},
                    create: { kode_mk: kodeTrim, id_periode: periode.id_periode, judul: `Tugas Besar ${namaTrim}` }
                });
                for (let i = 0; i < kelasList.length; i++) {
                    const item = kelasList[i] ?? {};
                    const nama_kelas = typeof item.nama_kelas === "string" && item.nama_kelas.trim() ? item.nama_kelas.trim() : String.fromCharCode(65 + i);
                    const id_dosen = Number(item.id_dosen);
                    const kuota = Number(item.kuota ?? 40);
                    const id_ruangan = item.id_ruangan != null && item.id_ruangan !== "" ? Number(item.id_ruangan) : null;

                    if (nama_kelas.length > 5) throw Object.assign(new Error("nama_kelas maksimal 5 karakter"), { status: 400 });
                    if (!Number.isInteger(id_dosen) || id_dosen <= 0) throw Object.assign(new Error("id_dosen wajib dipilih untuk setiap kelas"), { status: 400 });
                    if (!Number.isInteger(kuota) || kuota <= 0) throw Object.assign(new Error("kuota harus > 0"), { status: 400 });

                    await tx.kelas.create({
                        data: { kode_mk: kodeTrim, id_periode: periode.id_periode, nama_kelas, kuota, id_dosen, id_ruangan }
                    });
                }
            });
            res.status(201).json({ status: "success", message: "data berhasil dimasukkan ke database" });
            return;
        } catch (e: any) {
            if (typeof e?.status === "number") { res.status(e.status).json({ status: "error", message: e.message }); return; }
            if (e.code === "P2002") { res.status(409).json({ status: "error", message: "kode_mk atau nama kelas duplikat" }); return; }
            if (e.code === "P2003") { res.status(400).json({ status: "error", message: "dosen atau ruangan tidak ditemukan" }); return; }
            throw e;
        }
    }

    await db.matakuliah.create({
        data: { kode_mk: kodeTrim, nama_mk: namaTrim, sks: sks }
    });
    res.status(201).json({ status: "success", message: "data berhasil dimasukkan ke database" });
});

// update nama_mk atau sks (validasi dulu biar gak masuk DB dgn tipe salah)
mkRouter.patch("/:kode_mk", authenticate, requireRole("ADMIN"), async (req, res) => {
    const kode_mk = String(req.params.kode_mk);
    const nama_mk = req.body.nama_mk;
    const sks = req.body.sks;

    if (!Number.isInteger(Number(sks)) && sks !== undefined) {
        res.status(400).json({ status: "error", message: "sks harus merupakan angka" });
        return;
    }

    if ((!nama_mk && !sks) || String(nama_mk).trim().length > 100) {
        res.status(400).json({ status: "error", message: "salah satu dari nama_mk atau sks harus diisi, dan nama_mk harus <= 100 karakter" });
        return;
    }

    if ((nama_mk !== undefined && String(nama_mk).trim().length == 0) || (sks !== undefined && Number(sks) <= 0)) {
        res.status(400).json({ status: "error", message: "nama_mk tidak boleh spasi saja, dan sks harus diatas 0" });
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
        where: { kode_mk: kode_mk },
        data: {
            ...(nama_mk !== undefined ? { nama_mk: String(nama_mk).trim() } : {}),
            ...(sks !== undefined ? { sks: Number(sks) } : {}),
        },
    });

    res.status(200).json({ status: "success", data: data });
});

// hapus matkul berdasarkan kode_mk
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