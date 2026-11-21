-- CreateEnum
CREATE TYPE "JenisUjian" AS ENUM ('UTS', 'UAS');

-- CreateEnum
CREATE TYPE "JenisKegiatan" AS ENUM ('AMBIL_ALIH_KELAS', 'NGAWAS_UJIAN');

-- DropForeignKey
ALTER TABLE "Admin" DROP CONSTRAINT "Admin_id_user_fkey";

-- DropForeignKey
ALTER TABLE "AnggotaKelas" DROP CONSTRAINT "AnggotaKelas_id_kelas_fkey";

-- DropForeignKey
ALTER TABLE "AnggotaKelas" DROP CONSTRAINT "AnggotaKelas_id_mahasiswa_fkey";

-- DropForeignKey
ALTER TABLE "AnggotaKelompok" DROP CONSTRAINT "AnggotaKelompok_id_kelompok_fkey";

-- DropForeignKey
ALTER TABLE "AnggotaKelompok" DROP CONSTRAINT "AnggotaKelompok_id_mahasiswa_fkey";

-- DropForeignKey
ALTER TABLE "Dosen" DROP CONSTRAINT "Dosen_id_user_fkey";

-- DropForeignKey
ALTER TABLE "Jadwal" DROP CONSTRAINT "Jadwal_id_kelas_fkey";

-- DropForeignKey
ALTER TABLE "Kelas" DROP CONSTRAINT "Kelas_kode_mk_fkey";

-- DropForeignKey
ALTER TABLE "Kelompok" DROP CONSTRAINT "Kelompok_id_kelas_fkey";

-- DropForeignKey
ALTER TABLE "Mahasiswa" DROP CONSTRAINT "Mahasiswa_id_user_fkey";

-- DropForeignKey
ALTER TABLE "Notifikasi" DROP CONSTRAINT "Notifikasi_id_mahasiswa_fkey";

-- AlterTable
ALTER TABLE "AnggotaKelompok" ADD COLUMN     "id_kelas" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "Jadwal" DROP COLUMN "tanggal";

-- AlterTable
ALTER TABLE "JadwalPresentasi" ADD COLUMN     "catatan" VARCHAR(255);

-- AlterTable
ALTER TABLE "Kelas" ADD COLUMN     "id_ruangan" INTEGER,
ADD COLUMN     "nama_kelas" VARCHAR(5) NOT NULL;

-- AlterTable
ALTER TABLE "Matakuliah" ALTER COLUMN "sks" DROP NOT NULL;

-- AlterTable
ALTER TABLE "PeriodeAkademik" ADD COLUMN     "tgl_mulai_uts" DATE,
ADD COLUMN     "tgl_selesai_uas" DATE;

-- AlterTable
ALTER TABLE "Ruangan" ALTER COLUMN "kapasitas_ruangan" DROP NOT NULL;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "perlu_ganti_password" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "waktu_dibuat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "password_hash" DROP NOT NULL;

-- CreateTable
CREATE TABLE "JadwalUjian" (
    "id_jadwal_ujian" SERIAL NOT NULL,
    "kode_mk" VARCHAR(10) NOT NULL,
    "jenis" "JenisUjian" NOT NULL,
    "tanggal" DATE NOT NULL,
    "jam_mulai" TIME NOT NULL,
    "jam_selesai" TIME NOT NULL,
    "id_ruangan" INTEGER NOT NULL,

    CONSTRAINT "JadwalUjian_pkey" PRIMARY KEY ("id_jadwal_ujian")
);

-- CreateTable
CREATE TABLE "KegiatanKhusus" (
    "id_kegiatan" SERIAL NOT NULL,
    "id_dosen" INTEGER NOT NULL,
    "jenis" "JenisKegiatan" NOT NULL,
    "tanggal" DATE NOT NULL,
    "jam_mulai" TIME NOT NULL,
    "jam_selesai" TIME NOT NULL,
    "id_kelas" INTEGER,
    "id_jadwal" INTEGER,
    "id_jadwal_ujian" INTEGER,

    CONSTRAINT "KegiatanKhusus_pkey" PRIMARY KEY ("id_kegiatan")
);

-- CreateTable
CREATE TABLE "TugasBesar" (
    "id_tugas_besar" SERIAL NOT NULL,
    "kode_mk" VARCHAR(10) NOT NULL,
    "id_periode" INTEGER NOT NULL,
    "judul" VARCHAR(120),

    CONSTRAINT "TugasBesar_pkey" PRIMARY KEY ("id_tugas_besar")
);

-- CreateIndex
CREATE INDEX "JadwalUjian_tanggal_idx" ON "JadwalUjian"("tanggal");

-- CreateIndex
CREATE UNIQUE INDEX "JadwalUjian_kode_mk_jenis_tanggal_jam_mulai_key" ON "JadwalUjian"("kode_mk", "jenis", "tanggal", "jam_mulai");

-- CreateIndex
CREATE INDEX "KegiatanKhusus_id_dosen_tanggal_idx" ON "KegiatanKhusus"("id_dosen", "tanggal");

-- CreateIndex
CREATE UNIQUE INDEX "TugasBesar_kode_mk_id_periode_key" ON "TugasBesar"("kode_mk", "id_periode");

-- CreateIndex
CREATE UNIQUE INDEX "AnggotaKelompok_id_mahasiswa_id_kelas_key" ON "AnggotaKelompok"("id_mahasiswa", "id_kelas");

-- CreateIndex
CREATE INDEX "Jadwal_id_kelas_idx" ON "Jadwal"("id_kelas");

-- CreateIndex
CREATE INDEX "Jadwal_hari_jam_mulai_idx" ON "Jadwal"("hari", "jam_mulai");

-- CreateIndex
CREATE INDEX "Jadwal_id_ruangan_idx" ON "Jadwal"("id_ruangan");

-- CreateIndex
CREATE INDEX "JadwalPresentasi_tanggal_idx" ON "JadwalPresentasi"("tanggal");

-- CreateIndex
CREATE INDEX "JadwalPresentasi_id_ruangan_tanggal_idx" ON "JadwalPresentasi"("id_ruangan", "tanggal");

-- CreateIndex
CREATE INDEX "Kelas_id_dosen_idx" ON "Kelas"("id_dosen");

-- CreateIndex
CREATE INDEX "Kelas_id_periode_idx" ON "Kelas"("id_periode");

-- CreateIndex
CREATE UNIQUE INDEX "Kelas_kode_mk_id_periode_nama_kelas_key" ON "Kelas"("kode_mk", "id_periode", "nama_kelas");

-- CreateIndex
CREATE UNIQUE INDEX "Kelompok_id_kelas_nama_kelompok_key" ON "Kelompok"("id_kelas", "nama_kelompok");

-- CreateIndex
CREATE INDEX "Notifikasi_id_mahasiswa_status_dibaca_idx" ON "Notifikasi"("id_mahasiswa", "status_dibaca");

-- CreateIndex
CREATE INDEX "Notifikasi_waktu_dibuat_idx" ON "Notifikasi"("waktu_dibuat");

-- CreateIndex
CREATE UNIQUE INDEX "PeriodeAkademik_tahun_ajaran_semester_key" ON "PeriodeAkademik"("tahun_ajaran", "semester");

-- CreateIndex
CREATE UNIQUE INDEX "Ruangan_nama_ruangan_key" ON "Ruangan"("nama_ruangan");

-- AddForeignKey
ALTER TABLE "Mahasiswa" ADD CONSTRAINT "Mahasiswa_id_user_fkey" FOREIGN KEY ("id_user") REFERENCES "User"("id_user") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Dosen" ADD CONSTRAINT "Dosen_id_user_fkey" FOREIGN KEY ("id_user") REFERENCES "User"("id_user") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Admin" ADD CONSTRAINT "Admin_id_user_fkey" FOREIGN KEY ("id_user") REFERENCES "User"("id_user") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JadwalUjian" ADD CONSTRAINT "JadwalUjian_kode_mk_fkey" FOREIGN KEY ("kode_mk") REFERENCES "Matakuliah"("kode_mk") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JadwalUjian" ADD CONSTRAINT "JadwalUjian_id_ruangan_fkey" FOREIGN KEY ("id_ruangan") REFERENCES "Ruangan"("id_ruangan") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notifikasi" ADD CONSTRAINT "Notifikasi_id_mahasiswa_fkey" FOREIGN KEY ("id_mahasiswa") REFERENCES "Mahasiswa"("id_user") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kelas" ADD CONSTRAINT "Kelas_kode_mk_fkey" FOREIGN KEY ("kode_mk") REFERENCES "Matakuliah"("kode_mk") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kelas" ADD CONSTRAINT "Kelas_id_ruangan_fkey" FOREIGN KEY ("id_ruangan") REFERENCES "Ruangan"("id_ruangan") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnggotaKelas" ADD CONSTRAINT "AnggotaKelas_id_mahasiswa_fkey" FOREIGN KEY ("id_mahasiswa") REFERENCES "Mahasiswa"("id_user") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnggotaKelas" ADD CONSTRAINT "AnggotaKelas_id_kelas_fkey" FOREIGN KEY ("id_kelas") REFERENCES "Kelas"("id_kelas") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kelompok" ADD CONSTRAINT "Kelompok_id_kelas_fkey" FOREIGN KEY ("id_kelas") REFERENCES "Kelas"("id_kelas") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnggotaKelompok" ADD CONSTRAINT "AnggotaKelompok_id_mahasiswa_fkey" FOREIGN KEY ("id_mahasiswa") REFERENCES "Mahasiswa"("id_user") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnggotaKelompok" ADD CONSTRAINT "AnggotaKelompok_id_kelompok_fkey" FOREIGN KEY ("id_kelompok") REFERENCES "Kelompok"("id_kelompok") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnggotaKelompok" ADD CONSTRAINT "AnggotaKelompok_id_kelas_fkey" FOREIGN KEY ("id_kelas") REFERENCES "Kelas"("id_kelas") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jadwal" ADD CONSTRAINT "Jadwal_id_kelas_fkey" FOREIGN KEY ("id_kelas") REFERENCES "Kelas"("id_kelas") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KegiatanKhusus" ADD CONSTRAINT "KegiatanKhusus_id_dosen_fkey" FOREIGN KEY ("id_dosen") REFERENCES "Dosen"("id_user") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KegiatanKhusus" ADD CONSTRAINT "KegiatanKhusus_id_kelas_fkey" FOREIGN KEY ("id_kelas") REFERENCES "Kelas"("id_kelas") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KegiatanKhusus" ADD CONSTRAINT "KegiatanKhusus_id_jadwal_fkey" FOREIGN KEY ("id_jadwal") REFERENCES "Jadwal"("id_jadwal") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KegiatanKhusus" ADD CONSTRAINT "KegiatanKhusus_id_jadwal_ujian_fkey" FOREIGN KEY ("id_jadwal_ujian") REFERENCES "JadwalUjian"("id_jadwal_ujian") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TugasBesar" ADD CONSTRAINT "TugasBesar_kode_mk_fkey" FOREIGN KEY ("kode_mk") REFERENCES "Matakuliah"("kode_mk") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TugasBesar" ADD CONSTRAINT "TugasBesar_id_periode_fkey" FOREIGN KEY ("id_periode") REFERENCES "PeriodeAkademik"("id_periode") ON DELETE CASCADE ON UPDATE CASCADE;

