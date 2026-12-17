import { columnKey } from "@/lib/columns";
import type { ParsedRow } from "@/lib/excel";

// Build the placeholder data map for a single dataset row. Every sheet column is available under its
// own name; the mapping (field key -> sheet column, "" for none) overrides that where names differ.
export function buildRowData(row: ParsedRow, mapping: Record<string, string>): Record<string, string> {
  const data: Record<string, string> = {};
  for (const [header, value] of Object.entries(row)) data[columnKey(header)] = value;
  for (const [target, source] of Object.entries(mapping)) {
    if (source && row[source] !== undefined) data[target] = row[source];
    else if (!source) delete data[target];
  }
  // Always provide a date if the sheet doesn't
  if (!data.date) {
    data.date = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  }
  return data;
}
