import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { certificateDetails } from "@/lib/details";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ certificateId: string }> }) {
  const { certificateId } = await params;
  const cert = await prisma.certificate.findUnique({
    where: { certificateId },
    include: { project: true },
  });
  if (!cert || cert.status !== "generated") {
    return NextResponse.json({ valid: false }, { status: 404 });
  }
  return NextResponse.json({
    valid: true,
    certificateId: cert.certificateId,
    details: certificateDetails(cert),
    projectName: cert.project.name,
    issuedAt: cert.createdAt,
  });
}
