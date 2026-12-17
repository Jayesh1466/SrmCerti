// Matching between spreadsheet column names and {{placeholders}}. Safe to import in client components.

// "Reg No", "reg-no" and "reg_no" all refer to the same column.
export function columnKey(name: string): string {
  const key = name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "_").replace(/^_+|_+$/g, "");
  return key || name.trim();
}

// "registration_number" -> "Registration Number"; names already written for people are left as they are.
export function columnLabel(name: string): string {
  if (!/^[a-z0-9_]+$/.test(name)) return name;
  return name.split("_").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ") || name;
}

// Templates made before details came from the sheet use these two fixed keys, so guess their column.
const LEGACY_VARIANTS: Record<string, string[]> = {
  student_name: ["name", "student name", "studentname", "full name", "fullname", "participant name", "participant", "candidate name"],
  registration_number: [
    "registration number", "registration no", "reg no", "reg number", "regnum", "roll number", "roll no",
    "enrollment number", "enrollment no", "id", "student id", "regno",
  ],
};

// The sheet column to use for a certificate field by default, or "" if none fits.
export function defaultColumn(key: string, headers: string[]): string {
  const exact = headers.find((h) => columnKey(h) === key);
  if (exact) return exact;
  const variants = LEGACY_VARIANTS[key] ?? [];
  const normalized = headers.map((raw) => ({ raw, norm: columnKey(raw).replace(/_/g, " ") }));
  for (const v of variants) {
    const hit = normalized.find((h) => h.norm === v);
    if (hit) return hit.raw;
  }
  for (const v of variants) {
    // Whole words only, so "id" doesn't match "Candidate".
    const hit = normalized.find((h) => ` ${h.norm} `.includes(` ${v} `));
    if (hit) return hit.raw;
  }
  return "";
}
