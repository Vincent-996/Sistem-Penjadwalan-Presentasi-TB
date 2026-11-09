/*
  Warnings:

  - The primary key for the `User` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `id` on the `User` table. All the data in the column will be lost.
  - You are about to alter the column `email` on the `User` table. The data in that column could be lost. The data in that column will be cast from `Text` to `VarChar(100)`.
  - You are about to alter the column `nama` on the `User` table. The data in that column could be lost. The data in that column will be cast from `Text` to `VarChar(100)`.
  - Added the required column `password_hash` to the `User` table without a default value. This is not possible if the table is not empty.
  - Added the required column `role` to the `User` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'DOSEN', 'MAHASISWA');

-- CreateEnum
CREATE TYPE "Semester" AS ENUM ('GANJIL', 'GENAP');

-- CreateEnum
CREATE TYPE "notifType" AS ENUM ('WARNING', 'REMINDER', 'IMPORTANT');

-- CreateEnum
CREATE TYPE "Hari" AS ENUM ('SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU', 'MINGGU');

-- CreateEnum
CREATE TYPE "Slot" AS ENUM ('BUKA', 'TUTUP');

-- AlterTable
ALTER TABLE "User" DROP CONSTRAINT "User_pkey",
DROP COLUMN "id",
ADD COLUMN     "id_user" SERIAL NOT NULL,
ADD COLUMN     "password_hash" VARCHAR(100) NOT NULL,
ADD COLUMN     "role" "Role" NOT NULL,
ALTER COLUMN "email" SET DATA TYPE VARCHAR(100),
ALTER COLUMN "nama" SET DATA TYPE VARCHAR(100),
ADD CONSTRAINT "User_pkey" PRIMARY KEY ("id_user");

-- CreateTable
CREATE TABLE "Mahasiswa" (
    "id_user" INTEGER NOT NULL,
    "NPM" VARCHAR(10) NOT NULL,

    CONSTRAINT "Mahasiswa_pkey" PRIMARY KEY ("id_user")
);

-- CreateTable
CREATE TABLE "Dosen" (
    "id_user" INTEGER NOT NULL,
    "NIP" VARCHAR(10) NOT NULL,

    CONSTRAINT "Dosen_pkey" PRIMARY KEY ("id_user")
);

-- CreateTable
CREATE TABLE "Admin" (
    "id_user" INTEGER NOT NULL,

    CONSTRAINT "Admin_pkey" PRIMARY KEY ("id_user")
);

-- CreateTable
CREATE TABLE "Matakuliah" (
    "kode_mk" VARCHAR(10) NOT NULL,
    "nama_mk" VARCHAR(100) NOT NULL,
    "sks" INTEGER NOT NULL,

    CONSTRAINT "Matakuliah_pkey" PRIMARY KEY ("kode_mk")
);

-- CreateTable
CREATE TABLE "PeriodeAkademik" (
    "id_periode" SERIAL NOT NULL,
    "tahun_ajaran" VARCHAR(9) NOT NULL,
    "semester" "Semester" NOT NULL,

    CONSTRAINT "PeriodeAkademik_pkey" PRIMARY KEY ("id_periode")
);

-- CreateTable
CREATE TABLE "Ruangan" (
    "id_ruangan" SERIAL NOT NULL,
    "nama_ruangan" VARCHAR(50) NOT NULL,
    "kapasitas_ruangan" INTEGER NOT NULL,

    CONSTRAINT "Ruangan_pkey" PRIMARY KEY ("id_ruangan")
);

-- CreateTable
CREATE TABLE "JadwalPresentasi" (
    "id_jadwalP" SERIAL NOT NULL,
    "tanggal" DATE NOT NULL,
    "jam_mulai" TIME NOT NULL,
    "jam_selesai" TIME NOT NULL,
    "id_ruangan" INTEGER NOT NULL,

    CONSTRAINT "JadwalPresentasi_pkey" PRIMARY KEY ("id_jadwalP")
);

-- CreateTable
CREATE TABLE "Notifikasi" (
    "id_notifikasi" SERIAL NOT NULL,
    "status_dibaca" BOOLEAN NOT NULL DEFAULT false,
    "waktu_dibuat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pesan" VARCHAR(255) NOT NULL,
    "tipe_notifikasi" "notifType" NOT NULL,
    "judul" VARCHAR(50) NOT NULL,
    "id_mahasiswa" INTEGER NOT NULL,

    CONSTRAINT "Notifikasi_pkey" PRIMARY KEY ("id_notifikasi")
);

-- CreateTable
CREATE TABLE "Kelas" (
    "id_kelas" SERIAL NOT NULL,
    "kode_mk" VARCHAR(10) NOT NULL,
    "id_periode" INTEGER NOT NULL,
    "kuota" INTEGER NOT NULL,
    "id_dosen" INTEGER NOT NULL,
    "statusSlotKelompok" "Slot" NOT NULL DEFAULT 'TUTUP',
    "deadlineKelompok" TIMESTAMP(3),

    CONSTRAINT "Kelas_pkey" PRIMARY KEY ("id_kelas")
);

-- CreateTable
CREATE TABLE "AnggotaKelas" (
    "id_mahasiswa" INTEGER NOT NULL,
    "id_kelas" INTEGER NOT NULL,

    CONSTRAINT "AnggotaKelas_pkey" PRIMARY KEY ("id_mahasiswa","id_kelas")
);

-- CreateTable
CREATE TABLE "Kelompok" (
    "id_kelompok" SERIAL NOT NULL,
    "nama_kelompok" VARCHAR(50) NOT NULL,
    "id_kelas" INTEGER NOT NULL,
    "kuota_kelompok" INTEGER NOT NULL,
    "id_jadwalP" INTEGER,

    CONSTRAINT "Kelompok_pkey" PRIMARY KEY ("id_kelompok")
);

-- CreateTable
CREATE TABLE "AnggotaKelompok" (
    "id_mahasiswa" INTEGER NOT NULL,
    "id_kelompok" INTEGER NOT NULL,

    CONSTRAINT "AnggotaKelompok_pkey" PRIMARY KEY ("id_mahasiswa","id_kelompok")
);

-- CreateTable
CREATE TABLE "Jadwal" (
    "id_jadwal" SERIAL NOT NULL,
    "id_kelas" INTEGER NOT NULL,
    "id_ruangan" INTEGER NOT NULL,
    "hari" "Hari" NOT NULL,
    "jam_mulai" TIME NOT NULL,
    "jam_selesai" TIME NOT NULL,
    "tanggal" DATE NOT NULL,

    CONSTRAINT "Jadwal_pkey" PRIMARY KEY ("id_jadwal")
);

-- CreateIndex
CREATE UNIQUE INDEX "Mahasiswa_NPM_key" ON "Mahasiswa"("NPM");

-- CreateIndex
CREATE UNIQUE INDEX "Dosen_NIP_key" ON "Dosen"("NIP");

-- AddForeignKey
ALTER TABLE "Mahasiswa" ADD CONSTRAINT "Mahasiswa_id_user_fkey" FOREIGN KEY ("id_user") REFERENCES "User"("id_user") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Dosen" ADD CONSTRAINT "Dosen_id_user_fkey" FOREIGN KEY ("id_user") REFERENCES "User"("id_user") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Admin" ADD CONSTRAINT "Admin_id_user_fkey" FOREIGN KEY ("id_user") REFERENCES "User"("id_user") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JadwalPresentasi" ADD CONSTRAINT "JadwalPresentasi_id_ruangan_fkey" FOREIGN KEY ("id_ruangan") REFERENCES "Ruangan"("id_ruangan") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notifikasi" ADD CONSTRAINT "Notifikasi_id_mahasiswa_fkey" FOREIGN KEY ("id_mahasiswa") REFERENCES "Mahasiswa"("id_user") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kelas" ADD CONSTRAINT "Kelas_kode_mk_fkey" FOREIGN KEY ("kode_mk") REFERENCES "Matakuliah"("kode_mk") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kelas" ADD CONSTRAINT "Kelas_id_periode_fkey" FOREIGN KEY ("id_periode") REFERENCES "PeriodeAkademik"("id_periode") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kelas" ADD CONSTRAINT "Kelas_id_dosen_fkey" FOREIGN KEY ("id_dosen") REFERENCES "Dosen"("id_user") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnggotaKelas" ADD CONSTRAINT "AnggotaKelas_id_mahasiswa_fkey" FOREIGN KEY ("id_mahasiswa") REFERENCES "Mahasiswa"("id_user") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnggotaKelas" ADD CONSTRAINT "AnggotaKelas_id_kelas_fkey" FOREIGN KEY ("id_kelas") REFERENCES "Kelas"("id_kelas") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kelompok" ADD CONSTRAINT "Kelompok_id_kelas_fkey" FOREIGN KEY ("id_kelas") REFERENCES "Kelas"("id_kelas") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kelompok" ADD CONSTRAINT "Kelompok_id_jadwalP_fkey" FOREIGN KEY ("id_jadwalP") REFERENCES "JadwalPresentasi"("id_jadwalP") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnggotaKelompok" ADD CONSTRAINT "AnggotaKelompok_id_mahasiswa_fkey" FOREIGN KEY ("id_mahasiswa") REFERENCES "Mahasiswa"("id_user") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnggotaKelompok" ADD CONSTRAINT "AnggotaKelompok_id_kelompok_fkey" FOREIGN KEY ("id_kelompok") REFERENCES "Kelompok"("id_kelompok") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jadwal" ADD CONSTRAINT "Jadwal_id_kelas_fkey" FOREIGN KEY ("id_kelas") REFERENCES "Kelas"("id_kelas") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jadwal" ADD CONSTRAINT "Jadwal_id_ruangan_fkey" FOREIGN KEY ("id_ruangan") REFERENCES "Ruangan"("id_ruangan") ON DELETE RESTRICT ON UPDATE CASCADE;
