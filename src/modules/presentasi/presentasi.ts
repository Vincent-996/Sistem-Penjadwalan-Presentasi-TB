import "dotenv/config";
import { Router } from "express";
import { authenticate, currentUser, requireRole } from "../auth/middleware.js";
import { db } from "../../config/db.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { Slot, notifType } from "../../generated/prisma/enums.js";
import { withTx } from "../../config/tx.js";
import {
    JAM_BUKA, JAM_TUTUP, bacaMenit, keHHMM, keMenit,
    keTanggalISO, keWaktu, parseTanggalUTC, tanggalKeHari, waktuBentrok
} from "../../utils/time.js";

export const presentasiRouter = Router();

interface KonflikResult {
    blockReasons: string[];
    jumlahMahasiswaBentrok: number;
    mahasiswaBentrok: { id_user: number; nama: string; NPM: string; alasan: string[] }[];
    dosenKonflik: string[];
}

// cek syarat wajib (hard block) & bentrok dosen/mahasiswa (warning aja)
async function cekKonflikPresentasi(
    client: Prisma.TransactionClient | typeof db,
    params: {
        id_dosen: number;
        id_kelompok: number;
        id_ruangan: number;
        tanggalStr: string;
        jamMulaiStr: string;
        jamSelesaiStr: string;
        ignoreIdJadwalP?: number;
    }
): Promise<KonflikResult> {
    const blockReasons: string[] = [];
    const dosenKonflik: string[] = [];
    const mhsMap = new Map<number, { id_user: number; nama: string; NPM: string; alasan: string[] }>();

    const tanggal = parseTanggalUTC(params.tanggalStr);
    const mulai = keMenit(params.jamMulaiStr);
    const selesai = keMenit(params.jamSelesaiStr);

    if (!tanggal) blockReasons.push("Tanggal tidak valid (gunakan YYYY-MM-DD)");
    if (mulai == null || selesai == null) blockReasons.push("Jam mulai dan selesai harus format HH:MM");
    if (mulai != null && selesai != null) {
        if (mulai >= selesai) blockReasons.push("Jam mulai harus lebih awal dari jam selesai");
        if (mulai < JAM_BUKA || selesai > JAM_TUTUP) blockReasons.push("Jam di luar operasional kampus (07:00 - 20:00)");
    }

    const kelompok = await client.kelompok.findUnique({
        where: { id_kelompok: params.id_kelompok },
        include: {
            kelas: { include: { periodeAkdem: true, mataKuliah: true } },
            anggotaKelompok: {
                include: { mahasiswa: { select: { id_user: true, NPM: true, user: { select: { nama: true } } } } }
            }
        }
    });

    if (!kelompok) {
        blockReasons.push("Kelompok tidak ditemukan");
        return { blockReasons, jumlahMahasiswaBentrok: 0, mahasiswaBentrok: [], dosenKonflik };
    }
    if (kelompok.kelas.id_dosen !== params.id_dosen) {
        blockReasons.push("Anda tidak berhak menjadwalkan kelompok pada kelas ini");
    }
    const slotTerkunci =
        kelompok.kelas.statusSlotKelompok === Slot.TUTUP ||
        (kelompok.kelas.deadlineKelompok != null && kelompok.kelas.deadlineKelompok.getTime() <= Date.now());
    if (!params.ignoreIdJadwalP && !slotTerkunci) {
        blockReasons.push("Slot kelompok pada kelas ini belum dikunci; kunci slot kelompok terlebih dahulu");
    }
    if (!params.ignoreIdJadwalP && kelompok.id_jadwalP != null) {
        blockReasons.push("Kelompok ini sudah memiliki jadwal presentasi aktif");
    }

    if (!tanggal || mulai == null || selesai == null || mulai >= selesai) {
        return { blockReasons, jumlahMahasiswaBentrok: 0, mahasiswaBentrok: [], dosenKonflik };
    }

    const hari = tanggalKeHari(tanggal);
    if (!hari) blockReasons.push("Presentasi tidak dapat dijadwalkan pada hari Sabtu atau Minggu");

    const libur = await client.hariLibur.findUnique({ where: { tanggal } });
    if (libur) blockReasons.push(`Tanggal merah (${libur.keterangan})`);

    const periode = kelompok.kelas.periodeAkdem;
    if (tanggal < periode.tgl_mulai_uts) {
        blockReasons.push(`Tanggal tidak boleh sebelum dimulainya UTS (${keTanggalISO(periode.tgl_mulai_uts)})`);
    }
    if (tanggal > periode.tgl_selesai_uas) {
        blockReasons.push(`Tanggal melewati akhir masa UAS (${keTanggalISO(periode.tgl_selesai_uas)})`);
    }

    const ruang = await client.ruangan.findUnique({ where: { id_ruangan: params.id_ruangan } });
    if (!ruang) {
        blockReasons.push("Ruangan tidak ditemukan");
    } else {
        const [kuliahRuang, ujianRuang, presRuang] = await Promise.all([
            hari ? client.jadwal.findMany({
                where: { id_ruangan: params.id_ruangan, hari },
                include: { kelas: { select: { kode_mk: true, nama_kelas: true } } }
            }) : Promise.resolve([]),
            client.jadwalUjian.findMany({
                where: { id_ruangan: params.id_ruangan, tanggal }
            }),
            client.jadwalPresentasi.findMany({
                where: {
                    id_ruangan: params.id_ruangan,
                    tanggal,
                    ...(params.ignoreIdJadwalP ? { id_jadwalP: { not: params.ignoreIdJadwalP } } : {})
                }
            })
        ]);

        const bk = kuliahRuang.find((j) => waktuBentrok(mulai, selesai, bacaMenit(j.jam_mulai), bacaMenit(j.jam_selesai)));
        if (bk) blockReasons.push(`Ruangan dipakai kuliah ${bk.kelas.kode_mk} ${bk.kelas.nama_kelas} (${keHHMM(bacaMenit(bk.jam_mulai))}-${keHHMM(bacaMenit(bk.jam_selesai))})`);

        const bu = ujianRuang.find((u) => waktuBentrok(mulai, selesai, bacaMenit(u.jam_mulai), bacaMenit(u.jam_selesai)));
        if (bu) blockReasons.push(`Ruangan dipakai ujian ${bu.jenis} ${bu.kode_mk} (${keHHMM(bacaMenit(bu.jam_mulai))}-${keHHMM(bacaMenit(bu.jam_selesai))})`);

        const bp = presRuang.find((p) => waktuBentrok(mulai, selesai, bacaMenit(p.jam_mulai), bacaMenit(p.jam_selesai)));
        if (bp) blockReasons.push(`Ruangan sudah dipakai presentasi lain (${keHHMM(bacaMenit(bp.jam_mulai))}-${keHHMM(bacaMenit(bp.jam_selesai))})`);
    }

    // cek bentrok jadwal dosen
    const [dosenKuliah, dosenKegiatan, dosenPres] = await Promise.all([
        hari ? client.jadwal.findMany({
            where: { hari, kelas: { id_dosen: params.id_dosen, id_periode: periode.id_periode } },
            include: { kelas: { select: { kode_mk: true, nama_kelas: true } } }
        }) : Promise.resolve([]),
        client.kegiatanKhusus.findMany({ where: { id_dosen: params.id_dosen, tanggal } }),
        client.jadwalPresentasi.findMany({
            where: {
                tanggal,
                ...(params.ignoreIdJadwalP ? { id_jadwalP: { not: params.ignoreIdJadwalP } } : {}),
                kelompok: { some: { kelas: { id_dosen: params.id_dosen } } }
            }
        })
    ]);

    for (const j of dosenKuliah) {
        if (waktuBentrok(mulai, selesai, bacaMenit(j.jam_mulai), bacaMenit(j.jam_selesai))) {
            dosenKonflik.push(`Dosen mengajar ${j.kelas.kode_mk} ${j.kelas.nama_kelas}`);
        }
    }
    for (const k of dosenKegiatan) {
        if (waktuBentrok(mulai, selesai, bacaMenit(k.jam_mulai), bacaMenit(k.jam_selesai))) {
            dosenKonflik.push(`Dosen ada kegiatan khusus (${k.jenis})`);
        }
    }
    for (const p of dosenPres) {
        if (waktuBentrok(mulai, selesai, bacaMenit(p.jam_mulai), bacaMenit(p.jam_selesai))) {
            dosenKonflik.push("Dosen memiliki jadwal presentasi lain pada waktu tersebut");
        }
    }

    // cek bentrok anggota kelompok (kuliah, ujian, & presentasi lain)
    const memberIds = kelompok.anggotaKelompok.map((a) => a.id_mahasiswa);
    if (memberIds.length > 0) {
        const [mhsKelas, mhsPresLain] = await Promise.all([
            client.anggotaKelas.findMany({
                where: { id_mahasiswa: { in: memberIds }, kelas: { id_periode: periode.id_periode } },
                include: {
                    kelas: {
                        select: {
                            kode_mk: true, nama_kelas: true,
                            jadwal: hari ? { where: { hari } } : false
                        }
                    }
                }
            }),
            client.kelompok.findMany({
                where: {
                    id_kelompok: { not: params.id_kelompok },
                    id_jadwalP: { not: null },
                    anggotaKelompok: { some: { id_mahasiswa: { in: memberIds } } },
                    jadwalP: {
                        tanggal,
                        ...(params.ignoreIdJadwalP ? { id_jadwalP: { not: params.ignoreIdJadwalP } } : {})
                    }
                },
                include: {
                    jadwalP: true,
                    kelas: { select: { kode_mk: true } },
                    anggotaKelompok: { where: { id_mahasiswa: { in: memberIds } }, select: { id_mahasiswa: true } }
                }
            })
        ]);

        const mkCodes = [...new Set(mhsKelas.map((ak) => ak.kelas.kode_mk))];
        const mhsUjian = mkCodes.length > 0
            ? await client.jadwalUjian.findMany({ where: { kode_mk: { in: mkCodes }, tanggal } })
            : [];

        const ensureMhs = (id_mhs: number) => {
            if (!mhsMap.has(id_mhs)) {
                const found = kelompok.anggotaKelompok.find((a) => a.id_mahasiswa === id_mhs);
                if (found) {
                    mhsMap.set(id_mhs, { id_user: id_mhs, nama: found.mahasiswa.user.nama, NPM: found.mahasiswa.NPM, alasan: [] });
                }
            }
            return mhsMap.get(id_mhs);
        };

        for (const ak of mhsKelas) {
            const jadwals = Array.isArray(ak.kelas.jadwal) ? ak.kelas.jadwal : [];
            for (const j of jadwals) {
                if (waktuBentrok(mulai, selesai, bacaMenit(j.jam_mulai), bacaMenit(j.jam_selesai))) {
                    ensureMhs(ak.id_mahasiswa)?.alasan.push(`Kuliah ${ak.kelas.kode_mk} ${ak.kelas.nama_kelas}`);
                }
            }
            for (const u of mhsUjian) {
                if (u.kode_mk === ak.kelas.kode_mk && waktuBentrok(mulai, selesai, bacaMenit(u.jam_mulai), bacaMenit(u.jam_selesai))) {
                    ensureMhs(ak.id_mahasiswa)?.alasan.push(`${u.jenis} ${u.kode_mk}`);
                }
            }
        }

        for (const mp of mhsPresLain) {
            if (mp.jadwalP && waktuBentrok(mulai, selesai, bacaMenit(mp.jadwalP.jam_mulai), bacaMenit(mp.jadwalP.jam_selesai))) {
                for (const a of mp.anggotaKelompok) {
                    ensureMhs(a.id_mahasiswa)?.alasan.push(`Presentasi ${mp.kelas.kode_mk} (${mp.nama_kelompok})`);
                }
            }
        }
    }

    const mahasiswaBentrok = [...mhsMap.values()];
    return {
        blockReasons,
        jumlahMahasiswaBentrok: mahasiswaBentrok.length,
        mahasiswaBentrok,
        dosenKonflik
    };
}

// cek presentasi udah lewat pakai waktu WIB (UTC+7)
function isPastPresentation(tanggal: Date, jamSelesai: Date): boolean {
    const endMins = bacaMenit(jamSelesai);
    const endDt = new Date(Date.UTC(tanggal.getUTCFullYear(), tanggal.getUTCMonth(), tanggal.getUTCDate(), Math.floor(endMins / 60), endMins % 60));
    const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
    return endDt.getTime() <= nowWib.getTime();
}

// endpoint preview cek konflik sebelum dosen submit jadwal
presentasiRouter.get("/cek-konflik", authenticate, requireRole("DOSEN"), async (req, res) => {
    const { id_user } = currentUser(req);
    const id_kelompok = Number(req.query.id_kelompok);
    const id_ruangan = Number(req.query.id_ruangan);
    const tanggal = String(req.query.tanggal ?? "");
    const jam_mulai = String(req.query.jam_mulai ?? "");
    const jam_selesai = String(req.query.jam_selesai ?? "");
    const ignoreId = req.query.ignoreIdJadwalP ? Number(req.query.ignoreIdJadwalP) : undefined;

    if (!Number.isInteger(id_kelompok) || !Number.isInteger(id_ruangan)) {
        res.status(400).json({ status: "error", message: "id_kelompok dan id_ruangan harus angka" });
        return;
    }

    const result = await cekKonflikPresentasi(db, {
        id_dosen: id_user,
        id_kelompok,
        id_ruangan,
        tanggalStr: tanggal,
        jamMulaiStr: jam_mulai,
        jamSelesaiStr: jam_selesai,
        ignoreIdJadwalP: ignoreId
    });

    res.status(200).json({
        status: "success",
        data: {
            valid: result.blockReasons.length === 0,
            ...result
        }
    });
});

// ambil daftar presentasi (dosen = kelas diajar, mhs = kelompok diikuti, admin = semua)
presentasiRouter.get("/", authenticate, requireRole("ADMIN", "DOSEN", "MAHASISWA"), async (req, res) => {
    const { id_user, role } = currentUser(req);

    const where: Prisma.JadwalPresentasiWhereInput =
        role === "DOSEN" ? { kelompok: { some: { kelas: { id_dosen: id_user } } } }
            : role === "MAHASISWA" ? { kelompok: { some: { anggotaKelompok: { some: { id_mahasiswa: id_user } } } } }
                : {};

    const rows = await db.jadwalPresentasi.findMany({
        where,
        orderBy: [{ tanggal: "asc" }, { jam_mulai: "asc" }],
        include: {
            ruangan: { select: { id_ruangan: true, nama_ruangan: true } },
            kelompok: {
                include: {
                    kelas: {
                        select: {
                            id_kelas: true, kode_mk: true, nama_kelas: true,
                            mataKuliah: { select: { nama_mk: true } },
                            dosen: { select: { user: { select: { nama: true } } } }
                        }
                    },
                    anggotaKelompok: {
                        include: { mahasiswa: { select: { NPM: true, user: { select: { nama: true } } } } }
                    }
                }
            }
        }
    });

    const data = rows.map((p) => {
        const kel = p.kelompok[0];
        const selesai = isPastPresentation(p.tanggal, p.jam_selesai);
        return {
            id_jadwalP: p.id_jadwalP,
            tanggal: keTanggalISO(p.tanggal),
            jam_mulai: keHHMM(bacaMenit(p.jam_mulai)),
            jam_selesai: keHHMM(bacaMenit(p.jam_selesai)),
            id_ruangan: p.id_ruangan,
            nama_ruangan: p.ruangan.nama_ruangan,
            catatan: p.catatan,
            status: selesai ? "SELESAI" : "MENDATANG",
            kelompok: kel ? {
                id_kelompok: kel.id_kelompok,
                nama_kelompok: kel.nama_kelompok,
                id_kelas: kel.kelas.id_kelas,
                kode_mk: kel.kelas.kode_mk,
                nama_mk: kel.kelas.mataKuliah.nama_mk,
                nama_kelas: kel.kelas.nama_kelas,
                nama_dosen: kel.kelas.dosen.user.nama,
                anggota: kel.anggotaKelompok.map((a) => ({ id_mahasiswa: a.id_mahasiswa, NPM: a.mahasiswa.NPM, nama: a.mahasiswa.user.nama }))
            } : null
        };
    });

    res.status(200).json({ status: "success", data });
});

// jadwalkan presentasi baru & kirim notif ke semua anggota kelompok
presentasiRouter.post("/", authenticate, requireRole("DOSEN"), async (req, res) => {
    const { id_user } = currentUser(req);
    const id_kelompok = Number(req.body.id_kelompok);
    const id_ruangan = Number(req.body.id_ruangan);
    const tanggalStr = String(req.body.tanggal ?? "").trim();
    const jamMulaiStr = String(req.body.jam_mulai ?? "").trim();
    const jamSelesaiStr = String(req.body.jam_selesai ?? "").trim();
    const catatan = typeof req.body.catatan === "string" ? req.body.catatan.trim().slice(0, 255) : null;

    if (!Number.isInteger(id_kelompok) || !Number.isInteger(id_ruangan)) {
        res.status(400).json({ status: "error", message: "id_kelompok dan id_ruangan harus angka bulat" });
        return;
    }

    try {
        const created = await withTx(async (tx) => {
            const cek = await cekKonflikPresentasi(tx, {
                id_dosen: id_user,
                id_kelompok,
                id_ruangan,
                tanggalStr,
                jamMulaiStr,
                jamSelesaiStr
            });

            if (cek.blockReasons.length > 0) {
                throw Object.assign(new Error(cek.blockReasons[0]), { status: 409, blockReasons: cek.blockReasons });
            }

            const tanggal = parseTanggalUTC(tanggalStr)!;
            const mulai = keMenit(jamMulaiStr)!;
            const selesai = keMenit(jamSelesaiStr)!;

            const jadwalP = await tx.jadwalPresentasi.create({
                data: { tanggal, jam_mulai: keWaktu(mulai), jam_selesai: keWaktu(selesai), id_ruangan, catatan }
            });

            const kel = await tx.kelompok.update({
                where: { id_kelompok },
                data: { id_jadwalP: jadwalP.id_jadwalP },
                include: {
                    kelas: { select: { kode_mk: true, nama_kelas: true, mataKuliah: { select: { nama_mk: true } } } },
                    anggotaKelompok: { select: { id_mahasiswa: true } }
                }
            });

            const ruang = await tx.ruangan.findUnique({ where: { id_ruangan }, select: { nama_ruangan: true } });
            const catatanSuffix = catatan ? ` Catatan: ${catatan}` : "";
            const pesan = `Presentasi ${kel.kelas.kode_mk} (${kel.kelas.nama_kelas}) ${kel.nama_kelompok} pada ${tanggalStr} pukul ${jamMulaiStr}-${jamSelesaiStr} di ${ruang?.nama_ruangan ?? "Ruangan"}.${catatanSuffix}`.slice(0, 255);

            if (kel.anggotaKelompok.length > 0) {
                await tx.notifikasi.createMany({
                    data: kel.anggotaKelompok.map((a) => ({
                        id_mahasiswa: a.id_mahasiswa,
                        judul: "Jadwal Presentasi Baru",
                        pesan,
                        tipe_notifikasi: notifType.IMPORTANT,
                        status_dibaca: false
                    }))
                });
            }

            return { id_jadwalP: jadwalP.id_jadwalP, jumlahMahasiswaBentrok: cek.jumlahMahasiswaBentrok, mahasiswaBentrok: cek.mahasiswaBentrok };
        });

        res.status(201).json({ status: "success", data: created });
    } catch (e: any) {
        if (typeof e?.status === "number") {
            res.status(e.status).json({ status: "error", message: e.message, blockReasons: e.blockReasons });
            return;
        }
        throw e;
    }
});

// ubah jadwal presentasi & kirim notif perubahan
presentasiRouter.patch("/:id_jadwalP", authenticate, requireRole("DOSEN"), async (req, res) => {
    const { id_user } = currentUser(req);
    const id_jadwalP = Number(req.params.id_jadwalP);
    if (!Number.isInteger(id_jadwalP) || id_jadwalP <= 0) {
        res.status(400).json({ status: "error", message: "id_jadwalP tidak valid" });
        return;
    }

    const existing = await db.jadwalPresentasi.findUnique({
        where: { id_jadwalP },
        include: {
            kelompok: {
                include: {
                    kelas: { select: { id_dosen: true, kode_mk: true, nama_kelas: true } },
                    anggotaKelompok: { select: { id_mahasiswa: true } }
                }
            }
        }
    });
    if (!existing || existing.kelompok.length === 0) {
        res.status(404).json({ status: "error", message: "jadwal presentasi tidak ditemukan" });
        return;
    }
    const kel = existing.kelompok[0];
    if (kel.kelas.id_dosen !== id_user) {
        res.status(403).json({ status: "forbidden", message: "presentasi ini bukan milik anda" });
        return;
    }

    const tanggalStr = req.body.tanggal !== undefined ? String(req.body.tanggal).trim() : keTanggalISO(existing.tanggal);
    const jamMulaiStr = req.body.jam_mulai !== undefined ? String(req.body.jam_mulai).trim() : keHHMM(bacaMenit(existing.jam_mulai));
    const jamSelesaiStr = req.body.jam_selesai !== undefined ? String(req.body.jam_selesai).trim() : keHHMM(bacaMenit(existing.jam_selesai));
    const id_ruangan = req.body.id_ruangan !== undefined ? Number(req.body.id_ruangan) : existing.id_ruangan;
    const catatan = req.body.catatan !== undefined ? (req.body.catatan ? String(req.body.catatan).trim().slice(0, 255) : null) : existing.catatan;

    try {
        const result = await withTx(async (tx) => {
            const cek = await cekKonflikPresentasi(tx, {
                id_dosen: id_user,
                id_kelompok: kel.id_kelompok,
                id_ruangan,
                tanggalStr,
                jamMulaiStr,
                jamSelesaiStr,
                ignoreIdJadwalP: id_jadwalP
            });
            if (cek.blockReasons.length > 0) {
                throw Object.assign(new Error(cek.blockReasons[0]), { status: 409, blockReasons: cek.blockReasons });
            }

            await tx.jadwalPresentasi.update({
                where: { id_jadwalP },
                data: {
                    tanggal: parseTanggalUTC(tanggalStr)!,
                    jam_mulai: keWaktu(keMenit(jamMulaiStr)!),
                    jam_selesai: keWaktu(keMenit(jamSelesaiStr)!),
                    id_ruangan,
                    catatan
                }
            });

            const ruang = await tx.ruangan.findUnique({ where: { id_ruangan }, select: { nama_ruangan: true } });
            const catatanSuffix = catatan ? ` Catatan: ${catatan}` : "";
            const pesan = `Perubahan presentasi ${kel.kelas.kode_mk} (${kel.kelas.nama_kelas}) ${kel.nama_kelompok}: ${tanggalStr} ${jamMulaiStr}-${jamSelesaiStr} di ${ruang?.nama_ruangan ?? "Ruangan"}.${catatanSuffix}`.slice(0, 255);
            if (kel.anggotaKelompok.length > 0) {
                await tx.notifikasi.createMany({
                    data: kel.anggotaKelompok.map((a) => ({
                        id_mahasiswa: a.id_mahasiswa,
                        judul: "Perubahan Jadwal Presentasi",
                        pesan,
                        tipe_notifikasi: notifType.WARNING,
                        status_dibaca: false
                    }))
                });
            }

            return { id_jadwalP, jumlahMahasiswaBentrok: cek.jumlahMahasiswaBentrok };
        });

        res.status(200).json({ status: "success", data: result });
    } catch (e: any) {
        if (typeof e?.status === "number") { res.status(e.status).json({ status: "error", message: e.message, blockReasons: e.blockReasons }); return; }
        throw e;
    }
});

// batalin jadwal presentasi, lepas link di kelompok, & kirim notif pembatalan
presentasiRouter.delete("/:id_jadwalP", authenticate, requireRole("DOSEN"), async (req, res) => {
    const { id_user } = currentUser(req);
    const id_jadwalP = Number(req.params.id_jadwalP);
    if (!Number.isInteger(id_jadwalP) || id_jadwalP <= 0) {
        res.status(400).json({ status: "error", message: "id_jadwalP tidak valid" });
        return;
    }

    const existing = await db.jadwalPresentasi.findUnique({
        where: { id_jadwalP },
        include: {
            kelompok: {
                include: {
                    kelas: { select: { id_dosen: true, kode_mk: true, nama_kelas: true } },
                    anggotaKelompok: { select: { id_mahasiswa: true } }
                }
            }
        }
    });
    if (!existing) { res.status(404).json({ status: "error", message: "jadwal presentasi tidak ditemukan" }); return; }
    const kel = existing.kelompok[0];
    if (kel && kel.kelas.id_dosen !== id_user) {
        res.status(403).json({ status: "forbidden", message: "presentasi ini bukan milik anda" });
        return;
    }

    await withTx(async (tx) => {
        if (kel) {
            await tx.kelompok.updateMany({ where: { id_jadwalP }, data: { id_jadwalP: null } });
            if (kel.anggotaKelompok.length > 0) {
                const pesan = `Jadwal presentasi ${kel.kelas.kode_mk} (${kel.kelas.nama_kelas}) ${kel.nama_kelompok} pada ${keTanggalISO(existing.tanggal)} dibatalkan.`.slice(0, 255);
                await tx.notifikasi.createMany({
                    data: kel.anggotaKelompok.map((a) => ({
                        id_mahasiswa: a.id_mahasiswa,
                        judul: "Pembatalan Presentasi",
                        pesan,
                        tipe_notifikasi: notifType.WARNING,
                        status_dibaca: false
                    }))
                });
            }
        }
        await tx.jadwalPresentasi.delete({ where: { id_jadwalP } });
    });

    res.status(200).json({ status: "success", message: "jadwal presentasi dibatalkan" });
});
