import express from "express";
import request from "supertest";
import { describe, it, vi, expect, beforeEach } from "vitest";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import cookieParser from "cookie-parser";
import { jadwalRouter } from "../../src/modules/jadwal/jadwal.js";

const secret = "test-jwt-secret";
function makeToken(payload: Record<string, unknown>) {
    return jwt.sign(payload, secret, { expiresIn: "1h", jwtid: randomUUID() });
}

// mock DB & transaksi biar jadwal test jalan terisolasi
const mockDb = vi.hoisted(() => ({
    kelas: { findUnique: vi.fn(), findMany: vi.fn() },
    ruangan: { findUnique: vi.fn() },
    jadwal: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), delete: vi.fn() },
    periodeAkademik: { findFirst: vi.fn() },
    hariLibur: { findMany: vi.fn(), findUnique: vi.fn() },
    jadwalUjian: { findMany: vi.fn(), findUnique: vi.fn() },
    jadwalPresentasi: { findMany: vi.fn() },
    kegiatanKhusus: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), delete: vi.fn() },
    anggotaKelas: { findMany: vi.fn() },
    kelompok: { findUnique: vi.fn(), findMany: vi.fn() }
}));

vi.mock("../../src/config/db.js", () => ({ db: mockDb }));
vi.mock("../../src/config/tx.js", () => ({
    withTx: async (cb: (tx: typeof mockDb) => Promise<unknown>) => cb(mockDb)
}));

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/jadwal", jadwalRouter);

describe("jadwal module", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
    });

    it("dosen menambah jadwal mengajar miliknya sendiri", async () => {
        const token = makeToken({ id_user: 2, role: "DOSEN" });
        mockDb.kelas.findUnique.mockResolvedValue({ id_kelas: 1, id_dosen: 2 });
        mockDb.ruangan.findUnique.mockResolvedValue({ id_ruangan: 1 });
        mockDb.jadwal.findMany.mockResolvedValue([]);
        mockDb.jadwal.create.mockResolvedValue({ id_jadwal: 10 });

        const res = await request(app)
            .post("/api/jadwal")
            .set("Cookie", `token=${token}`)
            .send({ id_kelas: 1, id_ruangan: 1, hari: "SENIN", jam_mulai: "08:00", jam_selesai: "10:00" });
        expect(res.status).toBe(201);
        expect(res.body.data.id_jadwal).toBe(10);
    });

    it("dosen dilarang menambah jadwal kelas milik dosen lain", async () => {
        const token = makeToken({ id_user: 2, role: "DOSEN" });
        mockDb.kelas.findUnique.mockResolvedValue({ id_kelas: 1, id_dosen: 99 });

        const res = await request(app)
            .post("/api/jadwal")
            .set("Cookie", `token=${token}`)
            .send({ id_kelas: 1, id_ruangan: 1, hari: "SENIN", jam_mulai: "08:00", jam_selesai: "10:00" });
        expect(res.status).toBe(403);
    });

    it("timeline membatasi minggu mulai UTS sampai akhir UAS", async () => {
        const token = makeToken({ id_user: 2, role: "DOSEN" });
        mockDb.periodeAkademik.findFirst.mockResolvedValue({
            id_periode: 1, tahun_ajaran: "2026/2027", semester: "GANJIL",
            tgl_mulai_uts: new Date("2026-10-19T00:00:00Z"),
            tgl_selesai_uas: new Date("2026-11-06T00:00:00Z")
        });
        mockDb.hariLibur.findMany.mockResolvedValue([]);
        mockDb.kelas.findMany.mockResolvedValue([]);
        mockDb.jadwal.findMany.mockResolvedValue([]);
        mockDb.jadwalUjian.findMany.mockResolvedValue([]);
        mockDb.jadwalPresentasi.findMany.mockResolvedValue([]);
        mockDb.kegiatanKhusus.findMany.mockResolvedValue([]);

        // Minta minggu sebelum UTS -> di-clamp ke minggu UTS (2026-10-19)
        const resBefore = await request(app)
            .get("/api/jadwal/timeline?weekStart=2026-09-01")
            .set("Cookie", `token=${token}`);
        expect(resBefore.status).toBe(200);
        expect(resBefore.body.data.week.start).toBe("2026-10-19");
        expect(resBefore.body.data.week.hasPrev).toBe(false);
        expect(resBefore.body.data.week.hasNext).toBe(true);
    });

    it("menolak jadwal mengajar jika dosen bentrok jam (misal 08:00-10:00 dan 09:00-11:00) tetapi mengizinkan 10:00-12:00", async () => {
        const token = makeToken({ id_user: 2, role: "DOSEN" });
        mockDb.kelas.findUnique.mockResolvedValue({ id_kelas: 2, id_dosen: 2, id_periode: 1 });
        mockDb.ruangan.findUnique.mockResolvedValue({ id_ruangan: 2 });
        mockDb.jadwal.findMany.mockResolvedValue([
            {
                id_jadwal: 10,
                id_kelas: 1,
                id_ruangan: 1,
                jam_mulai: new Date("1970-01-01T08:00:00Z"),
                jam_selesai: new Date("1970-01-01T10:00:00Z"),
                kelas: { id_dosen: 2, kode_mk: "AIF101", nama_kelas: "A" }
            }
        ]);

        const resConflict = await request(app)
            .post("/api/jadwal")
            .set("Cookie", `token=${token}`)
            .send({ id_kelas: 2, id_ruangan: 2, hari: "SENIN", jam_mulai: "09:00", jam_selesai: "11:00" });
        expect(resConflict.status).toBe(409);
        expect(resConflict.body.message).toContain("dosen");

        // jam nempel persis (10:00) harusnya gak diitung bentrok
        mockDb.jadwal.create.mockResolvedValue({ id_jadwal: 11 });
        const resAdjacent = await request(app)
            .post("/api/jadwal")
            .set("Cookie", `token=${token}`)
            .send({ id_kelas: 2, id_ruangan: 2, hari: "SENIN", jam_mulai: "10:00", jam_selesai: "12:00" });
        expect(resAdjacent.status).toBe(201);
    });

    it("menolak kegiatan khusus jika dosen sudah punya jadwal mengajar di waktu tersebut", async () => {
        const token = makeToken({ id_user: 2, role: "DOSEN" });
        mockDb.jadwal.findUnique.mockResolvedValue({
            id_jadwal: 99,
            id_kelas: 5,
            hari: "SENIN",
            jam_mulai: new Date("1970-01-01T09:00:00Z"),
            jam_selesai: new Date("1970-01-01T11:00:00Z")
        });
        mockDb.periodeAkademik.findFirst.mockResolvedValue({ id_periode: 1 });
        mockDb.hariLibur.findUnique.mockResolvedValue(null);
        mockDb.kegiatanKhusus.findMany.mockResolvedValue([]);
        mockDb.jadwalPresentasi.findMany.mockResolvedValue([]);
        mockDb.jadwal.findMany.mockResolvedValue([
            {
                id_jadwal: 10,
                jam_mulai: new Date("1970-01-01T08:00:00Z"),
                jam_selesai: new Date("1970-01-01T10:00:00Z"),
                kelas: { kode_mk: "AIF101", nama_kelas: "A" }
            }
        ]);

        const res = await request(app)
            .post("/api/jadwal/kegiatan-khusus")
            .set("Cookie", `token=${token}`)
            .send({ jenis: "MENGAMBIL_ALIH_KELAS", id_jadwal: 99, tanggal: "2026-10-19" });
        expect(res.status).toBe(409);
        expect(res.body.message).toContain("jadwal mengajar");
    });

    it("timeline mahasiswa dengan filter id_kelompok ikut menandai jadwal dosen pengampu", async () => {
        const token = makeToken({ id_user: 7, role: "MAHASISWA" });
        mockDb.periodeAkademik.findFirst.mockResolvedValue({
            id_periode: 1, tahun_ajaran: "2026/2027", semester: "GANJIL",
            tgl_mulai_uts: new Date("2026-10-19T00:00:00Z"),
            tgl_selesai_uas: new Date("2026-11-06T00:00:00Z")
        });
        mockDb.hariLibur.findMany.mockResolvedValue([]);
        mockDb.anggotaKelas.findMany.mockResolvedValue([]);
        mockDb.jadwal.findMany
            .mockResolvedValueOnce([]) 
            .mockResolvedValueOnce([ 
                {
                    hari: "SENIN",
                    jam_mulai: new Date("1970-01-01T08:00:00Z"),
                    jam_selesai: new Date("1970-01-01T10:00:00Z"),
                    kelas: { kode_mk: "AIF233", nama_kelas: "A" }
                }
            ]);
        mockDb.jadwalUjian.findMany.mockResolvedValue([]);
        mockDb.jadwalPresentasi.findMany.mockResolvedValue([]);
        mockDb.kegiatanKhusus.findMany.mockResolvedValue([]);
        mockDb.kelompok.findUnique.mockResolvedValue({
            id_kelompok: 1,
            kelas: { id_dosen: 2, dosen: { user: { nama: "Dr. Budi" } } },
            anggotaKelompok: []
        });

        const res = await request(app)
            .get("/api/jadwal/timeline?weekStart=2026-10-19&id_kelompok=1")
            .set("Cookie", `token=${token}`);
        expect(res.status).toBe(200);
        expect(res.body.data.konflikSlots).toHaveLength(1);
        expect(res.body.data.konflikSlots[0].detail[0]).toContain("Dr. Budi");
    });
});
