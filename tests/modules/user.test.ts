import express from "express";
import request from "supertest";
import { describe, it, vi, expect, beforeEach } from "vitest";
import { userRouter } from "../../src/modules/user/user.js";
import jwt from "jsonwebtoken";
import cookieParser from "cookie-parser";

const secret = "test-jwt-secret";
function makeToken(payload: Record<string, unknown>) {
    return jwt.sign(payload, secret, { expiresIn: "1h" });
}

const mockDb = vi.hoisted(() => ({
    user: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        deleteMany: vi.fn()
    },
    dosen: {
        findUnique: vi.fn()
    },
    mahasiswa: {
        findUnique: vi.fn()
    }
}));

vi.mock("../../src/config/db.js", () => ({
    db: mockDb,
}));

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(userRouter);

describe("post /", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("admin membuat profil mahasiswa baru", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.user.findUnique.mockResolvedValue(null);
        mockDb.mahasiswa.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({ 
                email: "mahasiswa@email.com",
                nama: "Budi",
                password: "placeholder",
                role: "MAHASISWA",
                npm: "6182001001"
            });
        
        expect(res.status).toBe(201);
    });

    it("admin membuat profil mahasiswa baru dengan npm kurang dari 10 digit", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.user.findUnique.mockResolvedValue(null);
        mockDb.mahasiswa.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({ 
                email: "mahasiswa@email.com",
                nama: "Budi",
                password: "placeholder",
                role: "MAHASISWA",
                npm: "618200100"
            });
        
        expect(res.status).toBe(400);
    });

    it("admin membuat profil mahasiswa dengan npm yang sudah ada", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.user.findUnique.mockResolvedValue(null);
        mockDb.mahasiswa.findUnique.mockResolvedValue({});

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({ 
                email: "mahasiswa@email.com",
                nama: "Budi",
                password: "placeholder",
                role: "MAHASISWA",
                npm: "6182001001"
            });
        
        expect(res.status).toBe(409);
    });

    it("admin membuat profil dosen baru", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.user.findUnique.mockResolvedValue(null);
        mockDb.dosen.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({ 
                email: "dosen@email.com",
                nama: "Andi",
                password: "placeholder",
                role: "DOSEN",
                nip: "2052001001"
            });
        
        expect(res.status).toBe(201);
    });

    it("admin membuat profil dosen baru dengan nip kurang dari 10 digit", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.user.findUnique.mockResolvedValue(null);
        mockDb.dosen.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({ 
                email: "dosen@email.com",
                nama: "Andi",
                password: "placeholder",
                role: "DOSEN",
                nip: "205200100"
            });
        
        expect(res.status).toBe(400);
    });

    it("admin membuat profil dosen dengan nip yang sudah ada", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.user.findUnique.mockResolvedValue(null);
        mockDb.dosen.findUnique.mockResolvedValue({});

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({ 
                email: "dosen@email.com",
                nama: "Andi",
                password: "placeholder",
                role: "DOSEN",
                nip: "2052001001"
            });
        
        expect(res.status).toBe(409);
    });

    it("admin membuat profil dengan email yang sudah ada", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.user.findUnique.mockResolvedValue({});
        mockDb.dosen.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({ 
                email: "dosen@email.com",
                nama: "Andi",
                password: "placeholder",
                role: "DOSEN",
                nip: "2052001001"
            });
        
        expect(res.status).toBe(409);
    });

    it("non-admin membuat profil baru", async () => {
        const token = makeToken({ id_user: 3, role: "MAHASISWA"});
        mockDb.user.findUnique.mockResolvedValue(null);
        mockDb.mahasiswa.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({ 
                email: "mahasiswa@email.com",
                nama: "Budi",
                password: "placeholder",
                role: "MAHASISWA",
                npm: "6182001001"
            });
        
        expect(res.status).toBe(403);
    });

    it("admin membuat profil tanpa email", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.user.findUnique.mockResolvedValue(null);
        mockDb.mahasiswa.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({ 
                nama: "Budi",
                password: "placeholder",
                role: "MAHASISWA",
                npm: "6182001001"
            });
        
        expect(res.status).toBe(400);
    });

    it("admin membuat profil dengan role invalid", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.user.findUnique.mockResolvedValue(null);
        mockDb.mahasiswa.findUnique.mockResolvedValue(null);

        const res = await request(app)
            .post("/")
            .set("Cookie", `token=${token}`)
            .send({ 
                email: "mahasiswa@email.com",
                nama: "Budi",
                password: "placeholder",
                role: "DESTROYER OF WORLDS",
                npm: "6182001001"
            });
        
        expect(res.status).toBe(400);
    });
});

describe("get /", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("admin mengambil semua mahasiswa", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.user.findMany.mockResolvedValue([{
            id_user: 1,
            email: "siswa@example.com",
            nama: "Budi",
            role: "MAHASISWA",
            perlu_ganti_password: false,
            mahasiswa: { NPM: "6182001001" },
            dosen: null
        },{
            id_user: 2,
            email: "siswab@example.com",
            nama: "Wijaya",
            role: "MAHASISWA",
            perlu_ganti_password: false,
            mahasiswa: { NPM: "6182001002" },
            dosen: null
        }]);

        const res = await request(app)
            .get("/?role=MAHASISWA")
            .set("Cookie", `token=${token}`);

        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            status: "success",
            data: [{
                id_user: 1,
                email: "siswa@example.com",
                nama: "Budi",
                role: "MAHASISWA",
                perlu_ganti_password: false,
                mahasiswa: { NPM: "6182001001" },
                dosen: null
            },{
                id_user: 2,
                email: "siswab@example.com",
                nama: "Wijaya",
                role: "MAHASISWA",
                perlu_ganti_password: false,
                mahasiswa: { NPM: "6182001002" },
                dosen: null
            }]
        });
    });

    it("admin mengambil semua user dengan role invalid", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});

        const res = await request(app)
            .get("/?role=DESTROYER OF WORLDS")
            .set("Cookie", `token=${token}`);

        expect(res.status).toBe(400);
    });

    it("non-admin mengambil semua mahasiswa", async () => {
        const token = makeToken({ id_user: 3, role: "MAHASISWA"});

        const res = await request(app)
            .get("/?role=MAHASISWA")
            .set("Cookie", `token=${token}`);

        expect(res.status).toBe(403);
    });
});

describe("delete /", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("admin mendelete user dengan id-id tertentu", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});
        mockDb.user.deleteMany.mockResolvedValue({count: 2});

        const res = await request(app)
            .delete("/")
            .set("Cookie", `token=${token}`)
            .send({ids: [1, 2]});

        
        expect(res.body).toEqual({
            status: "success",
            jumlah: 2
        });
    });

    it("admin mendelete user dengan id tunggal tanpa array", async () => {
        const token = makeToken({ id_user: 3, role: "ADMIN"});

        const res = await request(app)
            .delete("/")
            .set("Cookie", `token=${token}`)
            .send({ids: 1});

        expect(res.status).toBe(400);
    });

    it("non-admin mendelete user dengan id-id tertentu", async () => {
        const token = makeToken({ id_user: 3, role: "MAHASISWA"});

        const res = await request(app)
            .delete("/")
            .set("Cookie", `token=${token}`)
            .send({ids: ["1", "2"]});

        expect(res.status).toBe(403);
    });
});