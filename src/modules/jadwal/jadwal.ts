import "dotenv/config";
import { Router } from "express";
import { authenticate, currentUser, requireRole } from "../auth/middleware.js";
import { db } from "../../config/db.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { Hari, JenisKegiatan } from "../../generated/prisma/enums.js";
import { withTx } from "../../config/tx.js";
import {
    JAM_BUKA, JAM_TUTUP, bacaMenit, keHHMM, keMenit,
    keTanggalISO, keWaktu, parseTanggalUTC, tanggalKeHari, waktuBentrok
} from "../../utils/time.js";

export const jadwalRouter = Router();

const HARI_LIST: Hari[] = [Hari.SENIN, Hari.SELASA, Hari.RABU, Hari.KAMIS, Hari.JUMAT];

// helper cari tanggal Senin di minggu yg sama (UTC)
function getMondayUTC(d: Date): Date {
    const day = d.getUTCDay();
    const diff = day === 0 ? -6 : 1 - day;
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diff));
}

function addDaysUTC(d: Date, days: number): Date {
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + days));
}

// tambah jadwal mengajar baru (admin atau dosen pemilik kelas)
jadwalRouter.post("/", authenticate, requireRole("ADMIN", "DOSEN"), async (req, res) => {
    const { id_user, role } = currentUser(req);
    const id_kelas = Number(req.body.id_kelas);
    const id_ruangan = Number(req.body.id_ruangan);
    let hari = typeof req.body.hari === "string" ? req.body.hari.trim().toUpperCase() : "";

    // kalau frontend kirim tanggal (YYYY-MM-DD), konversi otomatis ke Hari (SENIN..JUMAT)
    if (!hari && typeof req.body.tanggal === "string") {
        const dt = parseTanggalUTC(req.body.tanggal);
        if (dt) {
            const h = tanggalKeHari(dt);
            if (!h) { res.status(400).json({ status: "error", message: "jadwal hanya boleh pada hari Senin sampai Jumat" }); return; }
            hari = h;
        }
    }

    const mulai = keMenit(req.body.jam_mulai);
    const selesai = keMenit(req.body.jam_selesai);

    if (!Number.isInteger(id_kelas) || !Number.isInteger(id_ruangan)) { res.status(400).json({ status: "error", message: "id_kelas dan id_ruangan harus angka bulat" }); return; }
    if (!(Object.values(Hari) as string[]).includes(hari)) { res.status(400).json({ status: "error", message: "hari tidak valid (SENIN-JUMAT)" }); return; }
    if (mulai == null || selesai == null) { res.status(400).json({ status: "error", message: "jam harus format HH:MM" }); return; }
    if (mulai >= selesai) { res.status(400).json({ status: "error", message: "jam_mulai harus lebih awal dari jam_selesai" }); return; }
    if (mulai < JAM_BUKA || selesai > JAM_TUTUP) { res.status(400).json({ status: "error", message: "jam harus di dalam 07:00-20:00" }); return; }

    const kelas = await db.kelas.findUnique({ where: { id_kelas } });
    if (!kelas) { res.status(404).json({ status: "error", message: "id_kelas tidak terdaftar" }); return; }
    if (role === "DOSEN" && kelas.id_dosen !== id_user) { res.status(403).json({ status: "forbidden", message: "kelas ini bukan milik anda" }); return; }

    const ruangan = await db.ruangan.findUnique({ where: { id_ruangan } });
    if (!ruangan) { res.status(404).json({ status: "error", message: "id_ruangan tidak terdaftar" }); return; }

    try {
        const baru = await withTx(async (tx) => {
            const lain = await tx.jadwal.findMany({
                where: {
                    hari: hari as Hari,
                    OR: [
                        { id_ruangan },
                        { id_kelas },
                        { kelas: { id_dosen: kelas.id_dosen, id_periode: kelas.id_periode } }
                    ]
                },
                select: {
                    id_jadwal: true,
                    id_kelas: true,
                    id_ruangan: true,
                    jam_mulai: true,
                    jam_selesai: true,
                    kelas: { select: { id_dosen: true, kode_mk: true, nama_kelas: true } }
                }
            });

            // cek bentrok ruangan, kelas, atau dosen di hari yg sama
            const bentrok = lain.find((b) => waktuBentrok(mulai, selesai, bacaMenit(b.jam_mulai), bacaMenit(b.jam_selesai)));
            if (bentrok) {
                let sebab = "dosen (sudah mengajar kelas lain)";
                if (bentrok.id_ruangan === id_ruangan) sebab = "ruangan";
                else if (bentrok.id_kelas === id_kelas) sebab = "kelas";
                else if (bentrok.kelas) sebab = `jadwal mengajar dosen (${bentrok.kelas.kode_mk} ${bentrok.kelas.nama_kelas})`;
                throw Object.assign(new Error("bentrok " + sebab + " dengan jadwal #" + bentrok.id_jadwal), { status: 409 });
            }

            return tx.jadwal.create({
                data: { id_kelas, id_ruangan, hari: hari as Hari, jam_mulai: keWaktu(mulai), jam_selesai: keWaktu(selesai) }
            });
        });

        res.status(201).json({ status: "success", data: { id_jadwal: baru.id_jadwal } });
    } catch (e: any) {
        if (typeof e?.status === "number") { res.status(e.status).json({ status: "error", message: e.message }); return; }
        throw e;
    }
});

// ambil jadwal kuliah sesuai role (admin = semua, dosen = diajar, mhs = diambil)
jadwalRouter.get("/", authenticate, requireRole("ADMIN", "DOSEN", "MAHASISWA"), async (req, res) => {
    const { id_user, role } = currentUser(req);

    const where: Prisma.JadwalWhereInput =
        role === "DOSEN" ? { kelas: { id_dosen: id_user } }
            : role === "MAHASISWA" ? { kelas: { anggotaKelas: { some: { id_mahasiswa: id_user } } } }
                : {};

    const data = await db.jadwal.findMany({
        where,
        orderBy: [{ hari: "asc" }, { jam_mulai: "asc" }],
        select: {
            id_jadwal: true, hari: true, jam_mulai: true, jam_selesai: true,
            kelas: { select: { id_kelas: true, nama_kelas: true, kode_mk: true, mataKuliah: { select: { nama_mk: true } } } },
            ruangan: { select: { id_ruangan: true, nama_ruangan: true } }
        }
    });

    const hasil = data.map((j) => ({
        id_jadwal: j.id_jadwal,
        hari: j.hari,
        jam_mulai: keHHMM(bacaMenit(j.jam_mulai)),
        jam_selesai: keHHMM(bacaMenit(j.jam_selesai)),
        kelas: j.kelas,
        ruangan: j.ruangan
    }));

    res.status(200).json({ status: "success", data: hasil });
});

// hapus jadwal mengajar (admin atau dosen pemilik kelas)
jadwalRouter.delete("/:id_jadwal", authenticate, requireRole("ADMIN", "DOSEN"), async (req, res) => {
    const { id_user, role } = currentUser(req);
    const id_jadwal = Number(req.params.id_jadwal);
    if (!Number.isInteger(id_jadwal) || id_jadwal <= 0) { res.status(400).json({ status: "error", message: "id_jadwal harus angka" }); return; }

    const existing = await db.jadwal.findUnique({
        where: { id_jadwal },
        select: { id_jadwal: true, kelas: { select: { id_dosen: true } } }
    });
    if (!existing) { res.status(404).json({ status: "error", message: "id_jadwal tidak terdaftar" }); return; }
    if (role === "DOSEN" && existing.kelas.id_dosen !== id_user) {
        res.status(403).json({ status: "forbidden", message: "jadwal ini bukan milik anda" });
        return;
    }

    try {
        await db.jadwal.delete({ where: { id_jadwal } });
        res.status(200).json({ status: "success" });
    } catch (e: any) {
        if (e.code === "P2025") { res.status(404).json({ status: "error", message: "id_jadwal tidak terdaftar" }); return; }
        if (e.code === "P2003") { res.status(409).json({ status: "error", message: "jadwal masih terikat kegiatan khusus" }); return; }
        throw e;
    }
});

// daftar opsi jadwal kelas & ujian buat kegiatan khusus dosen
jadwalRouter.get("/kegiatan-khusus/opsi", authenticate, requireRole("DOSEN"), async (_req, res) => {
    const periode = await db.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } });
    const [jadwalKelas, jadwalUjian] = await Promise.all([
        db.jadwal.findMany({
            where: periode ? { kelas: { id_periode: periode.id_periode } } : undefined,
            orderBy: [{ hari: "asc" }, { jam_mulai: "asc" }],
            select: {
                id_jadwal: true, hari: true, jam_mulai: true, jam_selesai: true,
                kelas: { select: { id_kelas: true, kode_mk: true, nama_kelas: true, mataKuliah: { select: { nama_mk: true } } } },
                ruangan: { select: { nama_ruangan: true } }
            }
        }),
        db.jadwalUjian.findMany({
            orderBy: [{ tanggal: "asc" }, { jam_mulai: "asc" }],
            select: {
                id_jadwal_ujian: true, kode_mk: true, jenis: true, tanggal: true, jam_mulai: true, jam_selesai: true,
                mataKuliah: { select: { nama_mk: true } },
                ruangan: { select: { nama_ruangan: true } }
            }
        })
    ]);

    res.status(200).json({
        status: "success",
        data: {
            kelas: jadwalKelas.map((j) => ({
                id_jadwal: j.id_jadwal,
                id_kelas: j.kelas.id_kelas,
                kode_mk: j.kelas.kode_mk,
                nama_mk: j.kelas.mataKuliah.nama_mk,
                nama_kelas: j.kelas.nama_kelas,
                hari: j.hari,
                jam_mulai: keHHMM(bacaMenit(j.jam_mulai)),
                jam_selesai: keHHMM(bacaMenit(j.jam_selesai)),
                nama_ruangan: j.ruangan.nama_ruangan
            })),
            ujian: jadwalUjian.map((u) => ({
                id_jadwal_ujian: u.id_jadwal_ujian,
                kode_mk: u.kode_mk,
                nama_mk: u.mataKuliah.nama_mk,
                jenis: u.jenis,
                tanggal: keTanggalISO(u.tanggal),
                jam_mulai: keHHMM(bacaMenit(u.jam_mulai)),
                jam_selesai: keHHMM(bacaMenit(u.jam_selesai)),
                nama_ruangan: u.ruangan.nama_ruangan
            }))
        }
    });
});

jadwalRouter.get("/kegiatan-khusus", authenticate, requireRole("DOSEN"), async (req, res) => {
    const { id_user } = currentUser(req);
    const data = await db.kegiatanKhusus.findMany({
        where: { id_dosen: id_user },
        orderBy: [{ tanggal: "asc" }, { jam_mulai: "asc" }],
        include: {
            kelas: { select: { kode_mk: true, nama_kelas: true, mataKuliah: { select: { nama_mk: true } } } },
            jadwalUjian: { select: { kode_mk: true, jenis: true, ruangan: { select: { nama_ruangan: true } } } },
            jadwal: { select: { hari: true, ruangan: { select: { nama_ruangan: true } } } }
        }
    });
    res.status(200).json({
        status: "success",
        data: data.map((k) => ({
            ...k,
            tanggal: keTanggalISO(k.tanggal),
            jam_mulai: keHHMM(bacaMenit(k.jam_mulai)),
            jam_selesai: keHHMM(bacaMenit(k.jam_selesai))
        }))
    });
});

// pastiin dosen gak bentrok sm ngajar/kegiatan/presentasi di tanggal itu
async function cekBentrokDosenPadaTanggal(id_dosen: number, tanggal: Date, mulai: number, selesai: number): Promise<string | null> {
    const hari = tanggalKeHari(tanggal);
    const [periode, libur, kegLain, presLain] = await Promise.all([
        db.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } }),
        db.hariLibur.findUnique({ where: { tanggal } }),
        db.kegiatanKhusus.findMany({ where: { id_dosen, tanggal } }),
        db.jadwalPresentasi.findMany({
            where: { tanggal, kelompok: { some: { kelas: { id_dosen } } } },
            select: { jam_mulai: true, jam_selesai: true }
        })
    ]);

    if (hari && !libur) {
        const mengajar = await db.jadwal.findMany({
            where: { hari, kelas: { id_dosen, ...(periode ? { id_periode: periode.id_periode } : {}) } },
            include: { kelas: { select: { kode_mk: true, nama_kelas: true } } }
        });
        const bm = mengajar.find((j) => waktuBentrok(mulai, selesai, bacaMenit(j.jam_mulai), bacaMenit(j.jam_selesai)));
        if (bm) return `Bentrok dengan jadwal mengajar ${bm.kelas.kode_mk} ${bm.kelas.nama_kelas} (${keHHMM(bacaMenit(bm.jam_mulai))}-${keHHMM(bacaMenit(bm.jam_selesai))})`;
    }

    const bk = kegLain.find((k) => waktuBentrok(mulai, selesai, bacaMenit(k.jam_mulai), bacaMenit(k.jam_selesai)));
    if (bk) return `Bentrok dengan kegiatan khusus lain (${keHHMM(bacaMenit(bk.jam_mulai))}-${keHHMM(bacaMenit(bk.jam_selesai))})`;

    const bp = presLain.find((p) => waktuBentrok(mulai, selesai, bacaMenit(p.jam_mulai), bacaMenit(p.jam_selesai)));
    if (bp) return `Bentrok dengan jadwal presentasi (${keHHMM(bacaMenit(bp.jam_mulai))}-${keHHMM(bacaMenit(bp.jam_selesai))})`;

    return null;
}

// tambah kegiatan khusus dosen (ambil alih kelas atau ngawas ujian)
jadwalRouter.post("/kegiatan-khusus", authenticate, requireRole("DOSEN"), async (req, res) => {
    const { id_user } = currentUser(req);
    const rawJenis = typeof req.body.jenis === "string" ? req.body.jenis.trim().toUpperCase() : "";
    const jenisMap: Record<string, JenisKegiatan> = {
        AMBIL_ALIH_KELAS: JenisKegiatan.AMBIL_ALIH_KELAS,
        MENGAMBIL_ALIH_KELAS: JenisKegiatan.AMBIL_ALIH_KELAS,
        NGAWAS_UJIAN: JenisKegiatan.NGAWAS_UJIAN,
        MENGAWASI_UJIAN: JenisKegiatan.NGAWAS_UJIAN
    };
    const jenis = jenisMap[rawJenis];
    if (!jenis) { res.status(400).json({ status: "error", message: "jenis kegiatan khusus tidak valid" }); return; }

    if (jenis === JenisKegiatan.AMBIL_ALIH_KELAS) {
        const id_jadwal = Number(req.body.id_jadwal);
        const tanggal = parseTanggalUTC(req.body.tanggal);
        if (!Number.isInteger(id_jadwal) || id_jadwal <= 0) { res.status(400).json({ status: "error", message: "id_jadwal wajib dipilih" }); return; }
        if (!tanggal) { res.status(400).json({ status: "error", message: "tanggal wajib format YYYY-MM-DD" }); return; }

        const j = await db.jadwal.findUnique({ where: { id_jadwal } });
        if (!j) { res.status(404).json({ status: "error", message: "jadwal kelas tidak ditemukan" }); return; }

        const hariTgl = tanggalKeHari(tanggal);
        if (hariTgl !== j.hari) {
            res.status(400).json({ status: "error", message: `tanggal harus jatuh pada hari ${j.hari}` });
            return;
        }

        const bentrokMsg = await cekBentrokDosenPadaTanggal(id_user, tanggal, bacaMenit(j.jam_mulai), bacaMenit(j.jam_selesai));
        if (bentrokMsg) { res.status(409).json({ status: "error", message: bentrokMsg }); return; }

        const created = await db.kegiatanKhusus.create({
            data: {
                id_dosen: id_user,
                jenis,
                tanggal,
                jam_mulai: j.jam_mulai,
                jam_selesai: j.jam_selesai,
                id_kelas: j.id_kelas,
                id_jadwal: j.id_jadwal
            }
        });
        res.status(201).json({ status: "success", data: created });
        return;
    }

    const id_jadwal_ujian = Number(req.body.id_jadwal_ujian);
    if (!Number.isInteger(id_jadwal_ujian) || id_jadwal_ujian <= 0) {
        res.status(400).json({ status: "error", message: "id_jadwal_ujian wajib dipilih" });
        return;
    }

    const u = await db.jadwalUjian.findUnique({ where: { id_jadwal_ujian } });
    if (!u) { res.status(404).json({ status: "error", message: "jadwal ujian tidak ditemukan" }); return; }

    const bentrokMsg = await cekBentrokDosenPadaTanggal(id_user, u.tanggal, bacaMenit(u.jam_mulai), bacaMenit(u.jam_selesai));
    if (bentrokMsg) { res.status(409).json({ status: "error", message: bentrokMsg }); return; }

    const created = await db.kegiatanKhusus.create({
        data: {
            id_dosen: id_user,
            jenis,
            tanggal: u.tanggal,
            jam_mulai: u.jam_mulai,
            jam_selesai: u.jam_selesai,
            id_jadwal_ujian: u.id_jadwal_ujian
        }
    });
    res.status(201).json({ status: "success", data: created });
});

jadwalRouter.delete("/kegiatan-khusus/:id_kegiatan", authenticate, requireRole("DOSEN"), async (req, res) => {
    const { id_user } = currentUser(req);
    const id_kegiatan = Number(req.params.id_kegiatan);
    if (!Number.isInteger(id_kegiatan) || id_kegiatan <= 0) {
        res.status(400).json({ status: "error", message: "id_kegiatan tidak valid" });
        return;
    }

    const existing = await db.kegiatanKhusus.findUnique({ where: { id_kegiatan } });
    if (!existing) { res.status(404).json({ status: "error", message: "kegiatan tidak ditemukan" }); return; }
    if (existing.id_dosen !== id_user) { res.status(403).json({ status: "forbidden", message: "kegiatan ini bukan milik anda" }); return; }

    await db.kegiatanKhusus.delete({ where: { id_kegiatan } });
    res.status(200).json({ status: "success", message: "kegiatan khusus dihapus" });
});

// timeline jadwal mingguan dosen/mahasiswa (di-clamp di rentang UTS-UAS)
jadwalRouter.get("/timeline", authenticate, requireRole("DOSEN", "MAHASISWA"), async (req, res) => {
    const { id_user, role } = currentUser(req);
    const periode = await db.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } });
    if (!periode) {
        res.status(409).json({ status: "error", message: "belum ada periode akademik" });
        return;
    }

    const utsMonday = getMondayUTC(periode.tgl_mulai_uts);
    const uasMonday = getMondayUTC(periode.tgl_selesai_uas);

    let reqMonday = typeof req.query.weekStart === "string" ? parseTanggalUTC(req.query.weekStart) : null;
    if (!reqMonday) {
        const now = new Date();
        reqMonday = getMondayUTC(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())));
    } else {
        reqMonday = getMondayUTC(reqMonday);
    }


    if (reqMonday < utsMonday) reqMonday = utsMonday;
    if (reqMonday > uasMonday) reqMonday = uasMonday;

    const weekFriday = addDaysUTC(reqMonday, 4);
    const mingguKe = Math.round((reqMonday.getTime() - utsMonday.getTime()) / (7 * 24 * 60 * 60 * 1000)) + 1;
    const hasPrev = reqMonday > utsMonday;
    const hasNext = reqMonday < uasMonday;

    const liburRows = await db.hariLibur.findMany({
        where: { tanggal: { gte: reqMonday, lte: weekFriday } }
    });
    const liburMap = new Map(liburRows.map((l) => [keTanggalISO(l.tanggal), l.keterangan]));

    const days = HARI_LIST.map((hari, idx) => {
        const dt = addDaysUTC(reqMonday!, idx);
        const iso = keTanggalISO(dt);
        return {
            hari,
            tanggal: iso,
            isLibur: liburMap.has(iso),
            keteranganLibur: liburMap.get(iso) ?? null
        };
    });

    const dateByHari = new Map(days.map((d) => [d.hari, d.tanggal]));

    // kumpulin event personal (kuliah, ujian, presentasi, kegiatan khusus)
    type SlotEvent = {
        tipe: "KULIAH" | "UJIAN" | "PRESENTASI" | "KEGIATAN_KHUSUS" | "KONFLIK";
        hari: Hari;
        tanggal: string;
        jam_mulai: string;
        jam_selesai: string;
        judul: string;
        subjudul: string;
        kode_mk?: string;
        id_jadwalP?: number;
        jumlahKonflik?: number;
    };
    const events: SlotEvent[] = [];

    if (role === "DOSEN") {
        const kelasDosen = await db.kelas.findMany({
            where: { id_dosen: id_user, id_periode: periode.id_periode },
            select: { id_kelas: true, kode_mk: true }
        });
        const kelasIds = kelasDosen.map((k) => k.id_kelas);
        const mkCodes = [...new Set(kelasDosen.map((k) => k.kode_mk))];

        const [jadwalKuliah, jadwalUjian, presentasiRows, kegiatanRows] = await Promise.all([
            db.jadwal.findMany({
                where: { id_kelas: { in: kelasIds } },
                include: {
                    kelas: { select: { kode_mk: true, nama_kelas: true, mataKuliah: { select: { nama_mk: true } } } },
                    ruangan: { select: { nama_ruangan: true } }
                }
            }),
            db.jadwalUjian.findMany({
                where: { kode_mk: { in: mkCodes }, tanggal: { gte: reqMonday, lte: weekFriday } },
                include: { ruangan: { select: { nama_ruangan: true } }, mataKuliah: { select: { nama_mk: true } } }
            }),
            db.jadwalPresentasi.findMany({
                where: { tanggal: { gte: reqMonday, lte: weekFriday }, kelompok: { some: { id_kelas: { in: kelasIds } } } },
                include: {
                    ruangan: { select: { nama_ruangan: true } },
                    kelompok: { include: { kelas: { select: { kode_mk: true, nama_kelas: true } } } }
                }
            }),
            db.kegiatanKhusus.findMany({
                where: { id_dosen: id_user, tanggal: { gte: reqMonday, lte: weekFriday } },
                include: {
                    kelas: { select: { kode_mk: true, nama_kelas: true } },
                    jadwal: { select: { ruangan: { select: { nama_ruangan: true } } } },
                    jadwalUjian: { select: { kode_mk: true, jenis: true, ruangan: { select: { nama_ruangan: true } } } }
                }
            })
        ]);

        for (const j of jadwalKuliah) {
            const tgl = dateByHari.get(j.hari);
            if (!tgl || liburMap.has(tgl)) continue;
            events.push({
                tipe: "KULIAH",
                hari: j.hari,
                tanggal: tgl,
                jam_mulai: keHHMM(bacaMenit(j.jam_mulai)),
                jam_selesai: keHHMM(bacaMenit(j.jam_selesai)),
                judul: `${j.kelas.kode_mk} · ${j.kelas.nama_kelas}`,
                subjudul: j.ruangan.nama_ruangan,
                kode_mk: j.kelas.kode_mk
            });
        }
        for (const u of jadwalUjian) {
            const h = tanggalKeHari(u.tanggal);
            if (!h) continue;
            events.push({
                tipe: "UJIAN",
                hari: h,
                tanggal: keTanggalISO(u.tanggal),
                jam_mulai: keHHMM(bacaMenit(u.jam_mulai)),
                jam_selesai: keHHMM(bacaMenit(u.jam_selesai)),
                judul: `${u.jenis} ${u.kode_mk}`,
                subjudul: u.ruangan.nama_ruangan,
                kode_mk: u.kode_mk
            });
        }
        for (const p of presentasiRows) {
            const h = tanggalKeHari(p.tanggal);
            if (!h) continue;
            const kel = p.kelompok[0];
            events.push({
                tipe: "PRESENTASI",
                hari: h,
                tanggal: keTanggalISO(p.tanggal),
                jam_mulai: keHHMM(bacaMenit(p.jam_mulai)),
                jam_selesai: keHHMM(bacaMenit(p.jam_selesai)),
                judul: `Presentasi ${kel ? kel.nama_kelompok : ""}`,
                subjudul: `${kel ? `${kel.kelas.kode_mk} ${kel.kelas.nama_kelas} · ` : ""}${p.ruangan.nama_ruangan}`,
                kode_mk: kel?.kelas.kode_mk,
                id_jadwalP: p.id_jadwalP
            });
        }
        for (const k of kegiatanRows) {
            const h = tanggalKeHari(k.tanggal);
            if (!h) continue;
            const label = k.jenis === "AMBIL_ALIH_KELAS"
                ? `Dosen Pengganti ${k.kelas?.kode_mk ?? ""} ${k.kelas?.nama_kelas ?? ""}`
                : `Ngawas ${k.jadwalUjian?.jenis ?? "Ujian"} ${k.jadwalUjian?.kode_mk ?? ""}`;
            const room = k.jadwal?.ruangan.nama_ruangan ?? k.jadwalUjian?.ruangan.nama_ruangan ?? "-";
            events.push({
                tipe: "KEGIATAN_KHUSUS",
                hari: h,
                tanggal: keTanggalISO(k.tanggal),
                jam_mulai: keHHMM(bacaMenit(k.jam_mulai)),
                jam_selesai: keHHMM(bacaMenit(k.jam_selesai)),
                judul: label.trim(),
                subjudul: room
            });
        }
    } else {
        // bagian timeline mahasiswa
        const anggotaKelas = await db.anggotaKelas.findMany({
            where: { id_mahasiswa: id_user, kelas: { id_periode: periode.id_periode } },
            select: { id_kelas: true, kelas: { select: { kode_mk: true } } }
        });
        const kelasIds = anggotaKelas.map((a) => a.id_kelas);
        const mkCodes = [...new Set(anggotaKelas.map((a) => a.kelas.kode_mk))];

        const [jadwalKuliah, jadwalUjian, presentasiRows] = await Promise.all([
            db.jadwal.findMany({
                where: { id_kelas: { in: kelasIds } },
                include: {
                    kelas: { select: { kode_mk: true, nama_kelas: true } },
                    ruangan: { select: { nama_ruangan: true } }
                }
            }),
            db.jadwalUjian.findMany({
                where: { kode_mk: { in: mkCodes }, tanggal: { gte: reqMonday, lte: weekFriday } },
                include: { ruangan: { select: { nama_ruangan: true } } }
            }),
            db.jadwalPresentasi.findMany({
                where: {
                    tanggal: { gte: reqMonday, lte: weekFriday },
                    kelompok: { some: { anggotaKelompok: { some: { id_mahasiswa: id_user } } } }
                },
                include: {
                    ruangan: { select: { nama_ruangan: true } },
                    kelompok: {
                        where: { anggotaKelompok: { some: { id_mahasiswa: id_user } } },
                        include: { kelas: { select: { kode_mk: true, nama_kelas: true } } }
                    }
                }
            })
        ]);

        for (const j of jadwalKuliah) {
            const tgl = dateByHari.get(j.hari);
            if (!tgl || liburMap.has(tgl)) continue;
            events.push({
                tipe: "KULIAH",
                hari: j.hari,
                tanggal: tgl,
                jam_mulai: keHHMM(bacaMenit(j.jam_mulai)),
                jam_selesai: keHHMM(bacaMenit(j.jam_selesai)),
                judul: `${j.kelas.kode_mk} · ${j.kelas.nama_kelas}`,
                subjudul: j.ruangan.nama_ruangan,
                kode_mk: j.kelas.kode_mk
            });
        }
        for (const u of jadwalUjian) {
            const h = tanggalKeHari(u.tanggal);
            if (!h) continue;
            events.push({
                tipe: "UJIAN",
                hari: h,
                tanggal: keTanggalISO(u.tanggal),
                jam_mulai: keHHMM(bacaMenit(u.jam_mulai)),
                jam_selesai: keHHMM(bacaMenit(u.jam_selesai)),
                judul: `${u.jenis} ${u.kode_mk}`,
                subjudul: u.ruangan.nama_ruangan,
                kode_mk: u.kode_mk
            });
        }
        for (const p of presentasiRows) {
            const h = tanggalKeHari(p.tanggal);
            if (!h) continue;
            const kel = p.kelompok[0];
            events.push({
                tipe: "PRESENTASI",
                hari: h,
                tanggal: keTanggalISO(p.tanggal),
                jam_mulai: keHHMM(bacaMenit(p.jam_mulai)),
                jam_selesai: keHHMM(bacaMenit(p.jam_selesai)),
                judul: `Presentasi ${kel ? kel.nama_kelompok : ""}`,
                subjudul: `${kel ? `${kel.kelas.kode_mk} ${kel.kelas.nama_kelas} · ` : ""}${p.ruangan.nama_ruangan}`,
                kode_mk: kel?.kelas.kode_mk,
                id_jadwalP: p.id_jadwalP
            });
        }
    }

    // overlay slot bentrok anggota kelompok & dosen pengampu kalau id_kelompok dipilih
    const konflikSlots: { hari: Hari; tanggal: string; jam_mulai: string; jam_selesai: string; jumlahBentrok: number; detail: string[] }[] = [];
    const idKelompokParam = req.query.id_kelompok ? Number(req.query.id_kelompok) : null;
    if (idKelompokParam && Number.isInteger(idKelompokParam) && idKelompokParam > 0) {
        const kelompok = await db.kelompok.findUnique({
            where: { id_kelompok: idKelompokParam },
            include: {
                kelas: { select: { id_dosen: true, dosen: { select: { user: { select: { nama: true } } } } } },
                anggotaKelompok: {
                    include: { mahasiswa: { select: { id_user: true, user: { select: { nama: true } } } } }
                }
            }
        });
        if (kelompok) {
            const memberIds = kelompok.anggotaKelompok.map((a) => a.id_mahasiswa);
            const memberNames = new Map(kelompok.anggotaKelompok.map((a) => [a.id_mahasiswa, a.mahasiswa.user.nama]));

            if (memberIds.length > 0) {
                const [mhsKelas, mhsPres] = await Promise.all([
                    db.anggotaKelas.findMany({
                        where: { id_mahasiswa: { in: memberIds }, kelas: { id_periode: periode.id_periode } },
                        select: {
                            id_mahasiswa: true,
                            kelas: {
                                select: {
                                    kode_mk: true,
                                    nama_kelas: true,
                                    jadwal: { select: { hari: true, jam_mulai: true, jam_selesai: true } }
                                }
                            }
                        }
                    }),
                    db.kelompok.findMany({
                        where: {
                            id_kelompok: { not: kelompok.id_kelompok },
                            id_jadwalP: { not: null },
                            anggotaKelompok: { some: { id_mahasiswa: { in: memberIds } } },
                            jadwalP: { tanggal: { gte: reqMonday, lte: weekFriday } }
                        },
                        select: {
                            nama_kelompok: true,
                            jadwalP: { select: { tanggal: true, jam_mulai: true, jam_selesai: true } },
                            anggotaKelompok: { where: { id_mahasiswa: { in: memberIds } }, select: { id_mahasiswa: true } }
                        }
                    })
                ]);

                const memberMkCodes = [...new Set(mhsKelas.map((m) => m.kelas.kode_mk))];
                const mhsUjian = memberMkCodes.length > 0
                    ? await db.jadwalUjian.findMany({ where: { kode_mk: { in: memberMkCodes }, tanggal: { gte: reqMonday, lte: weekFriday } } })
                    : [];

                for (const mk of mhsKelas) {
                    const nama = memberNames.get(mk.id_mahasiswa) ?? "Mahasiswa";
                    for (const j of mk.kelas.jadwal) {
                        const tgl = dateByHari.get(j.hari);
                        if (!tgl || liburMap.has(tgl)) continue;
                        konflikSlots.push({
                            hari: j.hari,
                            tanggal: tgl,
                            jam_mulai: keHHMM(bacaMenit(j.jam_mulai)),
                            jam_selesai: keHHMM(bacaMenit(j.jam_selesai)),
                            jumlahBentrok: 1,
                            detail: [`${nama} (${mk.kelas.kode_mk} ${mk.kelas.nama_kelas})`]
                        });
                    }
                }
                for (const u of mhsUjian) {
                    const h = tanggalKeHari(u.tanggal);
                    if (!h) continue;
                    const affected = new Set(mhsKelas.filter((m) => m.kelas.kode_mk === u.kode_mk).map((m) => memberNames.get(m.id_mahasiswa) ?? "Mahasiswa"));
                    if (affected.size > 0) {
                        konflikSlots.push({
                            hari: h,
                            tanggal: keTanggalISO(u.tanggal),
                            jam_mulai: keHHMM(bacaMenit(u.jam_mulai)),
                            jam_selesai: keHHMM(bacaMenit(u.jam_selesai)),
                            jumlahBentrok: affected.size,
                            detail: [...affected].map((n) => `${n} (${u.jenis} ${u.kode_mk})`)
                        });
                    }
                }
                for (const mp of mhsPres) {
                    if (!mp.jadwalP) continue;
                    const h = tanggalKeHari(mp.jadwalP.tanggal);
                    if (!h) continue;
                    const names = mp.anggotaKelompok.map((a) => `${memberNames.get(a.id_mahasiswa) ?? "Mahasiswa"} (Presentasi ${mp.nama_kelompok})`);
                    konflikSlots.push({
                        hari: h,
                        tanggal: keTanggalISO(mp.jadwalP.tanggal),
                        jam_mulai: keHHMM(bacaMenit(mp.jadwalP.jam_mulai)),
                        jam_selesai: keHHMM(bacaMenit(mp.jadwalP.jam_selesai)),
                        jumlahBentrok: names.length,
                        detail: names
                    });
                }
            }

            if (role === "MAHASISWA") {
                const namaDosen = kelompok.kelas.dosen?.user?.nama ?? "Dosen";
                const [dosenKuliah, dosenKegiatan, dosenPres] = await Promise.all([
                    db.jadwal.findMany({
                        where: { kelas: { id_dosen: kelompok.kelas.id_dosen, id_periode: periode.id_periode } },
                        select: {
                            hari: true, jam_mulai: true, jam_selesai: true,
                            kelas: { select: { kode_mk: true, nama_kelas: true } }
                        }
                    }),
                    db.kegiatanKhusus.findMany({
                        where: { id_dosen: kelompok.kelas.id_dosen, tanggal: { gte: reqMonday, lte: weekFriday } },
                        select: {
                            jenis: true, tanggal: true, jam_mulai: true, jam_selesai: true,
                            kelas: { select: { kode_mk: true, nama_kelas: true } },
                            jadwalUjian: { select: { kode_mk: true, jenis: true } }
                        }
                    }),
                    db.jadwalPresentasi.findMany({
                        where: {
                            tanggal: { gte: reqMonday, lte: weekFriday },
                            kelompok: { some: { id_kelompok: { not: kelompok.id_kelompok }, kelas: { id_dosen: kelompok.kelas.id_dosen } } }
                        },
                        select: {
                            tanggal: true, jam_mulai: true, jam_selesai: true,
                            kelompok: { select: { nama_kelompok: true, kelas: { select: { kode_mk: true } } } }
                        }
                    })
                ]);

                for (const j of dosenKuliah) {
                    const tgl = dateByHari.get(j.hari);
                    if (!tgl || liburMap.has(tgl)) continue;
                    konflikSlots.push({
                        hari: j.hari,
                        tanggal: tgl,
                        jam_mulai: keHHMM(bacaMenit(j.jam_mulai)),
                        jam_selesai: keHHMM(bacaMenit(j.jam_selesai)),
                        jumlahBentrok: 1,
                        detail: [`${namaDosen} (${j.kelas.kode_mk} ${j.kelas.nama_kelas})`]
                    });
                }
                for (const k of dosenKegiatan) {
                    const h = tanggalKeHari(k.tanggal);
                    if (!h) continue;
                    const ket = k.jenis === "AMBIL_ALIH_KELAS"
                        ? `Dosen Pengganti ${k.kelas?.kode_mk ?? ""} ${k.kelas?.nama_kelas ?? ""}`.trim()
                        : `Ngawas ${k.jadwalUjian?.jenis ?? "Ujian"} ${k.jadwalUjian?.kode_mk ?? ""}`.trim();
                    konflikSlots.push({
                        hari: h,
                        tanggal: keTanggalISO(k.tanggal),
                        jam_mulai: keHHMM(bacaMenit(k.jam_mulai)),
                        jam_selesai: keHHMM(bacaMenit(k.jam_selesai)),
                        jumlahBentrok: 1,
                        detail: [`${namaDosen} (${ket})`]
                    });
                }
                for (const p of dosenPres) {
                    const h = tanggalKeHari(p.tanggal);
                    if (!h) continue;
                    const kel = p.kelompok[0];
                    konflikSlots.push({
                        hari: h,
                        tanggal: keTanggalISO(p.tanggal),
                        jam_mulai: keHHMM(bacaMenit(p.jam_mulai)),
                        jam_selesai: keHHMM(bacaMenit(p.jam_selesai)),
                        jumlahBentrok: 1,
                        detail: [`${namaDosen} (Presentasi ${kel ? `${kel.kelas.kode_mk} ${kel.nama_kelompok}` : ""})`.trim()]
                    });
                }
            }
        }
    }

    res.status(200).json({
        status: "success",
        data: {
            periode: {
                id_periode: periode.id_periode,
                tahun_ajaran: periode.tahun_ajaran,
                semester: periode.semester,
                tgl_mulai_uts: keTanggalISO(periode.tgl_mulai_uts),
                tgl_selesai_uas: keTanggalISO(periode.tgl_selesai_uas)
            },
            week: {
                start: keTanggalISO(reqMonday),
                end: keTanggalISO(weekFriday),
                mingguKe,
                hasPrev,
                hasNext,
                days
            },
            events,
            konflikSlots
        }
    });
});
