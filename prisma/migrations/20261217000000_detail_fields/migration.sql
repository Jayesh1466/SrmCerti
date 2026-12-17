-- Certificate details come from the sheet's own columns instead of a fixed name + registration number.
-- NULL means "saved before this change": the app falls back to the old columns, so nothing is rewritten here.
ALTER TABLE "Template" ADD COLUMN "detailFields" TEXT;
ALTER TABLE "Certificate" ADD COLUMN "details" TEXT;
ALTER TABLE "Certificate" ALTER COLUMN "studentName" SET DEFAULT '';
ALTER TABLE "Certificate" ALTER COLUMN "regNumber" SET DEFAULT '';
