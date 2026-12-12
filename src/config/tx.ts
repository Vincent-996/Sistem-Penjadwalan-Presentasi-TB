import { Prisma } from "../generated/prisma/client.js";
import { db } from "./db.js";

const MAKS_PERCOBAAN = 3; // retry attempt

// Transaksi yg sifatnya menulis dijadikan Serializable with retry untuk mencegah konflik race condition
export async function withTx<T>(callback: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let i = 1; ;i++) {
        try {
            return await db.$transaction(callback, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        } catch (e) {
            const conflict = e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034";
            if (!conflict || i >= MAKS_PERCOBAAN) throw e;
            
            await new Promise((retry) => setTimeout(retry, 50 * i + Math.random() * 50)); // random agar 2 request yg tabrakan retrynya di waktu yang berbeda
        }
    }
}