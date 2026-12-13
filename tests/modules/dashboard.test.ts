import express from "express";
import request from "supertest";
import { describe, it, vi, expect, beforeEach } from "vitest";
import { dashboardRouter } from "../../src/modules/dashboard/dashboard.js";
import jwt from "jsonwebtoken";
import cookieParser from "cookie-parser";

const secret = "test-jwt-secret";
function makeToken(payload: Record<string, unknown>) {
    return jwt.sign(payload, secret, { expiresIn: "1h" });
}

// mock count & periode DB buat ngetes statistik dashboard admin
const mockDb = vi.hoisted(() => ({
    dosen: { count: vi.fn() },
    mahasiswa: { count: vi.fn() },
    matakuliah: { count: vi.fn() },
    ruangan: { count: vi.fn() },
    periodeAkademik: { findFirst: vi.fn() }
}));

vi.mock("../../src/config/db.js", () => ({
    db: mockDb,
}));

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(dashboardRouter);

describe("get /", () => {
    beforeEach(() => {
        process.env.JWT_SECRET = secret;
    });

    // pastiin angka count & periode kepake semua di response GET /admin
    it("informasi umum dashboard", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.dosen.count.mockResolvedValue(28);
        mockDb.mahasiswa.count.mockResolvedValue(420);
        mockDb.matakuliah.count.mockResolvedValue(67);
        mockDb.ruangan.count.mockResolvedValue(200);
        mockDb.periodeAkademik.findFirst.mockResolvedValue({
            id_periode: 15, tahun_ajaran: "2026/2027", semester: "Ganjil"
        });

        const res = await request(app)
            .get("/admin")
            .set("Cookie", `token=${token}`);
        
        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            status: "success",
            data: {
                dosen: 28,
                mahasiswa: 420,
                matakuliah: 67,
                ruangan: 200,
                periode: {
                    id_periode: 15, tahun_ajaran: "2026/2027", semester: "Ganjil"
                }
            }
        });
    });
});