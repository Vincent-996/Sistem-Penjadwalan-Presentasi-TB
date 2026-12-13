import "dotenv/config";
import { Router } from "express";
import { authenticate, currentUser, requireRole } from "../auth/middleware.js";
import { db } from "../../config/db.js";
import { bacaMenit, keHHMM, keTanggalISO } from "../../utils/time.js";

export const notifikasiRouter = Router();

// ambil daftar notif terbaru & hitung jumlah yg blm dibaca
notifikasiRouter.get("/", authenticate, requireRole("MAHASISWA", "DOSEN"), async (req, res) => {
    const { id_user, role } = currentUser(req);

    // notif mahasiswa diambil dr tabel notifikasi
    if (role === "MAHASISWA") {
        const [items, unreadCount] = await Promise.all([
            db.notifikasi.findMany({
                where: { id_mahasiswa: id_user },
                orderBy: [{ waktu_dibuat: "desc" }, { id_notifikasi: "desc" }]
            }),
            db.notifikasi.count({
                where: { id_mahasiswa: id_user, status_dibaca: false }
            })
        ]);

        res.status(200).json({ status: "success", data: { notifications: items, unreadCount } });
        return;
    }

    // notif dosen diambil dari jadwal presentasi yg blm lewat
    const presentasi = await db.jadwalPresentasi.findMany({
        where: { kelompok: { some: { kelas: { id_dosen: id_user } } } },
        orderBy: [{ tanggal: "asc" }, { jam_mulai: "asc" }],
        include: {
            ruangan: { select: { nama_ruangan: true } },
            kelompok: { include: { kelas: { select: { kode_mk: true, nama_kelas: true } } } }
        }
    });

    const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
    const reminders = presentasi
        .filter((p) => {
            const endMins = bacaMenit(p.jam_selesai);
            const endDt = new Date(Date.UTC(p.tanggal.getUTCFullYear(), p.tanggal.getUTCMonth(), p.tanggal.getUTCDate(), Math.floor(endMins / 60), endMins % 60));
            return endDt.getTime() > nowWib.getTime();
        })
        .map((p) => {
            const kel = p.kelompok[0];
            return {
                id_notifikasi: p.id_jadwalP,
                judul: `Pengingat Presentasi ${kel ? kel.nama_kelompok : ""}`.trim(),
                pesan: `${kel ? `${kel.kelas.kode_mk} ${kel.kelas.nama_kelas} · ` : ""}${keTanggalISO(p.tanggal)} ${keHHMM(bacaMenit(p.jam_mulai))}-${keHHMM(bacaMenit(p.jam_selesai))} di ${p.ruangan.nama_ruangan}`,
                tipe_notifikasi: "REMINDER",
                status_dibaca: p.dibaca_dosen,
                waktu_dibuat: p.tanggal.toISOString()
            };
        });

    const unreadCount = reminders.filter((r) => !r.status_dibaca).length;
    res.status(200).json({ status: "success", data: { notifications: reminders, unreadCount } });
});

// tandai notif yg dipilih (atau semua) sebagai udah dibaca
notifikasiRouter.patch("/baca", authenticate, requireRole("MAHASISWA", "DOSEN"), async (req, res) => {
    const { id_user, role } = currentUser(req);
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((x: unknown) => Number.isInteger(x)) : null;

    if (role === "DOSEN") {
        await db.jadwalPresentasi.updateMany({
            where: {
                dibaca_dosen: false,
                kelompok: { some: { kelas: { id_dosen: id_user } } },
                ...(ids && ids.length > 0 ? { id_jadwalP: { in: ids } } : {})
            },
            data: { dibaca_dosen: true }
        });

        res.status(200).json({ status: "success", data: { unreadCount: 0 } });
        return;
    }

    await db.notifikasi.updateMany({
        where: {
            id_mahasiswa: id_user,
            status_dibaca: false,
            ...(ids && ids.length > 0 ? { id_notifikasi: { in: ids } } : {})
        },
        data: { status_dibaca: true }
    });

    const unreadCount = await db.notifikasi.count({ where: { id_mahasiswa: id_user, status_dibaca: false } });
    res.status(200).json({ status: "success", data: { unreadCount } });
});

// tandai 1 notif mahasiswa sebagai dibaca
notifikasiRouter.patch("/:id_notifikasi/baca", authenticate, requireRole("MAHASISWA"), async (req, res) => {
    const { id_user } = currentUser(req);
    const id_notifikasi = Number(req.params.id_notifikasi);
    if (!Number.isInteger(id_notifikasi) || id_notifikasi <= 0) {
        res.status(400).json({ status: "error", message: "id_notifikasi tidak valid" });
        return;
    }

    const notif = await db.notifikasi.findUnique({ where: { id_notifikasi } });
    if (!notif || notif.id_mahasiswa !== id_user) {
        res.status(404).json({ status: "error", message: "notifikasi tidak ditemukan" });
        return;
    }

    await db.notifikasi.update({ where: { id_notifikasi }, data: { status_dibaca: true } });
    const unreadCount = await db.notifikasi.count({ where: { id_mahasiswa: id_user, status_dibaca: false } });
    res.status(200).json({ status: "success", data: { unreadCount } });
});
