import express from "express";
import request from "supertest";
import { describe, it, vi, expect, beforeEach } from "vitest";
import { authRouter } from "../../src/modules/auth/auth.js";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import cookieParser from "cookie-parser";

const secret = "test-jwt-secret";
// helper bikin cookie JWT dummy buat simulasi session
function makeToken(payload: Record<string, unknown>) {
    return jwt.sign(payload, secret, { expiresIn: "1h", jwtid: randomUUID() });
}

// mock prisma client biar test jalan tanpa koneksi DB beneran
const mockDb = vi.hoisted(() => ({
    user: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn()
    },
}));

vi.mock("../../src/config/db.js", () => ({
    db: mockDb,
}));

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(authRouter);

describe("post /login", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("login dengan kredensial valid", async () => {
        mockDb.user.findUnique.mockImplementation(async () => {
            return {
                role: "MAHASISWA",
                password_hash: "$2a$10$OIdzvYBe/6IRIc231DR/WOq0q5jqVj9EQu5wtW3cBDQJg.YycyUaS", // hash bcrypt dari "password"
                perlu_ganti_password: false
            };
        });

        const res = await request(app)
            .post("/login")
            .send({ email: "user@email.com", password: "password"});

        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            role: "MAHASISWA",
            perlu_ganti_password: false,
            status: "success"
        });
    });

    it("email kosong", async () => {
        const res = await request(app)
            .post("/login")
            .send({ password: "password"});

        expect(res.status).toBe(400);
    });

    it("email tidak terdaftar", async () => {
        mockDb.user.findUnique.mockImplementation(async () => {
            return null;
        });

        const res = await request(app)
            .post("/login")
            .send({ email: "user@gmail.com", password: "password"});

        expect(res.status).toBe(401);
    });

    it("password salah", async () => {
        mockDb.user.findUnique.mockImplementation(async () => {
            return {
                role: "MAHASISWA",
                password_hash: "$2a$10$OIdzvYBe/6IRIc231DR/WOq0q5jqVj9EQu5wtW3cBDQJg.YycyUaS",
                perlu_ganti_password: true
            };
        });

        const res = await request(app)
            .post("/login")
            .send({ email: "user@email.com", password: "passwort"});

        expect(res.status).toBe(401);
    });

    it("secret belum diset", async () => {
        delete process.env.JWT_SECRET;

        mockDb.user.findUnique.mockImplementation(async () => {
            return {
                role: "MAHASISWA",
                password_hash: "$2a$10$OIdzvYBe/6IRIc231DR/WOq0q5jqVj9EQu5wtW3cBDQJg.YycyUaS",
                perlu_ganti_password: true
            };
        });

        const res = await request(app)
            .post("/login")
            .send({ email: "user@email.com", password: "password"});

        expect(res.status).toBe(500);
    });
});

describe("post /logout", () => {
    beforeEach(() => {
        process.env.JWT_SECRET = secret;
    });

    it("logout membatalkan token agar tidak bisa dipakai lagi", async () => {
        const token = makeToken({ id_user: 1, role: "MAHASISWA"});

        const res = await request(app)
            .post("/logout")
            .set("Cookie", `token=${token}`);
        
        expect(res.status).toBe(200);

        // pastiin token yg udah logout ditolak pas dipake lagi
        const resAfter = await request(app)
            .get("/me")
            .set("Cookie", `token=${token}`);
        expect(resAfter.status).toBe(401);
    });
});

describe("post /change-password", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("mengganti password sebagai user valid", async () => {
        const token = makeToken({ id_user: 1, role: "MAHASISWA"});
        mockDb.user.findUnique.mockImplementation(async () => {
            return {
                password_hash: "$2a$10$OIdzvYBe/6IRIc231DR/WOq0q5jqVj9EQu5wtW3cBDQJg.YycyUaS"
            };
        });

        const res = await request(app)
            .post("/change-password")
            .set("Cookie", `token=${token}`)
            .send({ oldPass: "password", newPass: "passwort" });

        expect(res.status).toBe(200);
    });

    it("deleted user masih memiliki session", async () => {
        const token = makeToken({ id_user: 2, role: "MAHASISWA"});
        mockDb.user.findUnique.mockImplementation(async () => {
            return null;
        });

        const res = await request(app)
            .post("/change-password")
            .set("Cookie", `token=${token}`)
            .send({ oldPass: "password", newPass: "passwort" });

        expect(res.status).toBe(401);
    });

    it("password lama salah", async () => {
        const token = makeToken({ id_user: 1, role: "MAHASISWA"});
        mockDb.user.findUnique.mockImplementation(async () => {
            return {
                password_hash: "$2a$10$OIdzvYBe/6IRIc231DR/WOq0q5jqVj9EQu5wtW3cBDQJg.YycyUaS"
            };
        });
        
        const res = await request(app)
            .post("/change-password")
            .set("Cookie", `token=${token}`)
            .send({ oldPass: "passwort", newPass: "password" });

        expect(res.status).toBe(401);
    });

    it("password baru sama dengan password lama", async () => {
        const token = makeToken({ id_user: 1, role: "MAHASISWA"});
        mockDb.user.findUnique.mockImplementation(async () => {
            return {
                password_hash: "$2a$10$OIdzvYBe/6IRIc231DR/WOq0q5jqVj9EQu5wtW3cBDQJg.YycyUaS"
            };
        });

        const res = await request(app)
            .post("/change-password")
            .set("Cookie", `token=${token}`)
            .send({ oldPass: "password", newPass: "password" });

        expect(res.status).toBe(400);
    });

    it("password lama kosong", async () => {
        const token = makeToken({ id_user: 1, role: "MAHASISWA"});

        const res = await request(app)
            .post("/change-password")
            .set("Cookie", `token=${token}`)
            .send({ newPass: "password" });

        expect(res.status).toBe(400);
    });
});

describe("get /me", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("mengambil profil mahasiswa valid", async () => {
        const token = makeToken({ id_user: 1, role: "MAHASISWA"});
        mockDb.user.findUnique.mockImplementation(async () => {
            return {
                id_user: 1,
                email: "siswa@example.com",
                nama: "Budi",
                role: "MAHASISWA",
                perlu_ganti_password: false,
                mahasiswa: { NPM: "6182001001" },
                dosen: null
            };
        });

        const res = await request(app)
            .get("/me")
            .set("Cookie", `token=${token}`);

        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            status: "success",
            user: {
                id_user: 1,
                email: "siswa@example.com",
                nama: "Budi",
                role: "MAHASISWA",
                perlu_ganti_password: false,
                mahasiswa: { NPM: "6182001001" },
                dosen: null
            }
        });
    });

    it("mengambil profil invalid", async () => {
        const token = makeToken({ id_user: 4, role: "MAHASISWA"});
        mockDb.user.findUnique.mockImplementation(async () => {
            return null;
        });

        const res = await request(app)
            .get("/me")
            .set("Cookie", `token=${token}`);

        expect(res.status).toBe(401);
    });
});