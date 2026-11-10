import express from "express";
import { db } from "./config/db.js";
import cookieParser from "cookie-parser";

// Import semua router komponen modul
import { authRouter } from "./modules/auth/auth.js";
import { mkRouter } from "./modules/matakuliah/matakuliah.js";

export const app = express();

app.use(express.json());
app.use(express.static("public"));
app.use(cookieParser());

// Use semua router komponen modul
app.use("/api/auth", authRouter);
app.use("/api/matakuliah", mkRouter);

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
    res.status(500).json({ status: "error", message: "Internal Server Error" });
});

