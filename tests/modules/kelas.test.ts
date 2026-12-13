import express from "express";
import request from "supertest";
import { describe, it, vi, expect, beforeEach } from "vitest";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import cookieParser from "cookie-parser";
import { kelasRouter } from "../../src/modules/kelas/kelas.js";

const secret = "test-jwt-secret";
function makeToken(payload: Record<string, unknown>) {
    return jwt.sign(payload, secret, { expiresIn: "1h", jwtid: randomUUID() });
}

// mock DB & transaksi biar test kelas jalan tanpa database
const mockDb = vi.hoisted(() => ({
    matakuliah: { findUnique: vi.fn() },
    dosen: { findUnique: vi.fn() },
    ruangan: { findUnique: vi.fn() },
    periodeAkademik: { findFirst: vi.fn() },
    kelas: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    mahasiswa: { findUnique: vi.fn(), update: vi.fn() },
    anggotaKelas: { findMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), count: vi.fn(), create: vi.fn(), createMany: vi.fn(), deleteMany: vi.fn(), delete: vi.fn() },
    anggotaKelompok: { findFirst: vi.fn() },
    kelompok: { count: vi.fn() }
}));

vi.mock("../../src/config/db.js", () => ({ db: mockDb }));
vi.mock("../../src/config/tx.js", () => ({
    withTx: async (cb: (tx: typeof mockDb) => Promise<unknown>) => cb(mockDb)
}));

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/kelas", kelasRouter);

describe("kelas module", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("admin membuat kelas baru dengan ruangan", async () => {
        const token = makeToken({ id_user: 1, role: "ADMIN" });
        mockDb.matakuliah.findUnique.mockResolvedValue({ kode_mk: "AIF233" });
        mockDb.dosen.findUnique.mockResolvedValue({ id_user: 2 });
        mockDb.ruangan.findUnique.mockResolvedValue({ id_ruangan: 1 });
        mockDb.periodeAkademik.findFirst.mockResolvedValue({ id_periode: 1 });
        mockDb.kelas.create.mockResolvedValue({ id_kelas: 10 });

        const res = await request(app)
            .post("/api/kelas")
            .set("Cookie", `token=${token}`)
            .send({ kode_mk: "AIF233", nama_kelas: "A", id_dosen: 2, id_ruangan: 1, kuota: 40 });
        expect(res.status).toBe(201);
        expect(res.body.data.id_kelas).toBe(10);
    });

    it("dosen tidak boleh mengubah kuota kelas (hanya statusSlotKelompok & deadline)", async () => {
        const token = makeToken({ id_user: 2, role: "DOSEN" });
        mockDb.kelas.findUnique.mockResolvedValue({ id_dosen: 2 });

        const res = await request(app)
            .patch("/api/kelas/10")
            .set("Cookie", `token=${token}`)
            .send({ kuota: 50 });
        expect(res.status).toBe(403);
    });

    it("mahasiswa tidak boleh memilih dua kelas dari mata kuliah yang sama", async () => {
        const token = makeToken({ id_user: 7, role: "MAHASISWA" });
        mockDb.mahasiswa.findUnique.mockResolvedValue({ sudah_pilih_kelas: false });
        mockDb.periodeAkademik.findFirst.mockResolvedValue({ id_periode: 1 });
        mockDb.anggotaKelas.findMany.mockResolvedValue([]);
        mockDb.kelas.findMany.mockResolvedValue([
            { id_kelas: 10, kode_mk: "AIF233", id_periode: 1, nama_kelas: "A", kuota: 40, _count: { anggotaKelas: 0 } },
            { id_kelas: 11, kode_mk: "AIF233", id_periode: 1, nama_kelas: "B", kuota: 40, _count: { anggotaKelas: 0 } }
        ]);

        const res = await request(app)
            .put("/api/kelas/saya")
            .set("Cookie", `token=${token}`)
            .send({ id_kelas: [10, 11] });
        expect(res.status).toBe(409);
    });

    it("mahasiswa yang sudah menyimpan jadwal tidak dapat mengubah via PUT /saya (dikunci)", async () => {
        const token = makeToken({ id_user: 7, role: "MAHASISWA" });
        mockDb.mahasiswa.findUnique.mockResolvedValue({ sudah_pilih_kelas: true });

        const res = await request(app)
            .put("/api/kelas/saya")
            .set("Cookie", `token=${token}`)
            .send({ id_kelas: [10] });
        expect(res.status).toBe(409);
        expect(res.body.message).toContain("dikunci");
    });

    it("mahasiswa tidak boleh memilih dua kelas dengan jadwal jam bertabrakan (misal 08:00-10:00 dan 09:00-11:00)", async () => {
        const token = makeToken({ id_user: 7, role: "MAHASISWA" });
        mockDb.mahasiswa.findUnique.mockResolvedValue({ sudah_pilih_kelas: false });
        mockDb.periodeAkademik.findFirst.mockResolvedValue({ id_periode: 1 });
        mockDb.anggotaKelas.findMany.mockResolvedValue([]);
        mockDb.kelas.findMany.mockResolvedValue([
            {
                id_kelas: 10, kode_mk: "AIF233", id_periode: 1, nama_kelas: "A", kuota: 40,
                jadwal: [{ hari: "SENIN", jam_mulai: new Date("1970-01-01T08:00:00Z"), jam_selesai: new Date("1970-01-01T10:00:00Z") }],
                _count: { anggotaKelas: 0 }
            },
            {
                id_kelas: 20, kode_mk: "AIF244", id_periode: 1, nama_kelas: "A", kuota: 40,
                jadwal: [{ hari: "SENIN", jam_mulai: new Date("1970-01-01T09:00:00Z"), jam_selesai: new Date("1970-01-01T11:00:00Z") }],
                _count: { anggotaKelas: 0 }
            }
        ]);

        const resConflict = await request(app)
            .put("/api/kelas/saya")
            .set("Cookie", `token=${token}`)
            .send({ id_kelas: [10, 20] });
        expect(resConflict.status).toBe(409);
        expect(resConflict.body.message).toContain("bentrok");

        // jam nempel persis di 10:00 boleh dipilih (gak bentrok)
        mockDb.kelas.findMany.mockResolvedValueOnce([
            {
                id_kelas: 10, kode_mk: "AIF233", id_periode: 1, nama_kelas: "A", kuota: 40,
                jadwal: [{ hari: "SENIN", jam_mulai: new Date("1970-01-01T08:00:00Z"), jam_selesai: new Date("1970-01-01T10:00:00Z") }],
                _count: { anggotaKelas: 0 }
            },
            {
                id_kelas: 21, kode_mk: "AIF244", id_periode: 1, nama_kelas: "B", kuota: 40,
                jadwal: [{ hari: "SENIN", jam_mulai: new Date("1970-01-01T10:00:00Z"), jam_selesai: new Date("1970-01-01T12:00:00Z") }],
                _count: { anggotaKelas: 0 }
            }
        ]);
        const resOk = await request(app)
            .put("/api/kelas/saya")
            .set("Cookie", `token=${token}`)
            .send({ id_kelas: [10, 21] });
        expect(resOk.status).toBe(200);
    });

    it("mahasiswa anggota kelas boleh melihat daftar anggota kelasnya", async () => {
        const token = makeToken({ id_user: 7, role: "MAHASISWA" });
        mockDb.kelas.findUnique.mockResolvedValue({ id_dosen: 2 });
        mockDb.anggotaKelas.findUnique.mockResolvedValue({ id_mahasiswa: 7, id_kelas: 10 });
        mockDb.anggotaKelas.findMany.mockResolvedValue([
            { id_mahasiswa: 7, mahasiswa: { NPM: "6182401001", user: { nama: "Ani", email: "ani@student.unpar.ac.id" } } }
        ]);

        const res = await request(app)
            .get("/api/kelas/10/anggota")
            .set("Cookie", `token=${token}`);
        expect(res.status).toBe(200);
        expect(res.body.data).toHaveLength(1);
    });
});
