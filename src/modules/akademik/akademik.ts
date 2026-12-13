import "dotenv/config";
import { Router } from "express";
import { authenticate, requireRole } from "../auth/middleware.js";
import { db } from "../../config/db.js";
import { JenisUjian, Semester } from "../../generated/prisma/enums.js";
import { withTx } from "../../config/tx.js";
import { JAM_BUKA, JAM_TUTUP, bacaMenit, keHHMM, keMenit, keTanggalISO, keWaktu, parseTanggalUTC, waktuBentrok } from "../../utils/time.js";

export const akademikRouter = Router();

// ambil daftar periode akademik (terbaru di atas)
akademikRouter.get("/periode", authenticate, requireRole("ADMIN", "DOSEN", "MAHASISWA"), async (_req, res) => {
    const data = await db.periodeAkademik.findMany({
        orderBy: { id_periode: "desc" }
    });
    res.status(200).json({
        status: "success",
        data: data.map((p) => ({
            ...p,
            tgl_mulai_uts: keTanggalISO(p.tgl_mulai_uts),
            tgl_selesai_uas: keTanggalISO(p.tgl_selesai_uas)
        }))
    });
});

// bikin periode akademik baru
akademikRouter.post("/periode", authenticate, requireRole("ADMIN"), async (req, res) => {
    const tahun_ajaran = typeof req.body.tahun_ajaran === "string" ? req.body.tahun_ajaran.trim() : "";
    const semester = typeof req.body.semester === "string" ? req.body.semester.trim().toUpperCase() : "";
    const mulaiUts = parseTanggalUTC(req.body.tgl_mulai_uts);
    const selesaiUas = parseTanggalUTC(req.body.tgl_selesai_uas);

    if (!/^\d{4}\/\d{4}$/.test(tahun_ajaran)) {
        res.status(400).json({ status: "error", message: "tahun_ajaran harus format YYYY/YYYY (contoh: 2026/2027)" });
        return;
    }
    if (!(Object.values(Semester) as string[]).includes(semester)) {
        res.status(400).json({ status: "error", message: "semester harus GANJIL atau GENAP" });
        return;
    }
    if (!mulaiUts || !selesaiUas) {
        res.status(400).json({ status: "error", message: "tgl_mulai_uts dan tgl_selesai_uas harus format YYYY-MM-DD" });
        return;
    }
    if (mulaiUts > selesaiUas) {
        res.status(400).json({ status: "error", message: "tgl_mulai_uts tidak boleh lebih lambat dari tgl_selesai_uas" });
        return;
    }

    try {
        const created = await db.periodeAkademik.create({
            data: { tahun_ajaran, semester: semester as Semester, tgl_mulai_uts: mulaiUts, tgl_selesai_uas: selesaiUas }
        });
        res.status(201).json({
            status: "success",
            data: { ...created, tgl_mulai_uts: keTanggalISO(created.tgl_mulai_uts), tgl_selesai_uas: keTanggalISO(created.tgl_selesai_uas) }
        });
    } catch (e: any) {
        if (e.code === "P2002") {
            res.status(409).json({ status: "error", message: "periode akademik sudah terdaftar" });
            return;
        }
        throw e;
    }
});

// update periode akademik (isi yg berubah aja)
akademikRouter.patch("/periode/:id_periode", authenticate, requireRole("ADMIN"), async (req, res) => {
    const id_periode = Number(req.params.id_periode);
    if (!Number.isInteger(id_periode) || id_periode <= 0) {
        res.status(400).json({ status: "error", message: "id_periode tidak valid" });
        return;
    }

    const existing = await db.periodeAkademik.findUnique({ where: { id_periode } });
    if (!existing) {
        res.status(404).json({ status: "error", message: "periode akademik tidak ditemukan" });
        return;
    }

    const tahun_ajaran = req.body.tahun_ajaran !== undefined ? String(req.body.tahun_ajaran).trim() : existing.tahun_ajaran;
    const semester = req.body.semester !== undefined ? String(req.body.semester).trim().toUpperCase() : existing.semester;
    const mulaiUts = req.body.tgl_mulai_uts !== undefined ? parseTanggalUTC(req.body.tgl_mulai_uts) : existing.tgl_mulai_uts;
    const selesaiUas = req.body.tgl_selesai_uas !== undefined ? parseTanggalUTC(req.body.tgl_selesai_uas) : existing.tgl_selesai_uas;

    if (!/^\d{4}\/\d{4}$/.test(tahun_ajaran)) {
        res.status(400).json({ status: "error", message: "tahun_ajaran harus format YYYY/YYYY" });
        return;
    }
    if (!(Object.values(Semester) as string[]).includes(semester)) {
        res.status(400).json({ status: "error", message: "semester harus GANJIL atau GENAP" });
        return;
    }
    if (!mulaiUts || !selesaiUas || mulaiUts > selesaiUas) {
        res.status(400).json({ status: "error", message: "rentang tanggal UTS-UAS tidak valid" });
        return;
    }

    try {
        const updated = await db.periodeAkademik.update({
            where: { id_periode },
            data: { tahun_ajaran, semester: semester as Semester, tgl_mulai_uts: mulaiUts, tgl_selesai_uas: selesaiUas }
        });
        res.status(200).json({
            status: "success",
            data: { ...updated, tgl_mulai_uts: keTanggalISO(updated.tgl_mulai_uts), tgl_selesai_uas: keTanggalISO(updated.tgl_selesai_uas) }
        });
    } catch (e: any) {
        if (e.code === "P2002") {
            res.status(409).json({ status: "error", message: "periode akademik sudah terdaftar" });
            return;
        }
        throw e;
    }
});

// list jadwal ujian dengan filter opsional kode_mk & jenis
akademikRouter.get("/ujian", authenticate, requireRole("ADMIN", "DOSEN", "MAHASISWA"), async (req, res) => {
    const kode_mk = typeof req.query.kode_mk === "string" ? req.query.kode_mk.trim() : undefined;
    const jenis = typeof req.query.jenis === "string" ? req.query.jenis.trim().toUpperCase() : undefined;

    const where: Record<string, unknown> = {};
    if (kode_mk) where.kode_mk = kode_mk;
    if (jenis && (Object.values(JenisUjian) as string[]).includes(jenis)) where.jenis = jenis;

    const data = await db.jadwalUjian.findMany({
        where,
        orderBy: [{ tanggal: "asc" }, { jam_mulai: "asc" }],
        select: {
            id_jadwal_ujian: true, kode_mk: true, jenis: true, tanggal: true, jam_mulai: true, jam_selesai: true, id_ruangan: true,
            mataKuliah: { select: { nama_mk: true } },
            ruangan: { select: { nama_ruangan: true } }
        }
    });

    res.status(200).json({
        status: "success",
        data: data.map((u) => ({
            ...u,
            tanggal: keTanggalISO(u.tanggal),
            jam_mulai: keHHMM(bacaMenit(u.jam_mulai)),
            jam_selesai: keHHMM(bacaMenit(u.jam_selesai))
        }))
    });
});

// tambah jadwal ujian & cek bentrok ruangan sama ujian/presentasi lain
akademikRouter.post("/ujian", authenticate, requireRole("ADMIN"), async (req, res) => {
    const kode_mk = typeof req.body.kode_mk === "string" ? req.body.kode_mk.trim() : "";
    const jenis = typeof req.body.jenis === "string" ? req.body.jenis.trim().toUpperCase() : "";
    const tanggal = parseTanggalUTC(req.body.tanggal);
    const mulai = keMenit(req.body.jam_mulai);
    const selesai = keMenit(req.body.jam_selesai);
    const id_ruangan = Number(req.body.id_ruangan);

    if (!kode_mk) { res.status(400).json({ status: "error", message: "kode_mk wajib diisi" }); return; }
    if (!(Object.values(JenisUjian) as string[]).includes(jenis)) { res.status(400).json({ status: "error", message: "jenis ujian harus UTS atau UAS" }); return; }
    if (!tanggal) { res.status(400).json({ status: "error", message: "tanggal harus format YYYY-MM-DD" }); return; }
    if (mulai == null || selesai == null) { res.status(400).json({ status: "error", message: "jam_mulai dan jam_selesai harus format HH:MM" }); return; }
    if (mulai >= selesai) { res.status(400).json({ status: "error", message: "jam_mulai harus lebih awal dari jam_selesai" }); return; }
    if (mulai < JAM_BUKA || selesai > JAM_TUTUP) { res.status(400).json({ status: "error", message: "jam ujian harus di dalam 07:00-20:00" }); return; }
    if (!Number.isInteger(id_ruangan) || id_ruangan <= 0) { res.status(400).json({ status: "error", message: "id_ruangan tidak valid" }); return; }

    const [mk, ruang] = await Promise.all([
        db.matakuliah.findUnique({ where: { kode_mk } }),
        db.ruangan.findUnique({ where: { id_ruangan } })
    ]);
    if (!mk) { res.status(404).json({ status: "error", message: "kode_mk tidak terdaftar" }); return; }
    if (!ruang) { res.status(404).json({ status: "error", message: "id_ruangan tidak terdaftar" }); return; }

    try {
        const created = await withTx(async (tx) => {
            const [ujianLain, presLain] = await Promise.all([
                tx.jadwalUjian.findMany({ where: { tanggal, id_ruangan }, select: { id_jadwal_ujian: true, jam_mulai: true, jam_selesai: true } }),
                tx.jadwalPresentasi.findMany({ where: { tanggal, id_ruangan }, select: { id_jadwalP: true, jam_mulai: true, jam_selesai: true } })
            ]);

            if (ujianLain.some((u) => waktuBentrok(mulai, selesai, bacaMenit(u.jam_mulai), bacaMenit(u.jam_selesai)))) {
                throw Object.assign(new Error("ruangan sudah dipakai jadwal ujian lain pada waktu tersebut"), { status: 409 });
            }
            if (presLain.some((p) => waktuBentrok(mulai, selesai, bacaMenit(p.jam_mulai), bacaMenit(p.jam_selesai)))) {
                throw Object.assign(new Error("ruangan sudah dipakai jadwal presentasi pada waktu tersebut"), { status: 409 });
            }

            return tx.jadwalUjian.create({
                data: { kode_mk, jenis: jenis as JenisUjian, tanggal, jam_mulai: keWaktu(mulai), jam_selesai: keWaktu(selesai), id_ruangan }
            });
        });

        res.status(201).json({ status: "success", data: { id_jadwal_ujian: created.id_jadwal_ujian } });
    } catch (e: any) {
        if (e.code === "P2002") { res.status(409).json({ status: "error", message: "jadwal ujian duplikat untuk mata kuliah & waktu ini" }); return; }
        if (typeof e?.status === "number") { res.status(e.status).json({ status: "error", message: e.message }); return; }
        throw e;
    }
});

// hapus jadwal ujian
akademikRouter.delete("/ujian/:id_jadwal_ujian", authenticate, requireRole("ADMIN"), async (req, res) => {
    const id_jadwal_ujian = Number(req.params.id_jadwal_ujian);
    if (!Number.isInteger(id_jadwal_ujian) || id_jadwal_ujian <= 0) {
        res.status(400).json({ status: "error", message: "id_jadwal_ujian tidak valid" });
        return;
    }

    try {
        await db.jadwalUjian.delete({ where: { id_jadwal_ujian } });
        res.status(200).json({ status: "success", message: "jadwal ujian dihapus" });
    } catch (e: any) {
        if (e.code === "P2025") { res.status(404).json({ status: "error", message: "jadwal ujian tidak ditemukan" }); return; }
        throw e;
    }
});

// CRUD hari libur nasional
akademikRouter.get("/libur", authenticate, requireRole("ADMIN", "DOSEN", "MAHASISWA"), async (_req, res) => {
    const data = await db.hariLibur.findMany({ orderBy: { tanggal: "asc" } });
    res.status(200).json({
        status: "success",
        data: data.map((h) => ({ tanggal: keTanggalISO(h.tanggal), keterangan: h.keterangan }))
    });
});

akademikRouter.post("/libur", authenticate, requireRole("ADMIN"), async (req, res) => {
    const tanggal = parseTanggalUTC(req.body.tanggal);
    const keterangan = typeof req.body.keterangan === "string" ? req.body.keterangan.trim() : "";

    if (!tanggal) { res.status(400).json({ status: "error", message: "tanggal harus format YYYY-MM-DD" }); return; }
    if (!keterangan || keterangan.length > 100) { res.status(400).json({ status: "error", message: "keterangan wajib diisi (maks 100 karakter)" }); return; }

    try {
        const created = await db.hariLibur.create({ data: { tanggal, keterangan } });
        res.status(201).json({ status: "success", data: { tanggal: keTanggalISO(created.tanggal), keterangan: created.keterangan } });
    } catch (e: any) {
        if (e.code === "P2002") { res.status(409).json({ status: "error", message: "tanggal libur sudah terdaftar" }); return; }
        throw e;
    }
});

akademikRouter.delete("/libur/:tanggal", authenticate, requireRole("ADMIN"), async (req, res) => {
    const tanggal = parseTanggalUTC(req.params.tanggal);
    if (!tanggal) { res.status(400).json({ status: "error", message: "tanggal harus format YYYY-MM-DD" }); return; }

    try {
        await db.hariLibur.delete({ where: { tanggal } });
        res.status(200).json({ status: "success", message: "hari libur dihapus" });
    } catch (e: any) {
        if (e.code === "P2025") { res.status(404).json({ status: "error", message: "hari libur tidak ditemukan" }); return; }
        throw e;
    }
});

akademikRouter.get("/tugas-besar", authenticate, requireRole("ADMIN", "DOSEN", "MAHASISWA"), async (_req, res) => {
    const periode = await db.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } });
    if (!periode) { res.status(200).json({ status: "success", data: [] }); return; }
    const data = await db.tugasBesar.findMany({
        where: { id_periode: periode.id_periode },
        include: { mataKuliah: { select: { nama_mk: true } } },
        orderBy: { kode_mk: "asc" }
    });
    res.status(200).json({ status: "success", data });
});

// set atau update judul tugas besar per matkul di periode aktif
akademikRouter.put("/tugas-besar", authenticate, requireRole("ADMIN", "DOSEN"), async (req, res) => {
    const kode_mk = typeof req.body.kode_mk === "string" ? req.body.kode_mk.trim() : "";
    const judul = typeof req.body.judul === "string" ? req.body.judul.trim() : null;
    if (!kode_mk) { res.status(400).json({ status: "error", message: "kode_mk wajib diisi" }); return; }
    if (judul && judul.length > 120) { res.status(400).json({ status: "error", message: "judul maksimal 120 karakter" }); return; }

    const periode = await db.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } });
    if (!periode) { res.status(409).json({ status: "error", message: "belum ada periode akademik" }); return; }

    const mk = await db.matakuliah.findUnique({ where: { kode_mk } });
    if (!mk) { res.status(404).json({ status: "error", message: "kode_mk tidak terdaftar" }); return; }

    const tb = await db.tugasBesar.upsert({
        where: { kode_mk_id_periode: { kode_mk, id_periode: periode.id_periode } },
        update: { judul },
        create: { kode_mk, id_periode: periode.id_periode, judul }
    });
    res.status(200).json({ status: "success", data: tb });
});
