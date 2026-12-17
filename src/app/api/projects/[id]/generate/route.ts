import { NextRequest, NextResponse, after } from "next/server";
import { prisma } from "@/lib/db";
import { generateCertificatePdf, certificateStoragePath, generateCertificateId } from "@/lib/pdf";
import { storage } from "@/lib/storage";
import { buildRowData } from "@/lib/rowData";
import { getDetailFields, getTemplateUsedFields, printedDetails } from "@/lib/details";
import { validateRows, type ParsedRow } from "@/lib/excel";

// Upper bound for a generation batch on Vercel (seconds).
export const maxDuration = 300;

async function runGeneration(jobId: string, projectId: string, verifyBaseUrl: string) {
  const project = await prisma.certificateProject.findUnique({
    where: { id: projectId },
    include: { template: true, datasets: true },
  });
  if (!project) return;

  const template = project.template;
  const dataset = project.datasets[project.datasets.length - 1];
  if (!dataset) {
    await prisma.generationJob.update({ where: { id: jobId }, data: { status: "failed" } });
    return;
  }

  const rows: ParsedRow[] = JSON.parse(dataset.rows);
  const mapping: Record<string, string> = JSON.parse(project.columnMapping || "{}");
  const usedFields = getTemplateUsedFields(template);
  const errorRowIndexes = new Set(validateRows(rows, mapping, usedFields).map((e) => e.rowIndex));

  const validRows = rows
    .map((row, idx) => ({ row, idx }))
    .filter(({ idx }) => !errorRowIndexes.has(idx));


  const templateConfig = {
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
    verifyBaseUrl,
  };

  let completed = 0;
  let failed = 0;

  // Render + upload one certificate; returns the row to insert (never throws).
  async function produce(row: ParsedRow) {
    const data = buildRowData(row, mapping);
    const details = JSON.stringify(printedDetails(usedFields, data));
    const certificateId = generateCertificateId();
    try {
      const pdfBuffer = await generateCertificatePdf({ ...templateConfig, data, certificateId });
      const { url } = await storage.saveAt(pdfBuffer, certificateStoragePath({ projectId, certificateId }), "application/pdf");
      return { ok: true, record: { certificateId, projectId, details, data: JSON.stringify(data), filePath: url, status: "generated" } };
    } catch (err) {
      return {
        ok: false,
        record: { certificateId, projectId, details, data: JSON.stringify({ ...data, error: String(err) }), status: "failed" },
      };
    }
  }

  // Certificates are independent, so render/upload several at once (uploads are network-bound and
  // overlap well), then write each batch's rows and the progress count in one go instead of per row.
  const CONCURRENCY = 8;
  for (let i = 0; i < validRows.length; i += CONCURRENCY) {
    const results = await Promise.all(validRows.slice(i, i + CONCURRENCY).map(({ row }) => produce(row)));
    await prisma.certificate.createMany({ data: results.map((r) => r.record) });
    completed += results.filter((r) => r.ok).length;
    failed += results.filter((r) => !r.ok).length;
    await prisma.generationJob.update({ where: { id: jobId }, data: { completed, failed } });
  }

  await prisma.generationJob.update({
    where: { id: jobId },
    data: { status: failed > 0 && completed === 0 ? "failed" : "completed" },
  });
  await prisma.certificateProject.update({
    where: { id: projectId },
    data: { status: "completed" },
  });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = await prisma.certificateProject.findUnique({
    where: { id },
    include: { template: true, datasets: true },
  });
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const dataset = project.datasets[project.datasets.length - 1];
  if (!dataset) return NextResponse.json({ error: "No dataset uploaded" }, { status: 400 });

  const rows: ParsedRow[] = JSON.parse(dataset.rows);
  // Checked again here rather than read from the last validation, as the template may have changed since.
  const mapping: Record<string, string> = JSON.parse(project.columnMapping || "{}");
  const invalidRows = validateRows(rows, mapping, getTemplateUsedFields(project.template)).length;
  if (invalidRows === rows.length) {
    return NextResponse.json({ error: "No rows to generate: every row is missing a required detail" }, { status: 400 });
  }
  const total = rows.length - invalidRows;

  // clear previous certificates for a clean regeneration run
  const previous = await prisma.certificate.findMany({ where: { projectId: id }, select: { filePath: true } });
  const previousFiles = [...new Set(previous.map((c) => c.filePath).filter((f): f is string => !!f))];
  await prisma.certificate.deleteMany({ where: { projectId: id } });

  const job = await prisma.generationJob.create({
    data: { projectId: id, total, completed: 0, failed: 0, status: "running" },
  });

  await prisma.certificateProject.update({ where: { id }, data: { status: "generating" } });

  const origin = req.nextUrl.origin;

  // Runs after the response is sent; after() keeps a serverless function alive until it finishes
  // (bounded by maxDuration). The client polls GET /api/projects/[id]/jobs/[jobId] for progress.
  after(async () => {
    await runGeneration(job.id, id, origin).catch(async (err) => {
      console.error("Generation failed", err);
      await prisma.generationJob.update({ where: { id: job.id }, data: { status: "failed" } });
    });
    // New files never reuse an old path, so the previous run's PDFs have to be removed explicitly.
    await Promise.all(previousFiles.map((f) => storage.remove(f)));
  });

  return NextResponse.json({ jobId: job.id, total });
}
