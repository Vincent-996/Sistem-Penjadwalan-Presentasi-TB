import express from "express";
import request from "supertest";
import { describe, it, vi, expect, beforeEach } from "vitest";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import cookieParser from "cookie-parser";
import { notifikasiRouter } from "../../src/modules/notifikasi/notifikasi.js";

const secret = "test-jwt-secret";
function makeToken(payload: Record<string, unknown>) {
    return jwt.sign(payload, secret, { expiresIn: "1h", jwtid: randomUUID() });
}

// mock tabel notifikasi & jadwalPresentasi buat test tanpa DB
const mockDb = vi.hoisted(() => ({
    notifikasi: { findMany: vi.fn(), count: vi.fn(), updateMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    jadwalPresentasi: { findMany: vi.fn(), updateMany: vi.fn() }
}));

vi.mock("../../src/config/db.js", () => ({ db: mockDb }));

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/notifikasi", notifikasiRouter);

describe("notifikasi module", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("mengambil notifikasi mahasiswa urutan terbaru + jumlah unread", async () => {
        const token = makeToken({ id_user: 7, role: "MAHASISWA" });
        mockDb.notifikasi.findMany.mockResolvedValue([
            { id_notifikasi: 2, judul: "Baru", pesan: "Pesan 2", status_dibaca: false },
            { id_notifikasi: 1, judul: "Lama", pesan: "Pesan 1", status_dibaca: true }
        ]);
        mockDb.notifikasi.count.mockResolvedValue(1);

        const res = await request(app)
            .get("/api/notifikasi")
            .set("Cookie", `token=${token}`);

        expect(res.status).toBe(200);
        expect(res.body.data.unreadCount).toBe(1);
        expect(res.body.data.notifications).toHaveLength(2);
    });

    it("menandai semua notifikasi terbaca menghasilkan unreadCount 0", async () => {
        const token = makeToken({ id_user: 7, role: "MAHASISWA" });
        mockDb.notifikasi.updateMany.mockResolvedValue({ count: 1 });
        mockDb.notifikasi.count.mockResolvedValue(0);

        const res = await request(app)
            .patch("/api/notifikasi/baca")
            .set("Cookie", `token=${token}`)
            .send({});

        expect(res.status).toBe(200);
        expect(res.body.data.unreadCount).toBe(0);
    });

    // notif dosen gak disimpan di tabel notifikasi, tp dihitung dari jadwalPresentasi.dibaca_dosen
    it("dosen melihat unreadCount dari dibaca_dosen dan dapat menandai terbaca via PATCH /baca", async () => {
        const token = makeToken({ id_user: 2, role: "DOSEN" });
        const futureDate = new Date("2099-12-20T00:00:00Z");
        mockDb.jadwalPresentasi.findMany.mockResolvedValue([
            {
                id_jadwalP: 5,
                tanggal: futureDate,
                jam_mulai: new Date("1970-01-01T09:00:00Z"),
                jam_selesai: new Date("1970-01-01T10:30:00Z"),
                dibaca_dosen: false,
                ruangan: { nama_ruangan: "R.9121" },
                kelompok: [{ nama_kelompok: "Kelompok 1", kelas: { kode_mk: "AIF233", nama_kelas: "A" } }]
            },
            {
                id_jadwalP: 6,
                tanggal: futureDate,
                jam_mulai: new Date("1970-01-01T11:00:00Z"),
                jam_selesai: new Date("1970-01-01T12:30:00Z"),
                dibaca_dosen: true,
                ruangan: { nama_ruangan: "R.9122" },
                kelompok: [{ nama_kelompok: "Kelompok 2", kelas: { kode_mk: "AIF233", nama_kelas: "A" } }]
            }
        ]);

        const resGet = await request(app)
            .get("/api/notifikasi")
            .set("Cookie", `token=${token}`);
        expect(resGet.status).toBe(200);
        expect(resGet.body.data.unreadCount).toBe(1);
        expect(resGet.body.data.notifications).toHaveLength(2);

        mockDb.jadwalPresentasi.updateMany.mockResolvedValue({ count: 1 });
        const resPatch = await request(app)
            .patch("/api/notifikasi/baca")
            .set("Cookie", `token=${token}`)
            .send({});
        expect(resPatch.status).toBe(200);
        expect(resPatch.body.data.unreadCount).toBe(0);
        expect(mockDb.jadwalPresentasi.updateMany).toHaveBeenCalledTimes(1);
    });
});
