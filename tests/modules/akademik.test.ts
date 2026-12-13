import express from "express";
import request from "supertest";
import { describe, it, vi, expect, beforeEach } from "vitest";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import cookieParser from "cookie-parser";
import { akademikRouter } from "../../src/modules/akademik/akademik.js";

const secret = "test-jwt-secret";
function makeToken(payload: Record<string, unknown>) {
    return jwt.sign(payload, secret, { expiresIn: "1h", jwtid: randomUUID() });
}

// mock DB & transaksi biar test akademik jalan tanpa database
const mockDb = vi.hoisted(() => ({
    periodeAkademik: { findMany: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    jadwalUjian: { findMany: vi.fn(), create: vi.fn(), delete: vi.fn() },
    jadwalPresentasi: { findMany: vi.fn() },
    matakuliah: { findUnique: vi.fn() },
    ruangan: { findUnique: vi.fn() },
    hariLibur: { findMany: vi.fn(), create: vi.fn(), delete: vi.fn() },
    tugasBesar: { findMany: vi.fn(), upsert: vi.fn() }
}));

vi.mock("../../src/config/db.js", () => ({ db: mockDb }));
vi.mock("../../src/config/tx.js", () => ({
    withTx: async (cb: (tx: typeof mockDb) => Promise<unknown>) => cb(mockDb)
}));

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/akademik", akademikRouter);

describe("akademik module", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("admin membuat periode akademik valid", async () => {
        const token = makeToken({ id_user: 1, role: "ADMIN" });
        mockDb.periodeAkademik.create.mockResolvedValue({
            id_periode: 1, tahun_ajaran: "2026/2027", semester: "GANJIL",
            tgl_mulai_uts: new Date("2026-10-19T00:00:00.000Z"),
            tgl_selesai_uas: new Date("2027-01-15T00:00:00.000Z")
        });
        const res = await request(app)
            .post("/api/akademik/periode")
            .set("Cookie", `token=${token}`)
            .send({ tahun_ajaran: "2026/2027", semester: "GANJIL", tgl_mulai_uts: "2026-10-19", tgl_selesai_uas: "2027-01-15" });
        expect(res.status).toBe(201);
        expect(res.body.data.tgl_mulai_uts).toBe("2026-10-19"); // date DB harus diformat balik ke YYYY-MM-DD
    });

    it("menolak jadwal ujian di luar 07:00-20:00", async () => {
        const token = makeToken({ id_user: 1, role: "ADMIN" });
        const res = await request(app)
            .post("/api/akademik/ujian")
            .set("Cookie", `token=${token}`)
            .send({ kode_mk: "AIF101", jenis: "UTS", tanggal: "2026-10-20", jam_mulai: "06:30", jam_selesai: "08:30", id_ruangan: 1 });
        expect(res.status).toBe(400);
    });

    it("menolak jadwal ujian jika ruangan bentrok", async () => {
        const token = makeToken({ id_user: 1, role: "ADMIN" });
        mockDb.matakuliah.findUnique.mockResolvedValue({ kode_mk: "AIF101" });
        mockDb.ruangan.findUnique.mockResolvedValue({ id_ruangan: 1 });
        mockDb.jadwalUjian.findMany.mockResolvedValue([
            { id_jadwal_ujian: 9, jam_mulai: new Date("1970-01-01T08:00:00Z"), jam_selesai: new Date("1970-01-01T10:00:00Z") }
        ]);
        mockDb.jadwalPresentasi.findMany.mockResolvedValue([]);

        const res = await request(app)
            .post("/api/akademik/ujian")
            .set("Cookie", `token=${token}`)
            .send({ kode_mk: "AIF101", jenis: "UTS", tanggal: "2026-10-20", jam_mulai: "09:00", jam_selesai: "11:00", id_ruangan: 1 });
        expect(res.status).toBe(409);
    });

    // tes tambah sekaligus hapus hari libur dalam satu alur
    it("admin menambah dan menghapus hari libur nasional", async () => {
        const token = makeToken({ id_user: 1, role: "ADMIN" });
        mockDb.hariLibur.create.mockResolvedValue({ tanggal: new Date("2026-12-25T00:00:00Z"), keterangan: "Natal" });
        const resAdd = await request(app)
            .post("/api/akademik/libur")
            .set("Cookie", `token=${token}`)
            .send({ tanggal: "2026-12-25", keterangan: "Natal" });
        expect(resAdd.status).toBe(201);

        mockDb.hariLibur.delete.mockResolvedValue({});
        const resDel = await request(app)
            .delete("/api/akademik/libur/2026-12-25")
            .set("Cookie", `token=${token}`);
        expect(resDel.status).toBe(200);
    });
});
