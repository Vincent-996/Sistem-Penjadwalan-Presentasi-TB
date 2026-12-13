import "dotenv/config";
import { Router } from "express";
import { authenticate, currentUser, requireRole } from "../auth/middleware.js";
import { db } from "../../config/db.js";
import { bacaMenit, keHHMM, keTanggalISO } from "../../utils/time.js";

export const dashboardRouter = Router();

// cek apakah jadwal presentasi udah lewat pakai waktu WIB (UTC+7)
function isPastPresentation(tanggal: Date, jamSelesai: Date): boolean {
    const endMins = bacaMenit(jamSelesai);
    const endDt = new Date(Date.UTC(tanggal.getUTCFullYear(), tanggal.getUTCMonth(), tanggal.getUTCDate(), Math.floor(endMins / 60), endMins % 60));
    const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
    return endDt.getTime() <= nowWib.getTime();
}

// ambil statistik count & periode aktif buat dashboard admin
dashboardRouter.get("/admin", authenticate, requireRole("ADMIN"), async (_req, res) => {
    const [dosen, mahasiswa, matakuliah, ruangan, periode] = await Promise.all([
        db.dosen.count(),
        db.mahasiswa.count(),
        db.matakuliah.count(),
        db.ruangan.count(),
        db.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } })
    ]);

    res.status(200).json({ status: "success", data: { dosen, mahasiswa, matakuliah, ruangan, periode } });
});

// ambil kelas, jadwal ngajar, & presentasi buat dashboard dosen
dashboardRouter.get("/dosen", authenticate, requireRole("DOSEN"), async (req, res) => {
    const { id_user } = currentUser(req);
    const [periode, kelas, jadwalMengajar, presentasiRows] = await Promise.all([
        db.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } }),
        db.kelas.findMany({
            where: { id_dosen: id_user },
            orderBy: [{ kode_mk: "asc" }, { nama_kelas: "asc" }],
            select: {
                id_kelas: true, nama_kelas: true, kode_mk: true,
                mataKuliah: { select: { nama_mk: true, sks: true } },
                _count: { select: { anggotaKelas: true } }
            }
        }),
        db.jadwal.findMany({
            where: { kelas: { id_dosen: id_user } },
            orderBy: [{ hari: "asc" }, { jam_mulai: "asc" }],
            select: {
                id_jadwal: true, hari: true, jam_mulai: true, jam_selesai: true,
                kelas: { select: { id_kelas: true, kode_mk: true, nama_kelas: true, mataKuliah: { select: { nama_mk: true } } } },
                ruangan: { select: { nama_ruangan: true } }
            }
        }),
        db.jadwalPresentasi.findMany({
            where: { kelompok: { some: { kelas: { id_dosen: id_user } } } },
            orderBy: [{ tanggal: "asc" }, { jam_mulai: "asc" }],
            include: {
                ruangan: { select: { nama_ruangan: true } },
                kelompok: {
                    include: {
                        kelas: { select: { kode_mk: true, nama_kelas: true, mataKuliah: { select: { nama_mk: true } } } },
                        _count: { select: { anggotaKelompok: true } }
                    }
                }
            }
        })
    ]);

    const mappedPres = presentasiRows.map((p) => {
        const kel = p.kelompok[0];
        return {
            id_jadwalP: p.id_jadwalP,
            tanggal: keTanggalISO(p.tanggal),
            jam_mulai: keHHMM(bacaMenit(p.jam_mulai)),
            jam_selesai: keHHMM(bacaMenit(p.jam_selesai)),
            nama_ruangan: p.ruangan.nama_ruangan,
            kode_mk: kel?.kelas.kode_mk ?? "",
            nama_mk: kel?.kelas.mataKuliah.nama_mk ?? "",
            nama_kelas: kel?.kelas.nama_kelas ?? "",
            nama_kelompok: kel?.nama_kelompok ?? "",
            jumlah_anggota: kel?._count.anggotaKelompok ?? 0,
            selesai: isPastPresentation(p.tanggal, p.jam_selesai)
        };
    });

    res.status(200).json({
        status: "success",
        data: {
            periode,
            kelas,
            jadwalMengajar: jadwalMengajar.map((j) => ({
                id_jadwal: j.id_jadwal,
                hari: j.hari,
                jam_mulai: keHHMM(bacaMenit(j.jam_mulai)),
                jam_selesai: keHHMM(bacaMenit(j.jam_selesai)),
                kode_mk: j.kelas.kode_mk,
                nama_mk: j.kelas.mataKuliah.nama_mk,
                nama_kelas: j.kelas.nama_kelas,
                nama_ruangan: j.ruangan.nama_ruangan
            })),
            presentasiMendatang: mappedPres.filter((p) => !p.selesai),
            riwayatPresentasi: mappedPres.filter((p) => p.selesai).reverse()
        }
    });
});

// ambil kelas, jadwal presentasi, & notif unread buat dashboard mahasiswa
dashboardRouter.get("/mahasiswa", authenticate, requireRole("MAHASISWA"), async (req, res) => {
    const { id_user } = currentUser(req);
    const [periode, kelas, presentasiRows, unreadNotifikasi] = await Promise.all([
        db.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } }),
        db.kelas.findMany({
            where: { anggotaKelas: { some: { id_mahasiswa: id_user } } },
            orderBy: [{ kode_mk: "asc" }, { nama_kelas: "asc" }],
            select: {
                id_kelas: true, nama_kelas: true, kode_mk: true,
                mataKuliah: { select: { nama_mk: true, sks: true } },
                dosen: { select: { user: { select: { nama: true } } } },
                _count: { select: { anggotaKelas: true } }
            }
        }),
        db.jadwalPresentasi.findMany({
            where: { kelompok: { some: { anggotaKelompok: { some: { id_mahasiswa: id_user } } } } },
            orderBy: [{ tanggal: "asc" }, { jam_mulai: "asc" }],
            include: {
                ruangan: { select: { nama_ruangan: true } },
                kelompok: {
                    where: { anggotaKelompok: { some: { id_mahasiswa: id_user } } },
                    include: { kelas: { select: { kode_mk: true, nama_kelas: true, mataKuliah: { select: { nama_mk: true } } } } }
                }
            }
        }),
        db.notifikasi.count({ where: { id_mahasiswa: id_user, status_dibaca: false } })
    ]);

    const mappedPres = presentasiRows.map((p) => {
        const kel = p.kelompok[0];
        return {
            id_jadwalP: p.id_jadwalP,
            tanggal: keTanggalISO(p.tanggal),
            jam_mulai: keHHMM(bacaMenit(p.jam_mulai)),
            jam_selesai: keHHMM(bacaMenit(p.jam_selesai)),
            nama_ruangan: p.ruangan.nama_ruangan,
            kode_mk: kel?.kelas.kode_mk ?? "",
            nama_mk: kel?.kelas.mataKuliah.nama_mk ?? "",
            nama_kelas: kel?.kelas.nama_kelas ?? "",
            nama_kelompok: kel?.nama_kelompok ?? "",
            selesai: isPastPresentation(p.tanggal, p.jam_selesai)
        };
    });

    res.status(200).json({
        status: "success",
        data: {
            periode,
            kelas,
            presentasiMendatang: mappedPres.filter((p) => !p.selesai),
            riwayatPresentasi: mappedPres.filter((p) => p.selesai).reverse(),
            unreadNotifikasi
        }
    });
});
