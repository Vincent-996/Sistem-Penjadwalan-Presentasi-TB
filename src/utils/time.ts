import { Hari } from "../generated/prisma/enums.js";

export const JAM_BUKA = 7 * 60;
export const JAM_TUTUP = 20 * 60;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Ganti format HH:MM ke menit dari 00:00
export function keMenit(v: unknown): number | null {
    if (typeof v !== "string") return null;
    const m = /^([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(v.trim());
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
}

// Ganti format date ke menit dari 00:00 hari tertentu
export function bacaMenit(v: unknown): number {
    if (v instanceof Date) return v.getUTCHours() * 60 + v.getUTCMinutes();
    const [j, m] = String(v).split(":").map(Number);
    return j * 60 + m;
}

// Ganti menit sejak 00:00 menjadi HH:MM
export function keHHMM(menit: number): string {
    return String(Math.floor(menit / 60)).padStart(2, "0") + ":" + String(menit % 60).padStart(2, "0");
}

// Ganti menit sejak hari tertentu jadi date
export function keWaktu(menit: number): Date {
    return new Date(Date.UTC(1970, 0, 1, Math.floor(menit / 60), menit % 60));
}

// Ganti tanggal jadi date UTC jam 00:00
export function parseTanggalUTC(v: unknown): Date | null {
    if (v instanceof Date && !Number.isNaN(v.getTime())) {
        return new Date(Date.UTC(v.getUTCFullYear(), v.getUTCMonth(), v.getUTCDate()));
    }
    if (typeof v !== "string") return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.trim());
    if (!match) return null;
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return dt;
}

// format date menjadi YYYY:MM:DD
export function keTanggalISO(d: Date): string {
    return d.toISOString().slice(0, 10);
}

const HARI_BY_DAY: Record<number, Hari> = {
    1: Hari.SENIN,
    2: Hari.SELASA,
    3: Hari.RABU,
    4: Hari.KAMIS,
    5: Hari.JUMAT,
};

// Mapping date jadi hari
export function tanggalKeHari(d: Date): Hari | null {
    return HARI_BY_DAY[d.getUTCDay()] ?? null;
}

// Mengecek jika 2 range waktu berbeda saling tabrakan
export function waktuBentrok(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
    return aStart < bEnd && aEnd > bStart;
}
