import "dotenv/config";
import { Router } from "express";
import { authenticate, currentUser, requireRole } from "../auth/middleware.js";
import { db } from "../../config/db.js";
import { Slot } from "../../generated/prisma/enums.js";
import { withTx } from "../../config/tx.js";
import { bacaMenit, keHHMM, keTanggalISO } from "../../utils/time.js";

export const kelompokRouter = Router();

// kalau deadline udah lewat, anggep & sync status slot jadi TUTUP
async function getEffectiveSlotStatus(kelas: { id_kelas: number; statusSlotKelompok: Slot; deadlineKelompok: Date | null }): Promise<Slot> {
    if (kelas.statusSlotKelompok === Slot.TUTUP) return Slot.TUTUP;
    if (kelas.deadlineKelompok && kelas.deadlineKelompok.getTime() <= Date.now()) {
        await db.kelas.update({ where: { id_kelas: kelas.id_kelas }, data: { statusSlotKelompok: Slot.TUTUP } });
        return Slot.TUTUP;
    }
    return Slot.BUKA;
}

// ambil daftar kelompok & anggota di satu kelas
kelompokRouter.get("/", authenticate, requireRole("ADMIN", "DOSEN", "MAHASISWA"), async (req, res) => {
    const { id_user, role } = currentUser(req);
    const id_kelas = Number(req.query.id_kelas);
    if (!Number.isInteger(id_kelas) || id_kelas <= 0) {
        res.status(400).json({ status: "error", message: "id_kelas wajib berupa angka bulat" });
        return;
    }

    const kelas = await db.kelas.findUnique({
        where: { id_kelas },
        select: {
            id_kelas: true,
            kode_mk: true,
            nama_kelas: true,
            kuota: true,
            id_dosen: true,
            statusSlotKelompok: true,
            deadlineKelompok: true,
            mataKuliah: { select: { nama_mk: true } },
            dosen: { select: { user: { select: { nama: true } } } },
            _count: { select: { anggotaKelas: true } }
        }
    });

    if (!kelas) { res.status(404).json({ status: "error", message: "kelas tidak ditemukan" }); return; }
    if (role === "DOSEN" && kelas.id_dosen !== id_user) { res.status(403).json({ status: "forbidden", message: "kelas ini bukan milik anda" }); return; }
    if (role === "MAHASISWA") {
        const anggota = await db.anggotaKelas.findUnique({ where: { id_mahasiswa_id_kelas: { id_mahasiswa: id_user, id_kelas } } });
        if (!anggota) { res.status(403).json({ status: "forbidden", message: "anda bukan anggota kelas ini" }); return; }
    }

    const effectiveStatus = await getEffectiveSlotStatus(kelas);

    const [kelompokList, anggotaKelas] = await Promise.all([
        db.kelompok.findMany({
            where: { id_kelas },
            orderBy: { id_kelompok: "asc" },
            include: {
                jadwalP: {
                    include: { ruangan: { select: { nama_ruangan: true } } }
                },
                anggotaKelompok: {
                    orderBy: { mahasiswa: { NPM: "asc" } },
                    include: { mahasiswa: { select: { id_user: true, NPM: true, user: { select: { nama: true, email: true } } } } }
                }
            }
        }),
        db.anggotaKelas.findMany({
            where: { id_kelas },
            orderBy: { mahasiswa: { NPM: "asc" } },
            include: { mahasiswa: { select: { id_user: true, NPM: true, user: { select: { nama: true, email: true } } } } }
        })
    ]);

    res.status(200).json({
        status: "success",
        data: {
            kelas: {
                ...kelas,
                statusSlotKelompok: effectiveStatus,
                deadlineKelompok: kelas.deadlineKelompok ? kelas.deadlineKelompok.toISOString() : null
            },
            kelompok: kelompokList.map((k) => ({
                id_kelompok: k.id_kelompok,
                nama_kelompok: k.nama_kelompok,
                id_kelas: k.id_kelas,
                kuota_kelompok: k.kuota_kelompok,
                id_jadwalP: k.id_jadwalP,
                jadwalP: k.jadwalP ? {
                    id_jadwalP: k.jadwalP.id_jadwalP,
                    tanggal: keTanggalISO(k.jadwalP.tanggal),
                    jam_mulai: keHHMM(bacaMenit(k.jadwalP.jam_mulai)),
                    jam_selesai: keHHMM(bacaMenit(k.jadwalP.jam_selesai)),
                    nama_ruangan: k.jadwalP.ruangan.nama_ruangan,
                    catatan: k.jadwalP.catatan
                } : null,
                anggota: k.anggotaKelompok.map((a) => ({
                    id_mahasiswa: a.id_mahasiswa,
                    NPM: a.mahasiswa.NPM,
                    nama: a.mahasiswa.user.nama,
                    email: a.mahasiswa.user.email
                }))
            })),
            anggotaKelas: anggotaKelas.map((a) => ({
                id_mahasiswa: a.id_mahasiswa,
                NPM: a.mahasiswa.NPM,
                nama: a.mahasiswa.user.nama,
                email: a.mahasiswa.user.email
            }))
        }
    });
});

// generate slot kelompok sekaligus dengan kuota dibagi rata
kelompokRouter.post("/generate", authenticate, requireRole("DOSEN"), async (req, res) => {
    const { id_user } = currentUser(req);
    const id_kelas = Number(req.body.id_kelas);
    const jumlah_kelompok = Number(req.body.jumlah_kelompok);
    const replace = req.body.replace === true;

    if (!Number.isInteger(id_kelas) || id_kelas <= 0) { res.status(400).json({ status: "error", message: "id_kelas tidak valid" }); return; }
    if (!Number.isInteger(jumlah_kelompok) || jumlah_kelompok <= 0 || jumlah_kelompok > 50) {
        res.status(400).json({ status: "error", message: "jumlah_kelompok harus antara 1 sampai 50" });
        return;
    }

    const kelas = await db.kelas.findUnique({
        where: { id_kelas },
        include: { _count: { select: { anggotaKelas: true, kelompok: true } } }
    });
    if (!kelas) { res.status(404).json({ status: "error", message: "kelas tidak ditemukan" }); return; }
    if (kelas.id_dosen !== id_user) { res.status(403).json({ status: "forbidden", message: "kelas ini bukan milik anda" }); return; }

    try {
        const created = await withTx(async (tx) => {
            if (kelas._count.kelompok > 0) {
                if (!replace) {
                    throw Object.assign(new Error("kelas sudah memiliki kelompok; centang opsi buat ulang atau tambah satu per satu"), { status: 409 });
                }
                const terjadwal = await tx.kelompok.count({ where: { id_kelas, id_jadwalP: { not: null } } });
                if (terjadwal > 0) {
                    throw Object.assign(new Error("tidak bisa reset kelompok karena sudah ada jadwal presentasi aktif"), { status: 409 });
                }
                await tx.kelompok.deleteMany({ where: { id_kelas } });
            }

            const totalPopulasi = Math.max(kelas._count.anggotaKelas > 0 ? kelas._count.anggotaKelas : kelas.kuota, jumlah_kelompok);
            const base = Math.floor(totalPopulasi / jumlah_kelompok);
            const sisa = totalPopulasi % jumlah_kelompok;

            const hasil = [];
            for (let i = 0; i < jumlah_kelompok; i++) {
                const kuota_kelompok = base + (i < sisa ? 1 : 0);
                const row = await tx.kelompok.create({
                    data: {
                        id_kelas,
                        nama_kelompok: `Kelompok ${i + 1}`,
                        kuota_kelompok
                    }
                });
                hasil.push(row);
            }
            return hasil;
        });

        res.status(201).json({ status: "success", data: created });
    } catch (e: any) {
        if (typeof e?.status === "number") { res.status(e.status).json({ status: "error", message: e.message }); return; }
        throw e;
    }
});

// tambah 1 kelompok manual
kelompokRouter.post("/", authenticate, requireRole("DOSEN"), async (req, res) => {
    const { id_user } = currentUser(req);
    const id_kelas = Number(req.body.id_kelas);
    const nama_kelompok = typeof req.body.nama_kelompok === "string" ? req.body.nama_kelompok.trim() : "";
    const kuota_kelompok = Number(req.body.kuota_kelompok ?? 5);

    if (!Number.isInteger(id_kelas) || id_kelas <= 0) { res.status(400).json({ status: "error", message: "id_kelas tidak valid" }); return; }
    if (!nama_kelompok || nama_kelompok.length > 50) { res.status(400).json({ status: "error", message: "nama_kelompok wajib diisi (maks 50 karakter)" }); return; }
    if (!Number.isInteger(kuota_kelompok) || kuota_kelompok <= 0) { res.status(400).json({ status: "error", message: "kuota_kelompok harus > 0" }); return; }

    const kelas = await db.kelas.findUnique({ where: { id_kelas }, select: { id_dosen: true } });
    if (!kelas) { res.status(404).json({ status: "error", message: "kelas tidak ditemukan" }); return; }
    if (kelas.id_dosen !== id_user) { res.status(403).json({ status: "forbidden", message: "kelas ini bukan milik anda" }); return; }

    try {
        const created = await db.kelompok.create({ data: { id_kelas, nama_kelompok, kuota_kelompok } });
        res.status(201).json({ status: "success", data: created });
    } catch (e: any) {
        if (e.code === "P2002") { res.status(409).json({ status: "error", message: "nama kelompok sudah ada di kelas ini" }); return; }
        throw e;
    }
});

kelompokRouter.patch("/:id_kelompok", authenticate, requireRole("DOSEN"), async (req, res) => {
    const { id_user } = currentUser(req);
    const id_kelompok = Number(req.params.id_kelompok);
    if (!Number.isInteger(id_kelompok) || id_kelompok <= 0) { res.status(400).json({ status: "error", message: "id_kelompok tidak valid" }); return; }

    const kel = await db.kelompok.findUnique({
        where: { id_kelompok },
        include: { kelas: { select: { id_dosen: true } }, _count: { select: { anggotaKelompok: true } } }
    });
    if (!kel) { res.status(404).json({ status: "error", message: "kelompok tidak ditemukan" }); return; }
    if (kel.kelas.id_dosen !== id_user) { res.status(403).json({ status: "forbidden", message: "kelas ini bukan milik anda" }); return; }

    const data: { nama_kelompok?: string; kuota_kelompok?: number } = {};
    if (req.body.nama_kelompok !== undefined) {
        const nama = String(req.body.nama_kelompok).trim();
        if (!nama || nama.length > 50) { res.status(400).json({ status: "error", message: "nama_kelompok tidak valid" }); return; }
        data.nama_kelompok = nama;
    }
    if (req.body.kuota_kelompok !== undefined) {
        const kuota = Number(req.body.kuota_kelompok);
        if (!Number.isInteger(kuota) || kuota < kel._count.anggotaKelompok || kuota <= 0) {
            res.status(400).json({ status: "error", message: `kuota_kelompok minimal ${Math.max(1, kel._count.anggotaKelompok)}` });
            return;
        }
        data.kuota_kelompok = kuota;
    }
    if (Object.keys(data).length === 0) { res.status(400).json({ status: "error", message: "tidak ada perubahan" }); return; }

    try {
        const updated = await db.kelompok.update({ where: { id_kelompok }, data });
        res.status(200).json({ status: "success", data: updated });
    } catch (e: any) {
        if (e.code === "P2002") { res.status(409).json({ status: "error", message: "nama kelompok sudah dipakai" }); return; }
        throw e;
    }
});

// hapus kelompok (batalin jadwal presentasinya dulu kalau udah ada)
kelompokRouter.delete("/:id_kelompok", authenticate, requireRole("DOSEN"), async (req, res) => {
    const { id_user } = currentUser(req);
    const id_kelompok = Number(req.params.id_kelompok);
    if (!Number.isInteger(id_kelompok) || id_kelompok <= 0) { res.status(400).json({ status: "error", message: "id_kelompok tidak valid" }); return; }

    const kel = await db.kelompok.findUnique({ where: { id_kelompok }, include: { kelas: { select: { id_dosen: true } } } });
    if (!kel) { res.status(404).json({ status: "error", message: "kelompok tidak ditemukan" }); return; }
    if (kel.kelas.id_dosen !== id_user) { res.status(403).json({ status: "forbidden", message: "kelas ini bukan milik anda" }); return; }
    if (kel.id_jadwalP != null) { res.status(409).json({ status: "error", message: "batalkan jadwal presentasi kelompok ini terlebih dahulu" }); return; }

    await db.kelompok.delete({ where: { id_kelompok } });
    res.status(200).json({ status: "success", message: "kelompok dihapus" });
});

// mahasiswa gabung ke kelompok (minta konfirmasi kalau mau pindah dari kelompok lain)
kelompokRouter.post("/:id_kelompok/gabung", authenticate, requireRole("MAHASISWA"), async (req, res) => {
    const { id_user } = currentUser(req);
    const id_kelompok = Number(req.params.id_kelompok);
    const konfirmasi = req.body?.konfirmasi === true;
    if (!Number.isInteger(id_kelompok) || id_kelompok <= 0) { res.status(400).json({ status: "error", message: "id_kelompok tidak valid" }); return; }

    try {
        const result = await withTx(async (tx) => {
            const kel = await tx.kelompok.findUnique({
                where: { id_kelompok },
                include: {
                    kelas: { select: { id_kelas: true, statusSlotKelompok: true, deadlineKelompok: true } },
                    _count: { select: { anggotaKelompok: true } }
                }
            });
            if (!kel) throw Object.assign(new Error("kelompok tidak ditemukan"), { status: 404 });

            const terdaftar = await tx.anggotaKelas.findUnique({
                where: { id_mahasiswa_id_kelas: { id_mahasiswa: id_user, id_kelas: kel.id_kelas } }
            });
            if (!terdaftar) throw Object.assign(new Error("anda tidak terdaftar di kelas ini"), { status: 403 });

            const deadlineLewat = kel.kelas.deadlineKelompok && kel.kelas.deadlineKelompok.getTime() <= Date.now();
            if (kel.kelas.statusSlotKelompok === Slot.TUTUP || deadlineLewat) {
                if (deadlineLewat && kel.kelas.statusSlotKelompok !== Slot.TUTUP) {
                    await tx.kelas.update({ where: { id_kelas: kel.id_kelas }, data: { statusSlotKelompok: Slot.TUTUP } });
                }
                throw Object.assign(new Error("Slot kelompok pada kelas ini sudah dikunci oleh dosen"), { status: 403 });
            }

            const existing = await tx.anggotaKelompok.findUnique({
                where: { id_mahasiswa_id_kelas: { id_mahasiswa: id_user, id_kelas: kel.id_kelas } },
                include: { kelompok: { select: { id_kelompok: true, nama_kelompok: true } } }
            });

            if (existing && existing.id_kelompok === id_kelompok) {
                throw Object.assign(new Error("Anda sudah terdaftar di kelompok ini"), { status: 409 });
            }

            if (kel._count.anggotaKelompok >= kel.kuota_kelompok) {
                throw Object.assign(new Error("Gagal bergabung ke kelompok, slot sudah penuh"), { status: 409 });
            }

            if (existing && !konfirmasi) {
                throw Object.assign(new Error(`Kamu sudah terdaftar di ${existing.kelompok.nama_kelompok}, apakah ingin mengganti kelompok?`), {
                    status: 409,
                    code: "CONFIRM_SWITCH",
                    existingKelompok: existing.kelompok.nama_kelompok
                });
            }

            if (existing) {
                await tx.anggotaKelompok.delete({
                    where: { id_mahasiswa_id_kelompok: { id_mahasiswa: id_user, id_kelompok: existing.id_kelompok } }
                });
            }

            await tx.anggotaKelompok.create({
                data: { id_mahasiswa: id_user, id_kelompok, id_kelas: kel.id_kelas }
            });

            return { switched: Boolean(existing), nama_kelompok: kel.nama_kelompok };
        });

        res.status(200).json({
            status: "success",
            message: result.switched ? "Berhasil mengganti kelompok" : "Berhasil bergabung ke kelompok",
            data: result
        });
    } catch (e: any) {
        if (typeof e?.status === "number") {
            res.status(e.status).json({
                status: e.code === "CONFIRM_SWITCH" ? "confirm_needed" : "error",
                message: e.message,
                existingKelompok: e.existingKelompok
            });
            return;
        }
        throw e;
    }
});

// mahasiswa keluar dari kelompok selama slot masih kebuka
kelompokRouter.delete("/:id_kelompok/keluar", authenticate, requireRole("MAHASISWA"), async (req, res) => {
    const { id_user } = currentUser(req);
    const id_kelompok = Number(req.params.id_kelompok);
    if (!Number.isInteger(id_kelompok) || id_kelompok <= 0) { res.status(400).json({ status: "error", message: "id_kelompok tidak valid" }); return; }

    const kel = await db.kelompok.findUnique({
        where: { id_kelompok },
        include: { kelas: { select: { id_kelas: true, statusSlotKelompok: true, deadlineKelompok: true } } }
    });
    if (!kel) { res.status(404).json({ status: "error", message: "kelompok tidak ditemukan" }); return; }
    const eff = await getEffectiveSlotStatus(kel.kelas);
    if (eff === Slot.TUTUP) { res.status(403).json({ status: "forbidden", message: "slot kelompok sudah dikunci" }); return; }

    try {
        await db.anggotaKelompok.delete({ where: { id_mahasiswa_id_kelompok: { id_mahasiswa: id_user, id_kelompok } } });
        res.status(200).json({ status: "success", message: "berhasil keluar dari kelompok" });
    } catch (e: any) {
        if (e.code === "P2025") { res.status(404).json({ status: "error", message: "anda bukan anggota kelompok ini" }); return; }
        throw e;
    }
});

// dosen masukin atau pindahin mahasiswa ke slot kelompok
kelompokRouter.post("/:id_kelompok/anggota", authenticate, requireRole("DOSEN"), async (req, res) => {
    const { id_user } = currentUser(req);
    const id_kelompok = Number(req.params.id_kelompok);
    const id_mahasiswa = Number(req.body.id_mahasiswa);
    const replace_id_mahasiswa = req.body.replace_id_mahasiswa != null ? Number(req.body.replace_id_mahasiswa) : null;

    if (!Number.isInteger(id_kelompok) || !Number.isInteger(id_mahasiswa)) {
        res.status(400).json({ status: "error", message: "id_kelompok dan id_mahasiswa harus angka bulat" });
        return;
    }

    try {
        await withTx(async (tx) => {
            const kel = await tx.kelompok.findUnique({
                where: { id_kelompok },
                include: {
                    kelas: { select: { id_kelas: true, id_dosen: true } },
                    anggotaKelompok: { select: { id_mahasiswa: true } }
                }
            });
            if (!kel) throw Object.assign(new Error("kelompok tidak ditemukan"), { status: 404 });
            if (kel.kelas.id_dosen !== id_user) throw Object.assign(new Error("kelas ini bukan milik anda"), { status: 403 });

            const terdaftar = await tx.anggotaKelas.findUnique({
                where: { id_mahasiswa_id_kelas: { id_mahasiswa, id_kelas: kel.id_kelas } }
            });
            if (!terdaftar) throw Object.assign(new Error("mahasiswa bukan anggota kelas ini"), { status: 404 });

            if (kel.anggotaKelompok.some((a) => a.id_mahasiswa === id_mahasiswa)) {
                throw Object.assign(new Error("mahasiswa sudah berada di kelompok ini"), { status: 409 });
            }

            // keluarin dr kelompok lain di kelas yg sama kalau ada
            await tx.anggotaKelompok.deleteMany({
                where: { id_mahasiswa, id_kelas: kel.id_kelas }
            });

            // kalau slot udah penuh, gantiin mahasiswa target yg dipilih
            if (kel.anggotaKelompok.length >= kel.kuota_kelompok) {
                const targetReplace = replace_id_mahasiswa ?? (req.body.replace_last ? kel.anggotaKelompok[kel.anggotaKelompok.length - 1]?.id_mahasiswa : null);
                if (!targetReplace) {
                    throw Object.assign(new Error("slot kelompok penuh; pilih anggota yang ingin diganti atau tambah kuota"), { status: 409 });
                }
                await tx.anggotaKelompok.deleteMany({ where: { id_kelompok, id_mahasiswa: targetReplace } });
            }

            await tx.anggotaKelompok.create({ data: { id_mahasiswa, id_kelompok, id_kelas: kel.id_kelas } });
        });

        res.status(200).json({ status: "success", message: "mahasiswa berhasil dimasukkan ke kelompok" });
    } catch (e: any) {
        if (typeof e?.status === "number") { res.status(e.status).json({ status: "error", message: e.message }); return; }
        throw e;
    }
});

// dosen keluarin mahasiswa dari kelompok
kelompokRouter.delete("/:id_kelompok/anggota/:id_mahasiswa", authenticate, requireRole("DOSEN"), async (req, res) => {
    const { id_user } = currentUser(req);
    const id_kelompok = Number(req.params.id_kelompok);
    const id_mahasiswa = Number(req.params.id_mahasiswa);
    if (!Number.isInteger(id_kelompok) || !Number.isInteger(id_mahasiswa)) {
        res.status(400).json({ status: "error", message: "parameter tidak valid" });
        return;
    }

    const kel = await db.kelompok.findUnique({ where: { id_kelompok }, include: { kelas: { select: { id_dosen: true } } } });
    if (!kel) { res.status(404).json({ status: "error", message: "kelompok tidak ditemukan" }); return; }
    if (kel.kelas.id_dosen !== id_user) { res.status(403).json({ status: "forbidden", message: "kelas ini bukan milik anda" }); return; }

    try {
        await db.anggotaKelompok.delete({ where: { id_mahasiswa_id_kelompok: { id_mahasiswa, id_kelompok } } });
        res.status(200).json({ status: "success", message: "mahasiswa dikeluarkan dari kelompok" });
    } catch (e: any) {
        if (e.code === "P2025") { res.status(404).json({ status: "error", message: "mahasiswa bukan anggota kelompok ini" }); return; }
        throw e;
    }
});
