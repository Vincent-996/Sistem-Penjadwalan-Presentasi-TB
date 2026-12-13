import "dotenv/config";
import { Router } from "express";
import multer from "multer";
import * as XLSX from "xlsx";
import { hash } from "bcryptjs";
import { authenticate, requireRole } from "../auth/middleware.js";
import { db } from "../../config/db.js";
import { withTx } from "../../config/tx.js";
import { Hari, JenisUjian, Role } from "../../generated/prisma/enums.js";
import { EMAIL_REGEX, JAM_BUKA, JAM_TUTUP, keMenit, keWaktu, parseTanggalUTC } from "../../utils/time.js";

export const importRouter = Router();

const MAX_FILE_BYTES = 10 * 1024 * 1024; // maks 10mb
const ALLOWED_EXT = /\.(xlsx|xls|csv)$/i;

// filter upload biar cuma nerima .xlsx, .xls, atau .csv
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FILE_BYTES },
    fileFilter: (_req, file, cb) => {
        if (!ALLOWED_EXT.test(file.originalname)) {
            cb(Object.assign(new Error("Format Tidak Sesuai: hanya file .xlsx, .xls, atau .csv yang diperbolehkan"), { status: 400 }));
            return;
        }
        cb(null, true);
    }
});

type Kategori = "dosen" | "mahasiswa" | "ruangan" | "matakuliah" | "kelas" | "jadwal" | "ujian";

interface TemplateDef {
    required: string[];
    optional: string[];
    contoh: string[];
    deskripsi: string;
}

// definisi kolom wajib/opsional & contoh isi per kategori import
const TEMPLATES: Record<Kategori, TemplateDef> = {
    dosen: {
        required: ["nama", "nip", "email"],
        optional: ["password"],
        contoh: ["Dr. Sinclair Giselle", "6767676767", "sinclairganteng@unpar.ac.id", "Dosen1234"],
        deskripsi: "NIP harus 10 digit angka, email unik, password opsional (default: Unpar + NIP)."
    },
    mahasiswa: {
        required: ["nama", "npm", "email"],
        optional: ["password"],
        contoh: ["Kenjo kennet", "6182401001", "kenjo@student.unpar.ac.id", "Mhs12345"],
        deskripsi: "NPM harus 10 digit angka, email unik, password opsional (default: NPM)."
    },
    ruangan: {
        required: ["nama_ruangan"],
        optional: ["kapasitas_ruangan"],
        contoh: ["R.9121", "40"],
        deskripsi: "nama_ruangan unik (maks 50 karakter), kapasitas_ruangan bilangan bulat > 0 (opsional)."
    },
    matakuliah: {
        required: ["kode_mk", "nama_mk", "sks"],
        optional: ["jumlah_kelas", "ruangan", "nip_dosen", "kuota"],
        contoh: ["AIF233102", "Rekayasa Perangkat Lunak", "3", "2", "R.9121;R.9122", "6767676767", "40"],
        deskripsi: "kode_mk maks 10 char, sks > 0. Opsional: jumlah_kelas (otomatis buat Kelas A, B, ...) dan ruangan (dipisah ';' atau ',')."
    },
    kelas: {
        required: ["kode_mk", "nama_kelas", "nip_dosen", "kuota"],
        optional: ["nama_ruangan"],
        contoh: ["AIF233102", "A", "6767676767", "40", "R.9121"],
        deskripsi: "kode_mk & nip_dosen harus sudah terdaftar; kuota > 0; nama_ruangan opsional."
    },
    jadwal: {
        required: ["kode_mk", "nama_kelas", "hari", "jam_mulai", "jam_selesai", "nama_ruangan"],
        optional: [],
        contoh: ["AIF233102", "A", "SENIN", "08:00", "10:00", "R.9121"],
        deskripsi: "hari: SENIN..JUMAT; jam format HH:MM dalam 07:00-20:00."
    },
    ujian: {
        required: ["kode_mk", "tanggal", "jam_mulai", "jam_selesai", "nama_ruangan"],
        optional: ["jenis"],
        contoh: ["AIF233102", "2026-10-20", "08:00", "10:00", "R.9121", "UTS"],
        deskripsi: "tanggal YYYY-MM-DD, jam HH:MM (07:00-20:00), jenis UTS atau UAS (default UTS)."
    }
};

function isKategori(v: string): v is Kategori {
    return Object.prototype.hasOwnProperty.call(TEMPLATES, v);
}

function normalizeHeader(h: unknown): string {
    return String(h ?? "").trim().toLowerCase().replace(/\s+/g, "_");
}

function formatCell(val: unknown): string {
    if (val == null) return "";
    if (val instanceof Date && !Number.isNaN(val.getTime())) {
        return val.toISOString().slice(0, 10);
    }
    return String(val).trim();
}

// baca sheet pertama Excel/CSV & normalkan nama headernya
function parseSpreadsheet(buffer: Buffer): { headers: string[]; rows: Record<string, string>[] } {
    const wb = XLSX.read(buffer, { type: "buffer", cellDates: true });
    const firstSheetName = wb.SheetNames[0];
    if (!firstSheetName) throw Object.assign(new Error("Format Tidak Sesuai: file tidak memiliki sheet"), { status: 400 });
    const sheet = wb.Sheets[firstSheetName];
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "" });
    const nonEmptyRows = aoa.filter((r) => Array.isArray(r) && r.some((cell) => formatCell(cell) !== ""));
    if (nonEmptyRows.length < 2) {
        throw Object.assign(new Error("Format Tidak Sesuai: file harus berisi header dan minimal 1 baris data"), { status: 400 });
    }

    const headers = nonEmptyRows[0].map(normalizeHeader);
    const rows: Record<string, string>[] = [];
    for (let i = 1; i < nonEmptyRows.length; i++) {
        const raw = nonEmptyRows[i];
        const obj: Record<string, string> = {};
        headers.forEach((h, idx) => {
            if (h) obj[h] = formatCell(raw[idx]);
        });
        rows.push(obj);
    }
    return { headers, rows };
}

importRouter.get("/templates", authenticate, requireRole("ADMIN"), (_req, res) => {
    res.status(200).json({ status: "success", data: TEMPLATES });
});

// download file template .xlsx atau .csv sesuai kategori
importRouter.get("/template/:kategori", authenticate, requireRole("ADMIN"), (req, res) => {
    const kategori = String(req.params.kategori).trim().toLowerCase();
    if (!isKategori(kategori)) {
        res.status(400).json({ status: "error", message: "kategori import tidak dikenal" });
        return;
    }

    const tpl = TEMPLATES[kategori];
    const cols = [...tpl.required, ...tpl.optional];
    const format = String(req.query.format ?? "xlsx").toLowerCase();

    if (format === "csv") {
        const csv = [cols.join(","), tpl.contoh.join(",")].join("\n");
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="template-${kategori}.csv"`);
        res.send(csv);
        return;
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([cols, tpl.contoh]);
    XLSX.utils.book_append_sheet(wb, ws, kategori);
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="template-${kategori}.xlsx"`);
    res.send(buf);
});

// proses upload & import massal dalam 1 transaksi (kalau ada error, semua rollback)
importRouter.post("/:kategori", authenticate, requireRole("ADMIN"), (req, res, next) => {
    upload.single("file")(req, res, (err: any) => {
        if (err) {
            const msg = err.code === "LIMIT_FILE_SIZE" ? "Ukuran file melebihi batas maksimal 10 MB" : (err.message || "Gagal membaca file unggahan");
            res.status(400).json({ status: "error", message: msg });
            return;
        }
        next();
    });
}, async (req, res) => {
    const kategori = String(req.params.kategori).trim().toLowerCase();
    if (!isKategori(kategori)) {
        res.status(400).json({ status: "error", message: "kategori import tidak dikenal" });
        return;
    }

    if (!req.file) {
        res.status(400).json({ status: "error", message: "file wajib diunggah" });
        return;
    }

    try {
        const { headers, rows } = parseSpreadsheet(req.file.buffer);
        const tpl = TEMPLATES[kategori];
        const missingCols = tpl.required.filter((col) => !headers.includes(col));
        if (missingCols.length > 0) {
            res.status(400).json({
                status: "error",
                message: `Format Tidak Sesuai. Kolom wajib tidak ditemukan: ${missingCols.join(", ")}`
            });
            return;
        }

        const errors: string[] = [];
        let inserted = 0;

        await withTx(async (tx) => {
            // import akun dosen/mahasiswa (password default: Unpar+NIP atau NPM)
            if (kategori === "dosen" || kategori === "mahasiswa") {
                const isDosen = kategori === "dosen";
                const idKey = isDosen ? "nip" : "npm";
                const seenEmail = new Set<string>();
                const seenId = new Set<string>();

                const prepared: { nama: string; idVal: string; email: string; password: string }[] = [];
                for (let idx = 0; idx < rows.length; idx++) {
                    const rowNum = idx + 2;
                    const r = rows[idx];
                    const nama = r.nama;
                    const idVal = r[idKey];
                    const email = r.email;
                    const password = r.password || (isDosen ? `Unpar${idVal}` : idVal);

                    if (!nama || !idVal || !email) { errors.push(`Baris ${rowNum}: nama, ${idKey.toUpperCase()}, dan email wajib diisi`); continue; }
                    if (!/^\d{10}$/.test(idVal)) { errors.push(`Baris ${rowNum}: ${idKey.toUpperCase()} harus 10 digit angka`); continue; }
                    if (!EMAIL_REGEX.test(email)) { errors.push(`Baris ${rowNum}: format email '${email}' tidak valid`); continue; }
                    if (password.length < 8) { errors.push(`Baris ${rowNum}: password minimal 8 karakter`); continue; }
                    if (seenEmail.has(email.toLowerCase())) { errors.push(`Baris ${rowNum}: email '${email}' duplikat di dalam file`); continue; }
                    if (seenId.has(idVal)) { errors.push(`Baris ${rowNum}: ${idKey.toUpperCase()} '${idVal}' duplikat di dalam file`); continue; }
                    seenEmail.add(email.toLowerCase());
                    seenId.add(idVal);
                    prepared.push({ nama, idVal, email, password });
                }

                if (errors.length === 0) {
                    const existingEmails = await tx.user.findMany({ where: { email: { in: prepared.map((p) => p.email) } }, select: { email: true } });
                    for (const u of existingEmails) errors.push(`Email '${u.email}' sudah terdaftar di database`);
                    if (isDosen) {
                        const existingNips = await tx.dosen.findMany({ where: { NIP: { in: prepared.map((p) => p.idVal) } }, select: { NIP: true } });
                        for (const d of existingNips) errors.push(`NIP '${d.NIP}' sudah terdaftar di database`);
                    } else {
                        const existingNpms = await tx.mahasiswa.findMany({ where: { NPM: { in: prepared.map((p) => p.idVal) } }, select: { NPM: true } });
                        for (const m of existingNpms) errors.push(`NPM '${m.NPM}' sudah terdaftar di database`);
                    }
                }

                if (errors.length > 0) throw Object.assign(new Error(errors.slice(0, 5).join("; ")), { status: 400, details: errors });

                for (const p of prepared) {
                    const password_hash = await hash(p.password, 10);
                    await tx.user.create({
                        data: {
                            email: p.email,
                            nama: p.nama,
                            password_hash,
                            role: isDosen ? Role.DOSEN : Role.MAHASISWA,
                            ...(isDosen ? { dosen: { create: { NIP: p.idVal } } } : { mahasiswa: { create: { NPM: p.idVal } } })
                        }
                    });
                    inserted++;
                }
            } else if (kategori === "ruangan") {
                const seen = new Set<string>();
                const prepared: { nama_ruangan: string; kapasitas_ruangan: number | null }[] = [];
                for (let idx = 0; idx < rows.length; idx++) {
                    const rowNum = idx + 2;
                    const r = rows[idx];
                    const nama_ruangan = r.nama_ruangan;
                    const kapStr = r.kapasitas_ruangan ?? "";
                    if (!nama_ruangan || nama_ruangan.length > 50) { errors.push(`Baris ${rowNum}: nama_ruangan wajib diisi (maks 50 karakter)`); continue; }
                    let kap: number | null = null;
                    if (kapStr !== "") {
                        const n = Number(kapStr);
                        if (!Number.isInteger(n) || n <= 0) { errors.push(`Baris ${rowNum}: kapasitas_ruangan harus bilangan bulat > 0`); continue; }
                        kap = n;
                    }
                    if (seen.has(nama_ruangan.toLowerCase())) { errors.push(`Baris ${rowNum}: nama_ruangan '${nama_ruangan}' duplikat di file`); continue; }
                    seen.add(nama_ruangan.toLowerCase());
                    prepared.push({ nama_ruangan, kapasitas_ruangan: kap });
                }

                if (errors.length === 0) {
                    const existing = await tx.ruangan.findMany({ where: { nama_ruangan: { in: prepared.map((p) => p.nama_ruangan) } }, select: { nama_ruangan: true } });
                    for (const ex of existing) errors.push(`Ruangan '${ex.nama_ruangan}' sudah terdaftar`);
                }
                if (errors.length > 0) throw Object.assign(new Error(errors.slice(0, 5).join("; ")), { status: 400, details: errors });

                for (const p of prepared) {
                    await tx.ruangan.create({ data: p });
                    inserted++;
                }
            // import matkul sekaligus auto-bikin tugas besar & kelas kalau jumlah_kelas diisi
            } else if (kategori === "matakuliah") {
                const periode = await tx.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } });
                const seen = new Set<string>();
                const prepared: {
                    kode_mk: string; nama_mk: string; sks: number;
                    jumlah_kelas: number; ruanganNames: string[]; nip_dosen: string; kuota: number;
                }[] = [];

                for (let idx = 0; idx < rows.length; idx++) {
                    const rowNum = idx + 2;
                    const r = rows[idx];
                    const kode_mk = r.kode_mk;
                    const nama_mk = r.nama_mk;
                    const sks = Number(r.sks);
                    const jumlah_kelas = r.jumlah_kelas ? Number(r.jumlah_kelas) : 0;
                    const ruanganRaw = r.ruangan || "";
                    const ruanganNames = ruanganRaw ? ruanganRaw.split(/[;,]/).map((s) => s.trim()).filter(Boolean) : [];
                    const nip_dosen = r.nip_dosen || "";
                    const kuota = r.kuota ? Number(r.kuota) : 40;

                    if (!kode_mk || kode_mk.length > 10) { errors.push(`Baris ${rowNum}: kode_mk wajib diisi (maks 10 karakter)`); continue; }
                    if (!nama_mk || nama_mk.length > 100) { errors.push(`Baris ${rowNum}: nama_mk wajib diisi (maks 100 karakter)`); continue; }
                    if (!Number.isInteger(sks) || sks <= 0) { errors.push(`Baris ${rowNum}: sks harus bilangan bulat > 0`); continue; }
                    if (r.jumlah_kelas && (!Number.isInteger(jumlah_kelas) || jumlah_kelas < 0 || jumlah_kelas > 26)) {
                        errors.push(`Baris ${rowNum}: jumlah_kelas harus bilangan bulat 0-26`); continue;
                    }
                    if (!Number.isInteger(kuota) || kuota <= 0) { errors.push(`Baris ${rowNum}: kuota harus > 0`); continue; }
                    if (seen.has(kode_mk)) { errors.push(`Baris ${rowNum}: kode_mk '${kode_mk}' duplikat di file`); continue; }
                    seen.add(kode_mk);
                    prepared.push({ kode_mk, nama_mk, sks, jumlah_kelas, ruanganNames, nip_dosen, kuota });
                }

                if (errors.length === 0) {
                    const existing = await tx.matakuliah.findMany({ where: { kode_mk: { in: prepared.map((p) => p.kode_mk) } }, select: { kode_mk: true } });
                    for (const ex of existing) errors.push(`Mata kuliah '${ex.kode_mk}' sudah terdaftar`);
                }
                if (errors.length > 0) throw Object.assign(new Error(errors.slice(0, 5).join("; ")), { status: 400, details: errors });

                const defaultDosen = await tx.dosen.findFirst({ orderBy: { id_user: "asc" }, select: { id_user: true, NIP: true } });
                for (const p of prepared) {
                    await tx.matakuliah.create({ data: { kode_mk: p.kode_mk, nama_mk: p.nama_mk, sks: p.sks } });
                    if (periode) {
                        await tx.tugasBesar.upsert({
                            where: { kode_mk_id_periode: { kode_mk: p.kode_mk, id_periode: periode.id_periode } },
                            update: {},
                            create: { kode_mk: p.kode_mk, id_periode: periode.id_periode, judul: `Tugas Besar ${p.nama_mk}` }
                        });
                    }
                    if (p.jumlah_kelas > 0) {
                        if (!periode) throw Object.assign(new Error("Belum ada periode akademik untuk membuat kelas"), { status: 409 });
                        let id_dosen = defaultDosen?.id_user;
                        if (p.nip_dosen) {
                            const d = await tx.dosen.findUnique({ where: { NIP: p.nip_dosen } });
                            if (!d) throw Object.assign(new Error(`NIP dosen '${p.nip_dosen}' untuk ${p.kode_mk} tidak terdaftar`), { status: 400 });
                            id_dosen = d.id_user;
                        }
                        if (!id_dosen) throw Object.assign(new Error("Belum ada dosen terdaftar untuk mengisi kelas"), { status: 409 });

                        for (let c = 0; c < p.jumlah_kelas; c++) {
                            const nama_kelas = String.fromCharCode(65 + c);
                            const roomName = p.ruanganNames[c] ?? p.ruanganNames[0];
                            let id_ruangan: number | null = null;
                            if (roomName) {
                                const ruang = await tx.ruangan.findUnique({ where: { nama_ruangan: roomName } });
                                if (!ruang) throw Object.assign(new Error(`Ruangan '${roomName}' untuk ${p.kode_mk} tidak terdaftar`), { status: 400 });
                                id_ruangan = ruang.id_ruangan;
                            }
                            await tx.kelas.create({
                                data: { kode_mk: p.kode_mk, id_periode: periode.id_periode, nama_kelas, kuota: p.kuota, id_dosen, id_ruangan }
                            });
                        }
                    }
                    inserted++;
                }
            // import kelas per periode aktif
            } else if (kategori === "kelas") {
                const periode = await tx.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } });
                if (!periode) throw Object.assign(new Error("Belum ada periode akademik"), { status: 409 });

                for (let idx = 0; idx < rows.length; idx++) {
                    const rowNum = idx + 2;
                    const r = rows[idx];
                    const kode_mk = r.kode_mk;
                    const nama_kelas = r.nama_kelas;
                    const nip_dosen = r.nip_dosen;
                    const kuota = Number(r.kuota);
                    const nama_ruangan = r.nama_ruangan || "";

                    if (!kode_mk || !nama_kelas || nama_kelas.length > 5 || !nip_dosen || !Number.isInteger(kuota) || kuota <= 0) {
                        errors.push(`Baris ${rowNum}: data kelas tidak valid`); continue;
                    }
                    const [mk, dosen] = await Promise.all([
                        tx.matakuliah.findUnique({ where: { kode_mk } }),
                        tx.dosen.findUnique({ where: { NIP: nip_dosen } })
                    ]);
                    if (!mk) { errors.push(`Baris ${rowNum}: kode_mk '${kode_mk}' tidak terdaftar`); continue; }
                    if (!dosen) { errors.push(`Baris ${rowNum}: NIP dosen '${nip_dosen}' tidak terdaftar`); continue; }

                    let id_ruangan: number | null = null;
                    if (nama_ruangan) {
                        const ruang = await tx.ruangan.findUnique({ where: { nama_ruangan } });
                        if (!ruang) { errors.push(`Baris ${rowNum}: ruangan '${nama_ruangan}' tidak terdaftar`); continue; }
                        id_ruangan = ruang.id_ruangan;
                    }
                    const dup = await tx.kelas.findUnique({
                        where: { kode_mk_id_periode_nama_kelas: { kode_mk, id_periode: periode.id_periode, nama_kelas } }
                    });
                    if (dup) { errors.push(`Baris ${rowNum}: kelas ${kode_mk} ${nama_kelas} sudah ada`); continue; }

                    await tx.kelas.create({
                        data: { kode_mk, id_periode: periode.id_periode, nama_kelas, kuota, id_dosen: dosen.id_user, id_ruangan }
                    });
                    inserted++;
                }
                if (errors.length > 0) throw Object.assign(new Error(errors.slice(0, 5).join("; ")), { status: 400, details: errors });
            // import jadwal kuliah mingguan
            } else if (kategori === "jadwal") {
                const periode = await tx.periodeAkademik.findFirst({ orderBy: { id_periode: "desc" } });
                if (!periode) throw Object.assign(new Error("Belum ada periode akademik"), { status: 409 });

                for (let idx = 0; idx < rows.length; idx++) {
                    const rowNum = idx + 2;
                    const r = rows[idx];
                    const kode_mk = r.kode_mk;
                    const nama_kelas = r.nama_kelas;
                    const hari = (r.hari || "").toUpperCase();
                    const mulai = keMenit(r.jam_mulai);
                    const selesai = keMenit(r.jam_selesai);
                    const nama_ruangan = r.nama_ruangan;

                    if (!(Object.values(Hari) as string[]).includes(hari)) { errors.push(`Baris ${rowNum}: hari '${r.hari}' tidak valid (SENIN-JUMAT)`); continue; }
                    if (mulai == null || selesai == null || mulai >= selesai || mulai < JAM_BUKA || selesai > JAM_TUTUP) {
                        errors.push(`Baris ${rowNum}: jam tidak valid (HH:MM dalam 07:00-20:00)`); continue;
                    }
                    const [kelas, ruang] = await Promise.all([
                        tx.kelas.findUnique({ where: { kode_mk_id_periode_nama_kelas: { kode_mk, id_periode: periode.id_periode, nama_kelas } } }),
                        tx.ruangan.findUnique({ where: { nama_ruangan } })
                    ]);
                    if (!kelas) { errors.push(`Baris ${rowNum}: kelas ${kode_mk} ${nama_kelas} tidak ditemukan`); continue; }
                    if (!ruang) { errors.push(`Baris ${rowNum}: ruangan '${nama_ruangan}' tidak terdaftar`); continue; }

                    await tx.jadwal.create({
                        data: { id_kelas: kelas.id_kelas, id_ruangan: ruang.id_ruangan, hari: hari as Hari, jam_mulai: keWaktu(mulai), jam_selesai: keWaktu(selesai) }
                    });
                    inserted++;
                }
                if (errors.length > 0) throw Object.assign(new Error(errors.slice(0, 5).join("; ")), { status: 400, details: errors });
            // import jadwal ujian UTS/UAS
            } else if (kategori === "ujian") {
                for (let idx = 0; idx < rows.length; idx++) {
                    const rowNum = idx + 2;
                    const r = rows[idx];
                    const kode_mk = r.kode_mk;
                    const jenis = (r.jenis || "UTS").toUpperCase();
                    const tanggal = parseTanggalUTC(r.tanggal);
                    const mulai = keMenit(r.jam_mulai);
                    const selesai = keMenit(r.jam_selesai);
                    const nama_ruangan = r.nama_ruangan;

                    if (!(Object.values(JenisUjian) as string[]).includes(jenis)) { errors.push(`Baris ${rowNum}: jenis harus UTS atau UAS`); continue; }
                    if (!tanggal) { errors.push(`Baris ${rowNum}: tanggal '${r.tanggal}' harus format YYYY-MM-DD`); continue; }
                    if (mulai == null || selesai == null || mulai >= selesai || mulai < JAM_BUKA || selesai > JAM_TUTUP) {
                        errors.push(`Baris ${rowNum}: jam tidak valid (HH:MM dalam 07:00-20:00)`); continue;
                    }
                    const [mk, ruang] = await Promise.all([
                        tx.matakuliah.findUnique({ where: { kode_mk } }),
                        tx.ruangan.findUnique({ where: { nama_ruangan } })
                    ]);
                    if (!mk) { errors.push(`Baris ${rowNum}: kode_mk '${kode_mk}' tidak terdaftar`); continue; }
                    if (!ruang) { errors.push(`Baris ${rowNum}: ruangan '${nama_ruangan}' tidak terdaftar`); continue; }

                    await tx.jadwalUjian.create({
                        data: { kode_mk, jenis: jenis as JenisUjian, tanggal, jam_mulai: keWaktu(mulai), jam_selesai: keWaktu(selesai), id_ruangan: ruang.id_ruangan }
                    });
                    inserted++;
                }
                if (errors.length > 0) throw Object.assign(new Error(errors.slice(0, 5).join("; ")), { status: 400, details: errors });
            }
        });

        res.status(201).json({
            status: "success",
            message: `Data berhasil diimpor (${inserted} baris)`,
            jumlah: inserted
        });
    } catch (e: any) {
        if (typeof e?.status === "number") {
            res.status(e.status).json({ status: "error", message: e.message, details: e.details });
            return;
        }
        if (e.code === "P2002") {
            res.status(409).json({ status: "error", message: "Format atau isi data mengandung duplikasi yang bentrok dengan database" });
            return;
        }
        res.status(400).json({ status: "error", message: "Format Tidak Sesuai: gagal memproses file impor" });
    }
});
