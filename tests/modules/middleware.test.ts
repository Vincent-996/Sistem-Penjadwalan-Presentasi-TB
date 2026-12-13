import express from "express";
import request from "supertest";
import { describe, it, vi, expect, beforeEach } from "vitest";
import { authenticate, requireRole } from "../../src/modules/auth/middleware.js";
import jwt from "jsonwebtoken";
import cookieParser from "cookie-parser";

const secret = "test-jwt-secret";
function makeToken(payload: Record<string, unknown>) {
    return jwt.sign(payload, secret, { expiresIn: "1h" });
}

const app = express();
app.use(express.json());
app.use(cookieParser());
// route dummy buat ngetes authenticate & requireRole secara terpisah
app.get("/auth", authenticate, (req, res) => {
    res.status(200).json({ ok : true });
});
app.get("/reqRole", requireRole("ADMIN"), (req, res) => {
    res.status(200).json({ ok : true });
});
app.get("/both", authenticate, requireRole("ADMIN"), (req, res) => {
    res.status(200).json({ ok : true });
});

describe("authenticate", () => {
    beforeEach(() => {
        delete process.env.JWT_SECRET;
    });

    it("autentikasi valid", async () => {
        process.env.JWT_SECRET = secret;
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        
        const res = await request(app)
            .get("/auth")
            .set("Cookie", `token=${token}`);
        
        expect(res.status).toBe(200);
    });

    it("token tidak ada", async () => {
        process.env.JWT_SECRET = secret;
        
        const res = await request(app)
            .get("/auth");
        
        expect(res.status).toBe(401);
    });

    // pastiin server balikin 500 kalau JWT_SECRET lupa diset
    it("secret tidak ada", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        
        const res = await request(app)
            .get("/auth")
            .set("Cookie", `token=${token}`);
        
        expect(res.status).toBe(500);
    });
});

describe("requireRole", () => {
    beforeEach(() => {
        process.env.JWT_SECRET = secret;
    });

    it("user memiliki hak akses", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});

        const res = await request(app)
            .get("/both")
            .set("Cookie", `token=${token}`);
        
        expect(res.status).toBe(200);
    })

    // /reqRole gak lewat authenticate dulu, jadi req.user kosong & ditolak 401
    it("belum autentikasi", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});

        const res = await request(app)
            .get("/reqRole")
            .set("Cookie", `token=${token}`);
        
        expect(res.status).toBe(401);
    })

    it("user tidak memiliki hak akses", async () => {
        const token = makeToken({ id_user: 1, role: "MAHASISWA"});

        const res = await request(app)
            .get("/both")
            .set("Cookie", `token=${token}`);
        
        expect(res.status).toBe(403);
    })
});