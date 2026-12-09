import type { Request, Response, NextFunction } from "express";
import "dotenv/config"
import jwt from 'jsonwebtoken';
import { Role } from "../../generated/prisma/enums.js";
import { db } from "../../config/db.js";

const GENERAL = ["/auth/login", "/auth/logout", "/auth/me", "/auth/change-password"];
const PILIH_KELAS: readonly string[] = ["/kelas/tersedia", "/kelas/saya"];

// Simpan token yang sudah logout / invalid sebelum expired
const revokedTokens = new Map<string, number>();

export function revokeToken(token: string | undefined, secret: string | undefined) {
    if (!token) return;
    let expMs = Date.now() + 24 * 60 * 60 * 1000;
    if (secret) {
        const decoded = jwt.decode(token);
        if (decoded && typeof decoded === "object" && typeof decoded.exp === "number") {
            expMs = decoded.exp * 1000;
        }
    }
    revokedTokens.set(token, expMs);
    const now = Date.now();
    for (const [t, exp] of revokedTokens) {
        if (exp <= now) revokedTokens.delete(t);
    }
}

// Mengecek apakah role yang dicek lewat jwt itu merupakan role yang valid
function isRole(v: unknown): v is Role {
    return typeof v === "string" && (Object.values(Role) as string[]).includes(v);
}

// Auth middleware untuk bridging dari login request ke handler setelah sukses
export function authenticate(req: Request, res: Response, next: NextFunction) {
    const token = req.cookies.token;
    const secret = process.env.JWT_SECRET;

    if (!token) {
        res.status(401).json({ status: "error", message: "token tidak ada" });
        return;
    }

    if (!secret) {
        res.status(500).json({ status: "error", message: "secret belum di konfigurasi" });
        return;
    }

    const revokedExp = revokedTokens.get(token);
    if (revokedExp && revokedExp > Date.now()) {
        res.status(401).json({ status: "error", message: "session sudah tidak berlaku" });
        return;
    }

    try {
        const payload = jwt.verify(token, secret);
        if (typeof payload === "string" || typeof payload.id_user !== "number" || !isRole(payload.role)) throw new Error("payload tidak sah");
        req.user = { id_user: payload.id_user, role: payload.role };
    } catch {
        res.status(401).json({ status: "error", message: "token tidak valid." });
        return;
    }

    next();
}

// Middleware pengecekan hak akses, sebelum mengakses sebuah endpoint
export function requireRole(...valid: string[]) {
    return (req: Request, res: Response, next: NextFunction) => {
        const user = req.user;

        // Handling jika user tidak ada, atau tidak lengkap dari hasil authentication
        if (!user || !user.role) {
            res.status(401).json({ status: "error", message: "authentication belum dijalankan." });
            return;
        }

        // Handling hak akses
        if (!valid.includes(user.role)) {
            res.status(403).json({ status: "forbidden", message: "user tidak berhak mengakses." });
            return;
        }

        next();
    }
}

// Helper untuk mengecek user setiap kali ada request
export function currentUser(req: Request) {
    if (!req.user) throw Object.assign(new Error("belum terautentikasi"), { status: 401 });
    return req.user;
}

// Helper sebagai gerbang selama ganti_password masih true, kecuali untuk request general
export function passwordGate(req: Request, res: Response, next: NextFunction) {
    if (GENERAL.includes(req.path)) {
        next();
        return;
    }

    authenticate(req, res, async () => {
        try {
            const acc = await db.user.findUnique({
                where: { id_user: currentUser(req).id_user },
                select: {
                    perlu_ganti_password: true,
                    role: true,
                    mahasiswa: { select: { sudah_pilih_kelas: true } }
                }
            });

            if (!acc) {
                res.status(401).json({ status: "error", message: "akun tidak ditemukan" });
                return;
            }

            if (acc.perlu_ganti_password) {
                res.status(403).json({ status: "error", message: "ganti password terlebih dahulu" });
                return;
            }

            if (acc.role === "MAHASISWA" && acc.mahasiswa && !acc.mahasiswa.sudah_pilih_kelas && !PILIH_KELAS.includes(req.path)) {
                res.status(403).json({ status: "forbidden", alasan: "pilih_kelas", message: "lengkapi kelas yang ditempuh terlebih dahulu" });
                return;
            }

            next();
        } catch (e) {
            next(e);
        }
    });
}