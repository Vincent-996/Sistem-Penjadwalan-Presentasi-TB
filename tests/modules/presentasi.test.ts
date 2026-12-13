import express from "express";
import request from "supertest";
import { describe, it, vi, expect, beforeEach } from "vitest";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import cookieParser from "cookie-parser";
import { presentasiRouter } from "../../src/modules/presentasi/presentasi.js";

const secret = "test-jwt-secret";
function makeToken(payload: Record<string, unknown>) {
    return jwt.sign(payload, secret, { expiresIn: "1h", jwtid: randomUUID() });
}

// mock DB & transaksi buat nguji validasi bentrok & notif presentasi
const mockDb = vi.hoisted(() => ({
    kelompok: { findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    hariLibur: { findUnique: vi.fn() },
    ruangan: { findUnique: vi.fn() },
    jadwal: { findMany: vi.fn() },
    jadwalUjian: { findMany: vi.fn() },
    jadwalPresentasi: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    kegiatanKhusus: { findMany: vi.fn() },
    anggotaKelas: { findMany: vi.fn() },
    notifikasi: { createMany: vi.fn() }
}));

vi.mock("../../src/config/db.js", () => ({ db: mockDb }));
vi.mock("../../src/config/tx.js", () => ({
    withTx: async (cb: (tx: typeof mockDb) => Promise<unknown>) => cb(mockDb)
}));

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/presentasi", presentasiRouter);

// fixture kelompok default yg kondisi slotnya udah valid & terkunci
const baseKelompok = {
    id_kelompok: 1,
    nama_kelompok: "Kelompok 1",
    id_jadwalP: null,
    kelas: {
        id_dosen: 2, kode_mk: "AIF233", nama_kelas: "A",
        statusSlotKelompok: "TUTUP",
        deadlineKelompok: null,
        mataKuliah: { nama_mk: "RPL" },
        periodeAkdem: {
            id_periode: 1,
            tgl_mulai_uts: new Date("2026-10-19T00:00:00Z"),
            tgl_selesai_uas: new Date("2027-01-15T00:00:00Z")
        }
    },
    anggotaKelompok: [
        { id_mahasiswa: 11, mahasiswa: { id_user: 11, NPM: "6182401001", user: { nama: "Ani" } } },
        { id_mahasiswa: 12, mahasiswa: { id_user: 12, NPM: "6182401002", user: { nama: "Budi" } } }
    ]
};

describe("presentasi module", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.JWT_SECRET = secret;
        // set semua mock ke kondisi valid dulu biar tiap test tinggal override kasus gagalnya
        mockDb.kelompok.findUnique.mockResolvedValue(baseKelompok);
        mockDb.hariLibur.findUnique.mockResolvedValue(null);
        mockDb.ruangan.findUnique.mockResolvedValue({ id_ruangan: 1, nama_ruangan: "R.9121" });
        mockDb.jadwal.findMany.mockResolvedValue([]);
        mockDb.jadwalUjian.findMany.mockResolvedValue([]);
        mockDb.jadwalPresentasi.findMany.mockResolvedValue([]);
        mockDb.kegiatanKhusus.findMany.mockResolvedValue([]);
        mockDb.anggotaKelas.findMany.mockResolvedValue([]);
        mockDb.kelompok.findMany.mockResolvedValue([]);
    });

    it("memblokir jam di luar 07:00-20:00", async () => {
        const token = makeToken({ id_user: 2, role: "DOSEN" });
        const res = await request(app)
            .post("/api/presentasi")
            .set("Cookie", `token=${token}`)
            .send({ id_kelompok: 1, id_ruangan: 1, tanggal: "2026-10-20", jam_mulai: "06:30", jam_selesai: "08:00" });
        expect(res.status).toBe(409);
        expect(res.body.blockReasons.join(" ")).toContain("07:00 - 20:00");
    });

    it("memblokir tanggal merah", async () => {
        const token = makeToken({ id_user: 2, role: "DOSEN" });
        mockDb.hariLibur.findUnique.mockResolvedValue({ tanggal: new Date("2026-12-25T00:00:00Z"), keterangan: "Hari Raya Natal" });
        const res = await request(app)
            .post("/api/presentasi")
            .set("Cookie", `token=${token}`)
            .send({ id_kelompok: 1, id_ruangan: 1, tanggal: "2026-12-25", jam_mulai: "09:00", jam_selesai: "10:30" });
        expect(res.status).toBe(409);
        expect(res.body.message).toContain("Natal");
    });

    it("memblokir tanggal sebelum UTS", async () => {
        const token = makeToken({ id_user: 2, role: "DOSEN" });
        const res = await request(app)
            .post("/api/presentasi")
            .set("Cookie", `token=${token}`)
            .send({ id_kelompok: 1, id_ruangan: 1, tanggal: "2026-10-12", jam_mulai: "09:00", jam_selesai: "10:30" });
        expect(res.status).toBe(409);
        expect(res.body.message).toContain("UTS");
    });

    it("memblokir ruangan yang sudah dipakai presentasi lain", async () => {
        const token = makeToken({ id_user: 2, role: "DOSEN" });
        mockDb.jadwalPresentasi.findMany.mockResolvedValueOnce([
            { id_jadwalP: 99, jam_mulai: new Date("1970-01-01T09:00:00Z"), jam_selesai: new Date("1970-01-01T10:30:00Z") }
        ]);
        const res = await request(app)
            .post("/api/presentasi")
            .set("Cookie", `token=${token}`)
            .send({ id_kelompok: 1, id_ruangan: 1, tanggal: "2026-10-20", jam_mulai: "09:30", jam_selesai: "11:00" });
        expect(res.status).toBe(409);
        expect(res.body.message).toContain("Ruangan");
    });

    it("tetap mengizinkan penjadwalan jika ada mahasiswa bentrok, memberi jumlah bentrok, dan mengirim notifikasi", async () => {
        const token = makeToken({ id_user: 2, role: "DOSEN" });
        // Mahasiswa 11 punya kuliah Selasa 09:00-11:00
        mockDb.anggotaKelas.findMany.mockResolvedValue([
            {
                id_mahasiswa: 11,
                kelas: {
                    kode_mk: "AIF999", nama_kelas: "B",
                    jadwal: [{ jam_mulai: new Date("1970-01-01T09:00:00Z"), jam_selesai: new Date("1970-01-01T11:00:00Z") }]
                }
            }
        ]);
        mockDb.jadwalPresentasi.create.mockResolvedValue({ id_jadwalP: 5 });
        mockDb.kelompok.update.mockResolvedValue({
            ...baseKelompok,
            id_jadwalP: 5
        });

        const resCek = await request(app)
            .get("/api/presentasi/cek-konflik?id_kelompok=1&id_ruangan=1&tanggal=2026-10-20&jam_mulai=09:00&jam_selesai=10:30")
            .set("Cookie", `token=${token}`);
        expect(resCek.status).toBe(200);
        expect(resCek.body.data.valid).toBe(true);
        expect(resCek.body.data.jumlahMahasiswaBentrok).toBe(1);

        // walaupun ada yg bentrok, jadwal tetep kesimpan & notif terkirim lengkap sm catatannya
        const resCreate = await request(app)
            .post("/api/presentasi")
            .set("Cookie", `token=${token}`)
            .send({ id_kelompok: 1, id_ruangan: 1, tanggal: "2026-10-20", jam_mulai: "09:00", jam_selesai: "10:30", catatan: "Bawa laptop demo" });
        expect(resCreate.status).toBe(201);
        expect(resCreate.body.data.jumlahMahasiswaBentrok).toBe(1);
        expect(mockDb.notifikasi.createMany).toHaveBeenCalledTimes(1);
        const notifCall = mockDb.notifikasi.createMany.mock.calls[0][0];
        expect(notifCall.data[0].pesan).toContain("Catatan: Bawa laptop demo");
    });

    it("memblokir penjadwalan presentasi sebelum slot kelompok dikunci", async () => {
        const token = makeToken({ id_user: 2, role: "DOSEN" });
        mockDb.kelompok.findUnique.mockResolvedValueOnce({
            ...baseKelompok,
            kelas: { ...baseKelompok.kelas, statusSlotKelompok: "BUKA", deadlineKelompok: null }
        });
        const res = await request(app)
            .post("/api/presentasi")
            .set("Cookie", `token=${token}`)
            .send({ id_kelompok: 1, id_ruangan: 1, tanggal: "2026-10-20", jam_mulai: "09:00", jam_selesai: "10:30" });
        expect(res.status).toBe(409);
        expect(res.body.message).toContain("belum dikunci");
    });
});
