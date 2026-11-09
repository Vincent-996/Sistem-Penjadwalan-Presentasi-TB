import type { Request, Response, NextFunction } from "express";
import "dotenv/config"
import jwt from 'jsonwebtoken';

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
        const valid = jwt.verify(token, secret);
        (req as any).user = valid;
        next();
    } catch {
        res.status(401).json({ status: "error", message: "token tidak valid." });
    }
}

// Middleware pengecekan hak akses, sebelum mengakses sebuah endpoint
export function requireRole(...valid: string[]) {
    return (req: Request, res: Response, next: NextFunction) => {
        const user = (req as any).user;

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