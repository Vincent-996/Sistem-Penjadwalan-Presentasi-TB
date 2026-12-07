/*
  Warnings:

  - The values [SABTU,MINGGU] on the enum `Hari` will be removed. If these variants are still used in the database, this will fail.
  - Added the required column `tgl_mulai_uts` to the `PeriodeAkademik` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tgl_selesai_uas` to the `PeriodeAkademik` table without a default value. This is not possible if the table is not empty.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "Hari_new" AS ENUM ('SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT');
ALTER TABLE "Jadwal" ALTER COLUMN "hari" TYPE "Hari_new" USING ("hari"::text::"Hari_new");
ALTER TYPE "Hari" RENAME TO "Hari_old";
ALTER TYPE "Hari_new" RENAME TO "Hari";
DROP TYPE "public"."Hari_old";
COMMIT;

-- AlterTable
ALTER TABLE "Kelas" ALTER COLUMN "statusSlotKelompok" SET DEFAULT 'BUKA';

-- AlterTable
ALTER TABLE "PeriodeAkademik" ADD COLUMN     "tgl_mulai_uts" DATE NOT NULL,
ADD COLUMN     "tgl_selesai_uas" DATE NOT NULL;

-- CreateTable
CREATE TABLE "HariLibur" (
    "tanggal" DATE NOT NULL,
    "keterangan" VARCHAR(100) NOT NULL,

    CONSTRAINT "HariLibur_pkey" PRIMARY KEY ("tanggal")
);
