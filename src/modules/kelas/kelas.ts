import "dotenv/config";
import { Router } from "express";
import { authenticate, currentUser, requireRole } from "../auth/middleware.js";
import { db } from "../../config/db.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { withTx } from "../../config/tx.js";
import { bacaMenit, keHHMM, waktuBentrok } from "../../utils/time.js";

export const kelasRouter = Router();

// tambah kelas baru di periode aktif
kelasRouter.post("/", authenticate, requireRole("ADMIN"), async (req, res) => {
    const kode_mk = typeof req.body.kode_mk === "string" ? req.body.kode_mk.trim() : "";
    const nama_kelas = typeof req.body.nama_kelas === "string" ? req.body.nama_kelas.trim() : "";
    const { id_dosen, id_ruangan, kuota, deadlineKelompok } = req.body;

    if (!kode_mk || !nama_kelas) { res.status(400).json({ status: "error", message: "kode_mk dan nama_kelas wajib diisi" }); return; }
    if (nama_kelas.length > 5) { res.status(400).json({ status: "error", message: "nama_kelas maksimal 5 karakter" }); return; }
    if (kode_mk.length > 10) { res.status(400).json({ status: "error", message: "kode_mk maksimal 10 karakter" }); return; }
    if (!Number.isInteger(id_dosen) || !Number.isInteger(kuota)) { res.status(400).json({ status: "error", message: "id_dosen dan kuota harus angka bulat" }); return; }
    if (id_ruangan != null && !Number.isInteger(id_ruangan)) { res.status(400).json({ status: "error", message: "id_ruangan tidak valid" }); return; }
    if (kuota <= 0) { res.status(400).json({ status: "error", message: "kuota harus lebih besar dari 0" }); return; }

    let deadline: Date | null = null;
    if (deadlineKelompok != null) {
        deadline = new Date(deadlineKelompok);
        if (Number.isNaN(deadline.getTime())) { res.status(400).json({ status: "error", message: "deadlineKelompok bukan tanggal valid" }); return; }
    }

    const mk = await db.matakuliah.findUnique({ where: { kode_mk: kode_mk } });
    if (!mk) { res.status(404).json({ status: "error", message: "kode_mk tidak terdaftar" }); return; }

    const dosen = await db.dosen.findUnique({ where: { id_user: id_dosen } });
    if (!dosen) { res.status(404).json({ status: "error", message: "id_dosen tidak terdaftar sebagai dosen" }); return; }

    if (id_ruangan != null) {
        const ruang = await db.ruangan.findUnique({ where: { id_ruangan: id_ruangan } });
        if (!ruang) { res.status(404).json({ status: "error", message: "id_ruangan tidak terdaftar" }); return; }
    }

    const periode = await db.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } });
    if (!periode) { res.status(409).json({ status: "error", message: "belum ada periode akademik" }); return; }

    try {
        const baru = await db.kelas.create({
            data: {
                kode_mk, nama_kelas, id_dosen, kuota,
                id_periode: periode.id_periode,
                id_ruangan: id_ruangan ?? null,
                deadlineKelompok: deadline
            }
        });
        res.status(201).json({ status: "success", data: { id_kelas: baru.id_kelas } });
    } catch (e: any) {
        if (e.code === "P2002") { res.status(409).json({ status: "error", message: "nama kelas sudah dipakai di periode ini" }); return; }
        throw e;
    }
});

// ambil daftar kelas sesuai role (admin = semua, dosen = yg diampu, mhs = yg diikuti)
kelasRouter.get("/", authenticate, requireRole("ADMIN", "DOSEN", "MAHASISWA"), async (req, res) => {
    const { id_user, role } = currentUser(req);

    const where: Prisma.KelasWhereInput =
        role === "DOSEN" ? { id_dosen: id_user }
            : role === "MAHASISWA" ? { anggotaKelas: { some: { id_mahasiswa: id_user } } }
                : {};

    const data = await db.kelas.findMany({
        where,
        orderBy: { id_kelas: "desc" },
        select: {
            id_kelas: true, nama_kelas: true, kode_mk: true, id_periode: true, kuota: true,
            id_ruangan: true, statusSlotKelompok: true, deadlineKelompok: true,
            mataKuliah: { select: { nama_mk: true, sks: true } },
            dosen: { select: { id_user: true, NIP: true, user: { select: { nama: true } } } },
            ruangan: { select: { nama_ruangan: true } },
            _count: { select: { anggotaKelas: true } }
        }
    });

    res.status(200).json({ status: "success", data: data });
});

// edit kelas (dosen cuma boleh ubah status slot & deadline)
kelasRouter.patch("/:id_kelas", authenticate, requireRole("ADMIN", "DOSEN"), async (req, res) => {
    const { id_user, role } = currentUser(req);
    const id_kelas = Number(req.params.id_kelas);
    if (!Number.isInteger(id_kelas) || id_kelas <= 0) { res.status(400).json({ status: "error", message: "id_kelas harus angka" }); return; }

    const kelas = await db.kelas.findUnique({ where: { id_kelas: id_kelas }, select: { id_dosen: true } });
    if (!kelas) { res.status(404).json({ status: "error", message: "id_kelas tidak terdaftar" }); return; }
    if (role === "DOSEN" && kelas.id_dosen !== id_user) { res.status(403).json({ status: "forbidden", message: "kelas ini bukan milik anda" }); return; }

    const adminSaja = ["nama_kelas", "kuota", "id_dosen", "id_ruangan"];
    if (role === "DOSEN" && adminSaja.some((f) => f in req.body)) {
        res.status(403).json({ status: "forbidden", message: "dosen hanya dapat mengubah status slot dan deadline" }); return;
    }

    const data: Prisma.KelasUncheckedUpdateInput = {};

    if ("nama_kelas" in req.body) {
        const nama = typeof req.body.nama_kelas === "string" ? req.body.nama_kelas.trim() : "";
        if (!nama || nama.length > 5) { res.status(400).json({ status: "error", message: "nama_kelas wajib diisi, maksimal 5 karakter" }); return; }
        data.nama_kelas = nama;
    }

    if ("kuota" in req.body) {
        if (!Number.isInteger(req.body.kuota) || req.body.kuota <= 0) { res.status(400).json({ status: "error", message: "kuota harus bilangan bulat lebih dari 0" }); return; }
        const anggota = await db.anggotaKelas.count({ where: { id_kelas: id_kelas } });
        if (req.body.kuota < anggota) { res.status(409).json({ status: "error", message: "kuota tidak boleh lebih kecil dari jumlah anggota saat ini (" + anggota + ")" }); return; }
        data.kuota = req.body.kuota;
    }

    if ("id_dosen" in req.body) {
        if (!Number.isInteger(req.body.id_dosen)) { res.status(400).json({ status: "error", message: "id_dosen tidak valid" }); return; }
        const dosen = await db.dosen.findUnique({ where: { id_user: req.body.id_dosen } });
        if (!dosen) { res.status(404).json({ status: "error", message: "id_dosen tidak terdaftar sebagai dosen" }); return; }
        data.id_dosen = req.body.id_dosen;
    }

    if ("id_ruangan" in req.body) {
        if (req.body.id_ruangan === null) { data.id_ruangan = null; }
        else {
            if (!Number.isInteger(req.body.id_ruangan)) { res.status(400).json({ status: "error", message: "id_ruangan tidak valid" }); return; }
            const ruang = await db.ruangan.findUnique({ where: { id_ruangan: req.body.id_ruangan } });
            if (!ruang) { res.status(404).json({ status: "error", message: "id_ruangan tidak terdaftar" }); return; }
            data.id_ruangan = req.body.id_ruangan;
        }
    }

    if ("deadlineKelompok" in req.body) {
        if (req.body.deadlineKelompok === null) { data.deadlineKelompok = null; }
        else {
            const deadline = new Date(req.body.deadlineKelompok);
            if (Number.isNaN(deadline.getTime())) { res.status(400).json({ status: "error", message: "deadlineKelompok bukan tanggal valid" }); return; }
            data.deadlineKelompok = deadline;
        }
    }

    if ("statusSlotKelompok" in req.body) {
        if (!["BUKA", "TUTUP"].includes(req.body.statusSlotKelompok)) { res.status(400).json({ status: "error", message: "statusSlotKelompok harus BUKA atau TUTUP" }); return; }
        data.statusSlotKelompok = req.body.statusSlotKelompok;
    }

    if (Object.keys(data).length === 0) { res.status(400).json({ status: "error", message: "tidak ada field yang diubah" }); return; }

    try {
        await db.kelas.update({ where: { id_kelas: id_kelas }, data: data });
        res.status(200).json({ status: "success" });
    } catch (e: any) {
        if (e.code === "P2002") { res.status(409).json({ status: "error", message: "nama kelas sudah dipakai di periode ini" }); return; }
        if (e.code === "P2025") { res.status(404).json({ status: "error", message: "id_kelas tidak terdaftar" }); return; }
        throw e;
    }
});

// hapus kelas (ditolak kalau udah ada kelompok yg terjadwal presentasi)
kelasRouter.delete("/:id_kelas", authenticate, requireRole("ADMIN"), async (req, res) => {
    const id_kelas = Number(req.params.id_kelas);
    if (!Number.isInteger(id_kelas) || id_kelas <= 0) { res.status(400).json({ status: "error", message: "id_kelas harus angka" }); return; }

    const kelas = await db.kelas.findUnique({
        where: { id_kelas: id_kelas },
        select: { _count: { select: { anggotaKelas: true, kelompok: true } } }
    });
    if (!kelas) { res.status(404).json({ status: "error", message: "id_kelas tidak terdaftar" }); return; }

    const terjadwal = await db.kelompok.count({ where: { id_kelas: id_kelas, id_jadwalP: { not: null } } });
    if (terjadwal > 0) {
        res.status(409).json({ status: "error", message: "kelas sudah punya " + terjadwal + " kelompok dengan jadwal presentasi; hapus jadwalnya dulu" });
        return;
    }

    try {
        await db.kelas.delete({ where: { id_kelas: id_kelas } });
        res.status(200).json({ status: "success", dihapus: { kelompok: kelas._count.kelompok, anggota: kelas._count.anggotaKelas } });
    } catch (e: any) {
        if (e.code === "P2025") { res.status(404).json({ status: "error", message: "id_kelas tidak terdaftar" }); return; }
        if (e.code === "P2003") { res.status(409).json({ status: "error", message: "kelas masih terikat data lain" }); return; }
        throw e;
    }
});

// daftar kelas yg bisa dipilih mahasiswa pada periode terbaru
kelasRouter.get("/tersedia", authenticate, requireRole("MAHASISWA"), async (_req, res) => {
    const periode = await db.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } });
    if (!periode) { res.status(409).json({ status: "error", message: "belum ada periode akademik" }); return; }

    const kelas = await db.kelas.findMany({
        where: { id_periode: periode.id_periode },
        orderBy: [{ kode_mk: "asc" }, { nama_kelas: "asc" }],
        select: {
            id_kelas: true, nama_kelas: true, kode_mk: true, kuota: true,
            mataKuliah: { select: { nama_mk: true, sks: true } },
            dosen: { select: { NIP: true, user: { select: { nama: true } } } },
            ruangan: { select: { id_ruangan: true, nama_ruangan: true } },
            jadwal: {
                orderBy: [{ hari: "asc" }, { jam_mulai: "asc" }],
                select: {
                    id_jadwal: true, hari: true, jam_mulai: true, jam_selesai: true,
                    ruangan: { select: { nama_ruangan: true } }
                }
            },
            _count: { select: { anggotaKelas: true } }
        }
    });

    res.status(200).json({ status: "success", data: { periode, kelas } });
});

// mahasiswa cuma boleh simpan jadwal semesternya sekali, lgsg dikunci abis save
kelasRouter.put("/saya", authenticate, requireRole("MAHASISWA"), async (req, res) => {
    const { id_user } = currentUser(req);

    const mhs = await db.mahasiswa.findUnique({ where: { id_user }, select: { sudah_pilih_kelas: true } });
    if (!mhs) { res.status(404).json({ status: "error", message: "data mahasiswa tidak ditemukan" }); return; }
    if (mhs.sudah_pilih_kelas) {
        res.status(409).json({ status: "error", message: "jadwal kuliah sudah disimpan dan dikunci" });
        return;
    }

    const ids = req.body.id_kelas;
    if (!Array.isArray(ids) || !ids.every((x) => Number.isInteger(x) && x > 0)) {
        res.status(400).json({ status: "error", message: "id_kelas harus array berisi id kelas" }); return;
    }
    if (new Set(ids).size !== ids.length) {
        res.status(400).json({ status: "error", message: "id_kelas tidak boleh berisi duplikat" }); return;
    }

    const periode = await db.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } });
    if (!periode) { res.status(409).json({ status: "error", message: "belum ada periode akademik" }); return; }

    try {
        await withTx(async (tx) => {
            const kelasLama = await tx.anggotaKelas.findMany({
                where: { id_mahasiswa: id_user },
                select: { id_kelas: true }
            });
            const setBaru = new Set(ids);
            const dilepas = kelasLama.map((k) => k.id_kelas).filter((id) => !setBaru.has(id));

            if (dilepas.length > 0) {
                const diKelompok = await tx.anggotaKelompok.findFirst({
                    where: { id_mahasiswa: id_user, id_kelas: { in: dilepas } },
                    select: { kelas: { select: { kode_mk: true, nama_kelas: true } }, kelompok: { select: { nama_kelompok: true } } }
                });
                if (diKelompok) {
                    throw Object.assign(
                        new Error(`tidak dapat melepas kelas ${diKelompok.kelas.kode_mk} ${diKelompok.kelas.nama_kelas} karena Anda masih terdaftar di ${diKelompok.kelompok.nama_kelompok}`),
                        { status: 409 }
                    );
                }
            }

            const kelas = await tx.kelas.findMany({
                where: { id_kelas: { in: ids } },
                select: {
                    id_kelas: true, kode_mk: true, id_periode: true, nama_kelas: true, kuota: true,
                    jadwal: { select: { hari: true, jam_mulai: true, jam_selesai: true } },
                    _count: { select: { anggotaKelas: true } }
                }
            });

            if (kelas.length !== ids.length) throw Object.assign(new Error("ada id_kelas yang tidak terdaftar"), { status: 404 });
            if (kelas.some((k) => k.id_periode !== periode.id_periode)) throw Object.assign(new Error("ada kelas di luar periode aktif"), { status: 409 });

            const mk = kelas.map((k) => k.kode_mk);
            if (new Set(mk).size !== mk.length) throw Object.assign(new Error("tidak boleh memilih dua kelas untuk mata kuliah yang sama"), { status: 409 });

            // cek bentrok jam antar kelas yg dipilih
            for (let i = 0; i < kelas.length; i++) {
                for (let j = i + 1; j < kelas.length; j++) {
                    const k1 = kelas[i];
                    const k2 = kelas[j];
                    for (const j1 of k1.jadwal ?? []) {
                        const m1 = bacaMenit(j1.jam_mulai);
                        const s1 = bacaMenit(j1.jam_selesai);
                        for (const j2 of k2.jadwal ?? []) {
                            if (j1.hari !== j2.hari) continue;
                            const m2 = bacaMenit(j2.jam_mulai);
                            const s2 = bacaMenit(j2.jam_selesai);
                            if (waktuBentrok(m1, s1, m2, s2)) {
                                throw Object.assign(
                                    new Error(`jadwal ${k1.kode_mk} ${k1.nama_kelas} bentrok dengan ${k2.kode_mk} ${k2.nama_kelas} (${j1.hari} ${keHHMM(m1)}-${keHHMM(s1)})`),
                                    { status: 409 }
                                );
                            }
                        }
                    }
                }
            }

            const setLama = new Set(kelasLama.map((k) => k.id_kelas));
            const penuh = kelas.find((k) => !setLama.has(k.id_kelas) && k._count.anggotaKelas >= k.kuota);
            if (penuh) throw Object.assign(new Error("kelas " + penuh.nama_kelas + " sudah penuh"), { status: 409 });

            await tx.anggotaKelas.deleteMany({ where: { id_mahasiswa: id_user } });
            if (ids.length > 0) {
                await tx.anggotaKelas.createMany({ data: ids.map((id_kelas) => ({ id_mahasiswa: id_user, id_kelas })) });
            }
            await tx.mahasiswa.update({ where: { id_user }, data: { sudah_pilih_kelas: true } });
        });
    } catch (e: any) {
        if (typeof e?.status === "number") { res.status(e.status).json({ status: "error", message: e.message }); return; }
        throw e;
    }

    res.status(200).json({ status: "success", jumlah: ids.length });
});

// admin tambahin mahasiswa ke kelas secara manual
kelasRouter.post("/:id_kelas/anggota", authenticate, requireRole("ADMIN"), async (req, res) => {
    const id_kelas = Number(req.params.id_kelas);
    if (!Number.isInteger(id_kelas) || id_kelas <= 0) { res.status(400).json({ status: "error", message: "id_kelas harus angka" }); return; }

    const ids = req.body.ids;
    if (!Array.isArray(ids) || ids.length === 0 || !ids.every((x) => Number.isInteger(x) && x > 0)) {
        res.status(400).json({ status: "error", message: "ids harus array berisi id mahasiswa" }); return;
    }

    const kelas = await db.kelas.findUnique({ where: { id_kelas }, select: { kode_mk: true, id_periode: true, kuota: true } });
    if (!kelas) { res.status(404).json({ status: "error", message: "id_kelas tidak terdaftar" }); return; }

    const ditambahkan: number[] = [];
    const gagal: { id_user: number; alasan: string }[] = [];

    for (const id_mhs of [...new Set(ids)]) {
        try {
            await withTx(async (tx) => {
                const mhs = await tx.mahasiswa.findUnique({ where: { id_user: id_mhs }, select: { id_user: true } });
                if (!mhs) throw Object.assign(new Error("mahasiswa tidak terdaftar"), { status: 404 });

                const sudah = await tx.anggotaKelas.findFirst({
                    where: { id_mahasiswa: id_mhs, kelas: { kode_mk: kelas.kode_mk, id_periode: kelas.id_periode } },
                    select: { id_kelas: true }
                });
                if (sudah) {
                    const alasan = sudah.id_kelas === id_kelas ? "sudah terdaftar di kelas ini" : "sudah terdaftar di kelas lain untuk mata kuliah ini";
                    throw Object.assign(new Error(alasan), { status: 409 });
                }

                const terisi = await tx.anggotaKelas.count({ where: { id_kelas } });
                if (terisi >= kelas.kuota) throw Object.assign(new Error("kuota kelas sudah penuh"), { status: 409 });

                await tx.anggotaKelas.create({ data: { id_mahasiswa: id_mhs, id_kelas } });
                await tx.mahasiswa.update({ where: { id_user: id_mhs }, data: { sudah_pilih_kelas: true } });
            });
            ditambahkan.push(id_mhs);
        } catch (e: any) {
            if (typeof e?.status === "number") { gagal.push({ id_user: id_mhs, alasan: e.message }); continue; }
            throw e;
        }
    }

    res.status(200).json({ status: "success", ditambahkan, gagal });
});

// lihat daftar anggota kelas (admin, dosen pengampu, atau mhs anggotanya)
kelasRouter.get("/:id_kelas/anggota", authenticate, requireRole("ADMIN", "DOSEN", "MAHASISWA"), async (req, res) => {
    const { id_user, role } = currentUser(req);
    const id_kelas = Number(req.params.id_kelas);
    if (!Number.isInteger(id_kelas) || id_kelas <= 0) { res.status(400).json({ status: "error", message: "id_kelas harus angka" }); return; }

    const kelas = await db.kelas.findUnique({ where: { id_kelas }, select: { id_dosen: true } });
    if (!kelas) { res.status(404).json({ status: "error", message: "id_kelas tidak terdaftar" }); return; }
    if (role === "DOSEN" && kelas.id_dosen !== id_user) { res.status(403).json({ status: "forbidden", message: "kelas ini bukan milik anda" }); return; }
    if (role === "MAHASISWA") {
        const anggota = await db.anggotaKelas.findUnique({ where: { id_mahasiswa_id_kelas: { id_mahasiswa: id_user, id_kelas } } });
        if (!anggota) { res.status(403).json({ status: "forbidden", message: "anda bukan anggota kelas ini" }); return; }
    }

    const data = await db.anggotaKelas.findMany({
        where: { id_kelas },
        orderBy: { mahasiswa: { NPM: "asc" } },
        select: { id_mahasiswa: true, mahasiswa: { select: { NPM: true, user: { select: { nama: true, email: true } } } } }
    });

    res.status(200).json({ status: "success", data });
});

// admin keluarin mahasiswa dari kelas (ditolak kalau masih gabung kelompok)
kelasRouter.delete("/:id_kelas/anggota", authenticate, requireRole("ADMIN"), async (req, res) => {
    const id_kelas = Number(req.params.id_kelas);
    if (!Number.isInteger(id_kelas) || id_kelas <= 0) { res.status(400).json({ status: "error", message: "id_kelas harus angka" }); return; }

    const ids = req.body.ids;
    if (!Array.isArray(ids) || ids.length === 0 || !ids.every((x) => Number.isInteger(x) && x > 0)) {
        res.status(400).json({ status: "error", message: "ids harus array berisi id mahasiswa" }); return;
    }

    const kelas = await db.kelas.findUnique({ where: { id_kelas }, select: { id_kelas: true } });
    if (!kelas) { res.status(404).json({ status: "error", message: "id_kelas tidak terdaftar" }); return; }

    const dihapus: number[] = [];
    const gagal: { id_user: number; alasan: string }[] = [];

    for (const id_mhs of [...new Set(ids)]) {
        try {
            const diKelompok = await db.anggotaKelompok.findFirst({ where: { id_mahasiswa: id_mhs, id_kelas } });
            if (diKelompok) throw Object.assign(new Error("masih terdaftar di kelompok kelas ini"), { status: 409 });

            await db.anggotaKelas.delete({ where: { id_mahasiswa_id_kelas: { id_mahasiswa: id_mhs, id_kelas } } });
            dihapus.push(id_mhs);
        } catch (e: any) {
            if (typeof e?.status === "number") { gagal.push({ id_user: id_mhs, alasan: e.message }); continue; }
            if (e.code === "P2025") { gagal.push({ id_user: id_mhs, alasan: "bukan anggota kelas ini" }); continue; }
            throw e;
        }
    }

    res.status(200).json({ status: "success", dihapus, gagal });
});