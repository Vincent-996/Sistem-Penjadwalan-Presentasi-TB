import express from "express";
import request from "supertest";
import { describe, it, vi, expect, beforeEach } from "vitest";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import cookieParser from "cookie-parser";
import { kelompokRouter } from "../../src/modules/kelompok/kelompok.js";

const secret = "test-jwt-secret";
function makeToken(payload: Record<string, unknown>) {
    return jwt.sign(payload, secret, { expiresIn: "1h", jwtid: randomUUID() });
}

// mock DB & transaksi buat testing alokasi & aturan slot kelompok
const mockDb = vi.hoisted(() => ({
    kelas: { findUnique: vi.fn(), update: vi.fn() },
    kelompok: { findUnique: vi.fn(), findMany: vi.fn(), count: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(), deleteMany: vi.fn() },
    anggotaKelas: { findUnique: vi.fn(), findMany: vi.fn() },
    anggotaKelompok: { findUnique: vi.fn(), create: vi.fn(), delete: vi.fn(), deleteMany: vi.fn() }
}));

vi.mock("../../src/config/db.js", () => ({ db: mockDb }));
vi.mock("../../src/config/tx.js", () => ({
    withTx: async (cb: (tx: typeof mockDb) => Promise<unknown>) => cb(mockDb)
}));

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/kelompok", kelompokRouter);

describe("kelompok module", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("dosen generate slot kelompok serata mungkin", async () => {
        const token = makeToken({ id_user: 2, role: "DOSEN" });
        mockDb.kelas.findUnique.mockResolvedValue({
            id_kelas: 10, id_dosen: 2, kuota: 40,
            _count: { anggotaKelas: 14, kelompok: 0 }
        });
        const createdQuotas: number[] = [];
        mockDb.kelompok.create.mockImplementation(async ({ data }: any) => {
            createdQuotas.push(data.kuota_kelompok);
            return { id_kelompok: createdQuotas.length, ...data };
        });

        const res = await request(app)
            .post("/api/kelompok/generate")
            .set("Cookie", `token=${token}`)
            .send({ id_kelas: 10, jumlah_kelompok: 4 });

        expect(res.status).toBe(201);
        expect(createdQuotas).toEqual([4, 4, 3, 3]); // 14 mhs dibagi 4 kelompok -> kuota dibagi rata selisih maks 1
    });

    it("mahasiswa ditolak bergabung jika slot kelompok dikunci", async () => {
        const token = makeToken({ id_user: 5, role: "MAHASISWA" });
        mockDb.kelompok.findUnique.mockResolvedValue({
            id_kelompok: 1, id_kelas: 10, kuota_kelompok: 4,
            kelas: { id_kelas: 10, statusSlotKelompok: "TUTUP", deadlineKelompok: null },
            _count: { anggotaKelompok: 1 }
        });
        mockDb.anggotaKelas.findUnique.mockResolvedValue({ id_mahasiswa: 5, id_kelas: 10 });

        const res = await request(app)
            .post("/api/kelompok/1/gabung")
            .set("Cookie", `token=${token}`)
            .send({});
        expect(res.status).toBe(403);
    });

    it("mahasiswa ditolak jika slot penuh", async () => {
        const token = makeToken({ id_user: 5, role: "MAHASISWA" });
        mockDb.kelompok.findUnique.mockResolvedValue({
            id_kelompok: 1, id_kelas: 10, kuota_kelompok: 2,
            kelas: { id_kelas: 10, statusSlotKelompok: "BUKA", deadlineKelompok: null },
            _count: { anggotaKelompok: 2 }
        });
        mockDb.anggotaKelas.findUnique.mockResolvedValue({ id_mahasiswa: 5, id_kelas: 10 });
        mockDb.anggotaKelompok.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .post("/api/kelompok/1/gabung")
            .set("Cookie", `token=${token}`)
            .send({});
        expect(res.status).toBe(409);
        expect(res.body.message).toContain("penuh");
    });

    it("mahasiswa minta konfirmasi sebelum pindah kelompok dan berhasil jika konfirmasi=true", async () => {
        const token = makeToken({ id_user: 5, role: "MAHASISWA" });
        mockDb.kelompok.findUnique.mockResolvedValue({
            id_kelompok: 2, id_kelas: 10, kuota_kelompok: 4, nama_kelompok: "Kelompok 2",
            kelas: { id_kelas: 10, statusSlotKelompok: "BUKA", deadlineKelompok: null },
            _count: { anggotaKelompok: 1 }
        });
        mockDb.anggotaKelas.findUnique.mockResolvedValue({ id_mahasiswa: 5, id_kelas: 10 });
        mockDb.anggotaKelompok.findUnique.mockResolvedValue({
            id_mahasiswa: 5, id_kelompok: 1,
            kelompok: { id_kelompok: 1, nama_kelompok: "Kelompok 1" }
        });

        const resAsk = await request(app)
            .post("/api/kelompok/2/gabung")
            .set("Cookie", `token=${token}`)
            .send({ konfirmasi: false });
        expect(resAsk.status).toBe(409);
        expect(resAsk.body.status).toBe("confirm_needed");

        // kirim ulang pakai konfirmasi=true -> hapus dr kelompok lama lalu masuk ke yg baru
        const resSwitch = await request(app)
            .post("/api/kelompok/2/gabung")
            .set("Cookie", `token=${token}`)
            .send({ konfirmasi: true });
        expect(resSwitch.status).toBe(200);
        expect(mockDb.anggotaKelompok.delete).toHaveBeenCalledTimes(1);
        expect(mockDb.anggotaKelompok.create).toHaveBeenCalledTimes(1);
    });
});
