/*
  Warnings:

  - You are about to drop the column `tgl_mulai_uts` on the `PeriodeAkademik` table. All the data in the column will be lost.
  - You are about to drop the column `tgl_selesai_uas` on the `PeriodeAkademik` table. All the data in the column will be lost.
  - Made the column `sks` on table `Matakuliah` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "Matakuliah" ALTER COLUMN "sks" SET NOT NULL;

-- AlterTable
ALTER TABLE "PeriodeAkademik" DROP COLUMN "tgl_mulai_uts",
DROP COLUMN "tgl_selesai_uas";
