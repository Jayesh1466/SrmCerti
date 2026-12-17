import { NextRequest, NextResponse } from "next/server";
import { parseSpreadsheet } from "@/lib/excel";

// Reads a sheet's column names, so a template can be designed around them. Stores nothing.
export async function POST(req: NextRequest) {
  const form = await req.formData();
  const file = form.get("file") as File | null;
  if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });
  try {
    const { headers } = parseSpreadsheet(Buffer.from(await file.arrayBuffer()));
    if (headers.length === 0) throw new Error("No columns");
    return NextResponse.json({ headers });
  } catch {
    return NextResponse.json({ error: "Could not read any columns from this file" }, { status: 400 });
  }
}
