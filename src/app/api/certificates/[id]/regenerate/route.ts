import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generateCertificatePdf, certificateStoragePath, generateCertificateId } from "@/lib/pdf";
import { getDetailFields, getTemplateUsedFields, printedDetails } from "@/lib/details";
import { storage } from "@/lib/storage";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cert = await prisma.certificate.findUnique({
    where: { id },
    include: { project: { include: { template: true } } },
  });
  if (!cert) return NextResponse.json({ error: "Certificate not found" }, { status: 404 });

  const template = cert.project.template;
  const data = JSON.parse(cert.data || "{}");
  const certificateId = cert.certificateId || generateCertificateId();

  // Certificates keep the sheet values they were generated from, so a column that was renamed or
  // added to the template since may be missing. Don't replace a good PDF with a blank one.
  const usedFields = getTemplateUsedFields(template);
  const missing = usedFields.filter((f) => f.required && !data[f.key]?.trim());
  if (missing.length > 0) {
    return NextResponse.json(
      { error: `This certificate has no ${missing.map((f) => f.label).join(", ")}. Upload the sheet and generate again.` },
      { status: 400 }
    );
  }

  try {
    const pdfBuffer = await generateCertificatePdf({
      backgroundUrl: template.backgroundPath,
      pageWidth: template.width,
      pageHeight: template.height,
      logos: JSON.parse(template.logos),
      seals: JSON.parse(template.seals),
      signatures: JSON.parse(template.signatures),
      detailFields: getDetailFields(template),
      textBlocks: JSON.parse(template.textBlocks),
      watermark: JSON.parse(template.watermark),
      qrConfig: JSON.parse(template.qrConfig),
      data,
      certificateId,
      verifyBaseUrl: req.nextUrl.origin,
    });

    const { url: publicPath } = await storage.saveAt(pdfBuffer, certificateStoragePath({ projectId: cert.projectId, certificateId }), "application/pdf");

    const updated = await prisma.certificate.update({
      where: { id },
      data: { filePath: publicPath, status: "generated", details: JSON.stringify(printedDetails(usedFields, data)) },
    });
    // Certificates made before files were named by certificate ID move to a new path; drop the old file.
    if (cert.filePath && cert.filePath !== publicPath) await storage.remove(cert.filePath);
    return NextResponse.json(updated);
  } catch (err) {
    await prisma.certificate.update({ where: { id }, data: { status: "failed" } });
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
