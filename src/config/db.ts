import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL not set in .env")

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const adapter = new PrismaPg({ connectionString });

/* 
Semua akses data akan melalui PrismaClient yang memanfaatkan repository pattern
agar tidak ada query SQL yang dilakukan di layer business logic. Hanya ada 1
PrismaClient yang digunakan oleh seluruh pengaksesan dengan memanfaatkan singleton pattern
*/
export const db = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = db;
}