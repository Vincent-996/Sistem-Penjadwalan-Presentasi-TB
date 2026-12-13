import express from "express";
import request from "supertest";
import { describe, it, vi, expect, beforeEach } from "vitest";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import cookieParser from "cookie-parser";
import * as XLSX from "xlsx";
import { importRouter } from "../../src/modules/import/import.js";

const secret = "test-jwt-secret";
function makeToken(payload: Record<string, unknown>) {
    return jwt.sign(payload, secret, { expiresIn: "1h", jwtid: randomUUID() });
}

// mock DB & transaksi biar import test gak nyentuh database asli
const mockDb = vi.hoisted(() => ({
    user: { findMany: vi.fn(), create: vi.fn() },
    dosen: { findMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn() },
    mahasiswa: { findMany: vi.fn() },
    ruangan: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn() },
    matakuliah: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn() },
    periodeAkademik: { findFirst: vi.fn() },
    tugasBesar: { upsert: vi.fn() },
    kelas: { findUnique: vi.fn(), create: vi.fn() },
    jadwal: { create: vi.fn() },
    jadwalUjian: { create: vi.fn() }
}));

vi.mock("../../src/config/db.js", () => ({ db: mockDb }));
vi.mock("../../src/config/tx.js", () => ({
    withTx: async (cb: (tx: typeof mockDb) => Promise<unknown>) => cb(mockDb)
}));

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/import", importRouter);

// bikin file .xlsx dummy di memory buat dites upload
function makeXlsxBuffer(rows: unknown[][]): Buffer {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
    return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

describe("import module", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("menolak file excel dengan header yang tidak sesuai template", async () => {
        const token = makeToken({ id_user: 1, role: "ADMIN" });
        const buf = makeXlsxBuffer([
            ["kolom_salah", "lainnya"],
            ["a", "b"]
        ]);
        const res = await request(app)
            .post("/api/import/dosen")
            .set("Cookie", `token=${token}`)
            .attach("file", buf, "salah.xlsx");
        expect(res.status).toBe(400);
        expect(res.body.message).toContain("Format Tidak Sesuai");
    });

    it("mengimpor data dosen valid dari file .xlsx", async () => {
        const token = makeToken({ id_user: 1, role: "ADMIN" });
        mockDb.user.findMany.mockResolvedValue([]);
        mockDb.dosen.findMany.mockResolvedValue([]);
        mockDb.user.create.mockResolvedValue({});

        const buf = makeXlsxBuffer([
            ["nama", "nip", "email"],
            ["Dr. Budi", "1985010101", "budi@unpar.ac.id"]
        ]);

        const res = await request(app)
            .post("/api/import/dosen")
            .set("Cookie", `token=${token}`)
            .attach("file", buf, "dosen.xlsx");
        expect(res.status).toBe(201);
        expect(res.body.jumlah).toBe(1);
    });

    it("mengimpor jadwal ujian valid dari file .xlsx", async () => {
        const token = makeToken({ id_user: 1, role: "ADMIN" });
        mockDb.matakuliah.findUnique.mockResolvedValue({ kode_mk: "AIF233" });
        mockDb.ruangan.findUnique.mockResolvedValue({ id_ruangan: 1 });
        mockDb.jadwalUjian.create.mockResolvedValue({});

        const buf = makeXlsxBuffer([
            ["kode_mk", "tanggal", "jam_mulai", "jam_selesai", "nama_ruangan", "jenis"],
            ["AIF233", "2026-10-20", "08:00", "10:00", "R.9121", "UTS"]
        ]);

        const res = await request(app)
            .post("/api/import/ujian")
            .set("Cookie", `token=${token}`)
            .attach("file", buf, "ujian.xlsx");
        expect(res.status).toBe(201);
        expect(res.body.jumlah).toBe(1);
    });

    it("mengunduh template excel .xlsx", async () => {
        const token = makeToken({ id_user: 1, role: "ADMIN" });
        const res = await request(app)
            .get("/api/import/template/mahasiswa")
            .set("Cookie", `token=${token}`);
        expect(res.status).toBe(200);
        expect(res.headers["content-type"]).toContain("spreadsheetml");
    });
});
