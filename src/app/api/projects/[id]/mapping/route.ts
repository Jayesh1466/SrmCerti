import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getTemplateUsedFields } from "@/lib/details";
import { validateRows, ParsedRow } from "@/lib/excel";

// body: { datasetId, mapping: { [field key]: "Sheet column" } }
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const { datasetId, mapping } = body;
  if (!datasetId || !mapping) {
    return NextResponse.json({ error: "Missing datasetId or mapping" }, { status: 400 });
  }

  const dataset = await prisma.studentDataset.findUnique({ where: { id: datasetId }, include: { project: { include: { template: true } } } });
  if (!dataset || dataset.projectId !== id) {
    return NextResponse.json({ error: "Dataset not found" }, { status: 404 });
  }

  const rows: ParsedRow[] = JSON.parse(dataset.rows);
  const errors = validateRows(rows, mapping, getTemplateUsedFields(dataset.project.template));

  await prisma.studentDataset.update({
    where: { id: datasetId },
    data: { errors: JSON.stringify(errors) },
  });

  await prisma.certificateProject.update({
    where: { id },
    data: {
      columnMapping: JSON.stringify(mapping),
      status: errors.length === 0 ? "ready" : "draft",
    },
  });

  return NextResponse.json({
    totalRows: rows.length,
    validRows: rows.length - errors.length,
    errorCount: errors.length,
    errors: errors.slice(0, 100),
  });
}
