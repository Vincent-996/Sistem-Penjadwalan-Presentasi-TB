import express from "express";
import request from "supertest";
import { describe, it, vi, expect, beforeEach } from "vitest";
import { mkRouter } from "../../src/modules/matakuliah/matakuliah.js";
import jwt from "jsonwebtoken";
import cookieParser from "cookie-parser";

const secret = "test-jwt-secret";
function makeToken(payload: Record<string, unknown>) {
    return jwt.sign(payload, secret, { expiresIn: "1h" });
}

// mock model matakuliah biar test CRUD jalan tanpa DB
const mockDb = vi.hoisted(() => ({
    matakuliah: {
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
// mount di "/" dan "/api/matakuliah" karena test case manggil dua-duanya
app.use(mkRouter);
app.use("/api/matakuliah", mkRouter);

describe("get /", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("mengambil mata kuliah yang memiliki nama yang mengandung kata 'pemrograman'", async () => {
        const token = makeToken({ id_user: 1, role: "MAHASISWA"});
        mockDb.matakuliah.findMany.mockResolvedValue([{
            kode_mk: "AIF100001",
            nama_mk: "Dasar Pemrograman",
            sks: 4, _count: { kelas: 2 }
            },{
            kode_mk: "AIF200002",
            nama_mk: "Pemrograman Berorientasi Objek",
            sks: 4,
            _count: { kelas: 3 }
        }]);

        const res = await request(app)
            .get("/?name=pemrograman")
            .set("Cookie", `token=${token}`);

        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            status: "success",
            data: [{
                kode_mk: "AIF100001",
                nama_mk: "Dasar Pemrograman",
                sks: 4, _count: { kelas: 2 }
                },{
                kode_mk: "AIF200002",
                nama_mk: "Pemrograman Berorientasi Objek",
                sks: 4,
                _count: { kelas: 3 }
            }]
        });
    })
});

describe("get /:kode_mk", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("mengambil mata kuliah dengan kode_mk spesifik", async () => {
        const token = makeToken({ id_user: 1, role: "MAHASISWA"});
        mockDb.matakuliah.findUnique.mockResolvedValue({
            kode_mk: "AIF100001", nama_mk: "Dasar Pemrograman", sks: 4
        });

        const res = await request(app)
            .get("/api/matakuliah/AIF100001")
            .set("Cookie", `token=${token}`);
        
        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            status: "success",
            data: {
                kode_mk: "AIF100001",
                nama_mk: "Dasar Pemrograman",
                sks: 4
            }
        })
    });

    it("kode mk tidak ditemukan", async () => {
        const token = makeToken({ id_user: 1, role: "MAHASISWA"});
        mockDb.matakuliah.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .get("/api/matakuliah/AIF100001")
            .set("Cookie", `token=${token}`);
        
        expect(res.status).toBe(404);
    });
});

describe("post /", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("menambahkan mata kuliah valid", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.matakuliah.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({
                kode_mk: "AIF100001",
                nama_mk: "Dasar Pemrograman",
                sks: 4
            });

        expect(res.status).toBe(201);
    });

    it("kode mk kosong", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.matakuliah.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({
                nama_mk: "Dasar Pemrograman",
                sks: 4
            });

        expect(res.status).toBe(400);
    });

    it("sks non-positif", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.matakuliah.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({
                kode_mk: "AIF100001",
                nama_mk: "Dasar Pemrograman",
                sks: 0
            });

        expect(res.status).toBe(400);
    });

    it("kode_mk hanya spasi", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.matakuliah.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({
                kode_mk: "     ",
                nama_mk: "Dasar Pemrograman",
                sks: 4
            });

        expect(res.status).toBe(400);
    });

    it("mata kuliah yang sudah ada", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.matakuliah.findUnique.mockResolvedValue({
                kode_mk: "AIF100001",
                nama_mk: "Dasar Pemrograman",
                sks: 4
        });

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({
                kode_mk: "AIF100001",
                nama_mk: "Dasar Pemrograman",
                sks: 4
            });

        expect(res.status).toBe(409);
    });
});

describe("patch /:kode_mk", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("mengedit mata kuliah valid", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.matakuliah.findUnique.mockResolvedValue({
            kode_mk: "AIF100001", nama_mk: "Dasar Pemrograman", sks: 2
        });
        mockDb.matakuliah.update.mockResolvedValue({
            kode_mk: "AIF100001", nama_mk: "Dasar Pemrograman", sks: 4
        });

        const res = await request(app)
            .patch("/api/matakuliah/AIF100001")
            .set("Cookie", `token=${token}`)
            .send({
                nama_mk: "Dasar Pemrograman",
                sks: 4
            });

        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            status: "success",
            data: {
                kode_mk: "AIF100001",
                nama_mk: "Dasar Pemrograman",
                sks: 4
            }
        })
    });

    it("sks bukan angka", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});

        const res = await request(app)
            .patch("/api/matakuliah/AIF100001")
            .set("Cookie", `token=${token}`)
            .send({
                nama_mk: "Dasar Pemrograman",
                sks: "empat"
            });

        expect(res.status).toBe(400);
    });

    it("nama mk dan sks kosong", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});

        const res = await request(app)
            .patch("/api/matakuliah/AIF100001")
            .set("Cookie", `token=${token}`).send({});

        expect(res.status).toBe(400);
    });

    it("nama mk hanya spasi", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});

        const res = await request(app)
            .patch("/api/matakuliah/AIF100001")
            .set("Cookie", `token=${token}`)
            .send({
                nama_mk: "     ",
                sks: 4
            });

        expect(res.status).toBe(400);
    });

    it("kode mk tidak ditemukan", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.matakuliah.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .patch("/api/matakuliah/AIF100001")
            .set("Cookie", `token=${token}`)
            .send({
                nama_mk: "Dasar Pemrograman",
                sks: 4
            });

        expect(res.status).toBe(404);
    });
});

describe("delete /:kode_mk", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("mendelete mata kuliah valid", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.matakuliah.findUnique.mockResolvedValue({
            kode_mk: "AIF100001", nama_mk: "Dasar Pemrograman", sks: 4
        });

        const res = await request(app)
            .delete("/api/matakuliah/AIF100001")
            .set("Cookie", `token=${token}`);
        
        expect(res.status).toBe(200);
    });

    it("kode mk tidak ditemukan", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.matakuliah.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .delete("/api/matakuliah/AIF100001")
            .set("Cookie", `token=${token}`);
        
        expect(res.status).toBe(404);
    });
});