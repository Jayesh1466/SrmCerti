import { columnKey, columnLabel } from "@/lib/columns";
import { placeholderNames } from "@/lib/placeholders";
import type { DetailField, TextBlock, TextFieldConfig } from "@/lib/types";

export interface CertificateDetail {
  label: string;
  value: string;
}

// A value the certificate needs from the sheet.
export interface UsedField {
  key: string;
  label: string;
  required: boolean;
}

interface TemplateDetailColumns {
  detailFields: string | null;
  studentNameField: string;
  regNumberField: string;
}

// The details placed on a template. Templates saved before detailFields existed have a fixed
// student name and registration number instead, which are converted here.
export function getDetailFields(template: TemplateDetailColumns): DetailField[] {
  if (template.detailFields !== null) return JSON.parse(template.detailFields);
  const name: TextFieldConfig = JSON.parse(template.studentNameField);
  const reg: TextFieldConfig = JSON.parse(template.regNumberField);
  const fields: DetailField[] = [];
  if (name.enabled && name.position) {
    fields.push({ ...name, id: "studentName", column: "student_name", format: "{{student_name}}", fontSize: name.fontSize || 24, required: true });
  }
  if (reg.enabled && reg.position) {
    fields.push({ ...reg, id: "regNumber", column: "registration_number", format: reg.format || "{{registration_number}}", fontSize: reg.fontSize || 12, required: false });
  }
  return fields;
}

const LEGACY_IDS = new Set(["studentName", "regNumber"]); // given by getDetailFields above

// The details that can be shown as ticked for a sheet: ones the user chose from its columns, not the
// name and registration number carried over from an older template.
export function detailsForColumns(fields: DetailField[], columns: string[]): DetailField[] {
  const keys = new Set(columns.map(columnKey));
  return fields.filter((f) => !LEGACY_IDS.has(f.id) && keys.has(columnKey(f.column)));
}

// Sample-only names the wizard knows about; they never come from the sheet.
const SYSTEM_KEYS = new Set(["certificate_id", "verification_url"]);

// Every sheet value the certificate prints: its details, then placeholders inside text.
export function getUsedFields(detailFields: DetailField[], textBlocks: TextBlock[]): UsedField[] {
  const used = new Map<string, UsedField>();
  for (const f of detailFields) {
    const key = columnKey(f.column);
    used.set(key, { key, label: columnLabel(f.column), required: f.required || !!used.get(key)?.required });
  }
  for (const text of [...detailFields.map((f) => f.format), ...textBlocks.map((b) => b.content)]) {
    for (const name of placeholderNames(text)) {
      const key = columnKey(name);
      if (used.has(key) || SYSTEM_KEYS.has(key)) continue;
      // Older templates may print the name only inside a text block; it has always been mandatory.
      used.set(key, { key, label: columnLabel(name), required: key === "student_name" });
    }
  }
  return [...used.values()];
}

export function getTemplateUsedFields(template: TemplateDetailColumns & { textBlocks: string }): UsedField[] {
  return getUsedFields(getDetailFields(template), JSON.parse(template.textBlocks));
}

// What gets stored with a certificate and shown publicly on its verification page. Only values
// printed on the certificate are included, never the sheet's other columns (phone, email, ...).
export function printedDetails(fields: UsedField[], data: Record<string, string>): CertificateDetail[] {
  return fields.filter((f) => data[f.key]?.trim()).map((f) => ({ label: f.label, value: data[f.key] }));
}

interface CertificateDetailColumns {
  details: string | null;
  studentName: string;
  regNumber: string;
  data?: string;
}

// Details of a stored certificate, including ones generated before details were recorded.
export function certificateDetails(cert: CertificateDetailColumns): CertificateDetail[] {
  if (cert.details) return JSON.parse(cert.details);
  const data = JSON.parse(cert.data || "{}");
  return [
    { label: "Student Name", value: cert.studentName },
    { label: "Registration Number", value: cert.regNumber },
    { label: "Event", value: data.event_name },
    { label: "Organization", value: data.organization },
    { label: "Date", value: data.date },
  ].filter((d) => d.value);
}

// One-line description of a certificate for tables.
export function certificateSummary(cert: CertificateDetailColumns): string {
  return certificateDetails({ ...cert, data: undefined }).map((d) => d.value).join(" · ");
}
