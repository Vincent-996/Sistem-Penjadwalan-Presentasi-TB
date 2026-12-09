import express from "express";
import { db } from "./config/db.js";
import cookieParser from "cookie-parser";

// Import semua router komponen modul
import { authRouter } from "./modules/auth/auth.js";
import { mkRouter } from "./modules/matakuliah/matakuliah.js";
import { userRouter } from "./modules/user/user.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.js";
import { ruanganRouter } from "./modules/ruangan/ruangan.js";
import { passwordGate } from "./modules/auth/middleware.js";
import { kelasRouter } from "./modules/kelas/kelas.js";
import { jadwalRouter } from "./modules/jadwal/jadwal.js";
import { kelompokRouter } from "./modules/kelompok/kelompok.js";
import { presentasiRouter } from "./modules/presentasi/presentasi.js";
import { notifikasiRouter } from "./modules/notifikasi/notifikasi.js";
import { akademikRouter } from "./modules/akademik/akademik.js";
import { importRouter } from "./modules/import/import.js";

export const app = express();

app.use(express.json());
app.use(express.static("public"));
app.use(cookieParser());

// Use semua router komponen modul
app.use("/api", passwordGate); // tutup semua akses kecuali pengecualian general untuk pengecekan password sudah diubah/belum
app.use("/api/auth", authRouter);
app.use("/api/matakuliah", mkRouter);
app.use("/api/user", userRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/ruangan", ruanganRouter);
app.use("/api/kelas", kelasRouter);
app.use("/api/jadwal", jadwalRouter);
app.use("/api/kelompok", kelompokRouter);
app.use("/api/presentasi", presentasiRouter);
app.use("/api/notifikasi", notifikasiRouter);
app.use("/api/akademik", akademikRouter);
app.use("/api/import", importRouter);

// Semua Routing
app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
});

app.get("/health/db", async (_req, res) => {
    try {
        await db.$queryRaw`SELECT 1`;
        res.json({ status: "ok", database: "connected" });
    } catch {
        res.status(500).json({ status: "error", database: "disconnected" });
    }
});



// Error handling 404 & 500
app.use((_req, res) => {
    res.status(404).json({ status: "error", message: "Not Found " });
});

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.log(err);
    const status = (err as any)?.status ?? 500;
    res.status(status).json({ status: "error", message: status === 500 ? "Internal Server Error" : "Request tidak valid" });
});

