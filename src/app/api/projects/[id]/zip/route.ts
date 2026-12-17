import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ZipArchive } from "archiver";
import { readStoredFile } from "@/lib/storage";
import { PassThrough } from "stream";
import { certificateFilename } from "@/lib/pdf";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = await prisma.certificateProject.findUnique({ where: { id } });
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const certificates = await prisma.certificate.findMany({
    where: { projectId: id, status: "generated" },
  });
  if (certificates.length === 0) {
    return NextResponse.json({ error: "No generated certificates to download" }, { status: 400 });
  }

  const archive = new ZipArchive({ zlib: { level: 9 } });
  const passthrough = new PassThrough();
  archive.pipe(passthrough);

  // Registration numbers can repeat, so number repeated names (RA1.pdf, RA1_2.pdf, ...).
  // Compared in lower case because Windows and macOS treat names differing only by case as the same file.
  const usedNames = new Set<string>();
  function uniqueName(filename: string) {
    const base = filename.replace(/\.pdf$/, "");
    let name = filename;
    for (let n = 2; usedNames.has(name.toLowerCase()); n++) name = `${base}_${n}.pdf`;
    usedNames.add(name.toLowerCase());
    return name;
  }

  (async () => {
    for (const cert of certificates) {
      if (!cert.filePath) continue;
      try {
        const buf = await readStoredFile(cert.filePath);
        archive.append(buf, { name: uniqueName(certificateFilename(cert)) });
      } catch {
        // skip unreadable file
      }
    }
    archive.finalize();
  })();

  const safeName = project.name.replace(/[^a-zA-Z0-9-_]/g, "_") || "certificates";

  // Convert Node PassThrough stream to a web ReadableStream for NextResponse
  const webStream = new ReadableStream({
    start(controller) {
      passthrough.on("data", (chunk) => controller.enqueue(chunk));
      passthrough.on("end", () => controller.close());
      passthrough.on("error", (err) => controller.error(err));
    },
  });

  return new NextResponse(webStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${safeName}.zip"`,
    },
  });
}
