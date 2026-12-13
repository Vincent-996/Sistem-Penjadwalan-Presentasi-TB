import express from "express";
import request from "supertest";
import { describe, it, vi, expect, beforeEach } from "vitest";
import { ruanganRouter } from "../../src/modules/ruangan/ruangan.js";
import jwt from "jsonwebtoken";
import cookieParser from "cookie-parser";

const secret = "test-jwt-secret";
function makeToken(payload: Record<string, unknown>) {
    return jwt.sign(payload, secret, { expiresIn: "1h" });
}

// mock model ruangan biar test CRUD jalan tanpa DB
const mockDb = vi.hoisted(() => ({
    ruangan: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn()
    }
}));

vi.mock("../../src/config/db.js", () => ({
    db: mockDb,
}));

const app = express();
app.use(express.json());
app.use(cookieParser());
// mount di "/" dan "/api/ruangan" karena test case manggil dua-duanya
app.use(ruanganRouter);
app.use("/api/ruangan", ruanganRouter);

describe("get /", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("mengambil semua ruangan", async () => {
        const token = makeToken({ id_user: 1, role: "MAHASISWA"});
        mockDb.ruangan.findMany.mockResolvedValue([
            { id_ruangan: 1, nama_ruangan: "Hall", kapasitas_ruangan: 10 },
            { id_ruangan: 2, nama_ruangan: "RG111", kapasitas_ruangan: 20 }
        ]);

        const res = await request(app)
            .get("/")
            .set("Cookie", `token=${token}`);

        expect(res.body).toEqual({
            status: "success",
            data: [
                { id_ruangan: 1, nama_ruangan: "Hall", kapasitas_ruangan: 10 },
                { id_ruangan: 2, nama_ruangan: "RG111", kapasitas_ruangan: 20 }
            ]
        })
    });
})

describe("post /", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("menambahkan ruangan valid", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.ruangan.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({ nama_ruangan: "Hall", kapasitas_ruangan: 10 });
        
        expect(res.status).toBe(201);
    });

    it("nama ruangan kosong", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({ kapasitas_ruangan: 10 });
        
        expect(res.status).toBe(400);
    });

    it("nama ruangan lebih dari 50 karakter", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({
                nama_ruangan: "Nama Ruangan yang sangat panjang yang kupikirkan untuk satu testcase ini",
                kapasitas_ruangan: 10
            });
        
        expect(res.status).toBe(400);
    });

    it("kapasitas ruangan bukan angka", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({ nama_ruangan: "Hall", kapasitas_ruangan: "sepuluh" });
        
        expect(res.status).toBe(400);
    });

    it("nama ruangan sudah ada", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.ruangan.findUnique.mockResolvedValue({ nama_ruangan: "Hall", kapasitas_ruangan: 10 });

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({ nama_ruangan: "Hall", kapasitas_ruangan: 10 });
        
        expect(res.status).toBe(409);
    });
})

describe("patch /:id_ruangan", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("mengedit ruangan valid", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.ruangan.findUnique.mockResolvedValue({
            id_ruangan: 1, nama_ruangan: "Hall", kapasitas_ruangan: 10
        });
        mockDb.ruangan.update.mockResolvedValue({
            id_ruangan: 1, nama_ruangan: "Hall of Ideas", kapasitas_ruangan: 10
        });

        const res = await request(app)
            .patch("/api/ruangan/1")
            .set("Cookie", `token=${token}`)
            .send({ nama_ruangan: "Hall of Ideas", kapasitas_ruangan: 10 });
        
        expect(res.body).toEqual({
            status: "success",
            data: { id_ruangan: 1, nama_ruangan: "Hall of Ideas", kapasitas_ruangan: 10 }
        });
    });

    it("id ruangan bukan angka", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});

        const res = await request(app)
            .patch("/api/ruangan/satu")
            .set("Cookie", `token=${token}`)
            .send({ nama_ruangan: "Hall of Ideas", kapasitas_ruangan: 10 });
        
        expect(res.status).toBe(400);
    });

    it("nama ruangan dan kapasitas ruangan kosong", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});

        const res = await request(app)
            .patch("/api/ruangan/1")
            .set("Cookie", `token=${token}`)
            .send({});
        
        expect(res.status).toBe(400);
    });

    it("panjang nama ruangan lebih dari 50 karakter", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});

        const res = await request(app)
            .patch("/api/ruangan/1")
            .set("Cookie", `token=${token}`)
            .send({
                nama_ruangan: "Nama Ruangan yang sangat panjang yang kupikirkan untuk satu testcase ini",
                kapasitas_ruangan: 10
            });
        
        expect(res.status).toBe(400);
    });

    it("kapasitas ruangan bukan angka", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});

        const res = await request(app)
            .patch("/api/ruangan/1")
            .set("Cookie", `token=${token}`)
            .send({ nama_ruangan: "Hall of Ideas", kapasitas_ruangan: "sepuluh" });
        
        expect(res.status).toBe(400);
    });

    it("id ruangan tidak ditemukan", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.ruangan.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .patch("/api/ruangan/1")
            .set("Cookie", `token=${token}`)
            .send({ nama_ruangan: "Hall of Ideas", kapasitas_ruangan: 10 });
        
        expect(res.status).toBe(404);
    });
});

describe("delete /:id_ruangan", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("menghapus ruangan valid", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.ruangan.findUnique.mockResolvedValue({
            id_ruangan: 1, nama_ruangan: "Hall", kapasitas_ruangan: 10
        });

        const res = await request(app)
            .delete("/api/ruangan/1")
            .set("Cookie", `token=${token}`);
        
        expect(res.status).toBe(200);
    });

    it("id ruangan bukan angka", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});

        const res = await request(app)
            .delete("/api/ruangan/satu")
            .set("Cookie", `token=${token}`);
        
        expect(res.status).toBe(400);
    });

    it("id ruangan tidak ditemukan", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.ruangan.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .delete("/api/ruangan/1")
            .set("Cookie", `token=${token}`);
        
        expect(res.status).toBe(404);
    });
});