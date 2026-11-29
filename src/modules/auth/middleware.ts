import type { Request, Response, NextFunction } from "express";
import "dotenv/config"
import jwt from 'jsonwebtoken';
import { Role } from "../../generated/prisma/enums.js";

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
            res.status(403).json({ status: "forbidden", message: "user tidak berhak mengakses."});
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