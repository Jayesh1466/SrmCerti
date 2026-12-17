import * as XLSX from "xlsx";
import { columnKey } from "@/lib/columns";
import { buildRowData } from "@/lib/rowData";
import type { UsedField } from "@/lib/details";

export type ParsedRow = Record<string, string>;

export interface ParsedSheet {
  headers: string[];
  rows: ParsedRow[];
}

export function parseSpreadsheet(buffer: Buffer): ParsedSheet {
  const wb = XLSX.read(buffer, { type: "buffer" });
  const sheetName = wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  const json: (string | number)[][] = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: "",
    blankrows: false,
  });
  if (json.length === 0) return { headers: [], rows: [] };

  // Skip columns without a heading, and number repeated headings ("Mark", "Mark 2") so none is lost.
  const columns: { header: string; index: number }[] = [];
  const usedKeys = new Set<string>();
  Array.from(json[0], (h) => String(h ?? "").trim()).forEach((raw, index) => {
    if (!raw) return;
    let header = raw;
    for (let n = 2; usedKeys.has(columnKey(header)); n++) header = `${raw} ${n}`;
    usedKeys.add(columnKey(header));
    columns.push({ header, index });
  });

  const rows: ParsedRow[] = json.slice(1).map((r) =>
    Object.fromEntries(columns.map(({ header, index }) => [header, r[index] !== undefined ? String(r[index]).trim() : ""]))
  );
  return { headers: columns.map((c) => c.header), rows };
}

export interface ValidationError {
  rowIndex: number;
  reason: string;
}

// A row is rejected only when a required detail is blank. Repeated values (including whole repeated
// rows) are allowed: every row gets its own certificate.
export function validateRows(
  rows: ParsedRow[],
  mapping: Record<string, string>, // field key -> sheet column
  fields: UsedField[]
): ValidationError[] {
  const required = fields.filter((f) => f.required);
  const errors: ValidationError[] = [];
  rows.forEach((row, rowIndex) => {
    const data = buildRowData(row, mapping);
    const missing = required.filter((f) => !data[f.key]?.trim());
    if (missing.length > 0) errors.push({ rowIndex, reason: `Missing ${missing.map((f) => f.label).join(", ")}` });
  });
  return errors;
}
