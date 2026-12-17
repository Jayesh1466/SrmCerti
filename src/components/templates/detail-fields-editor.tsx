"use client";

import { Input } from "@/components/ui/input";
import { ColorPicker } from "@/components/ui/color-picker";
import type { EditableItem } from "@/components/wizard/canvas-editor";
import { columnKey, columnLabel } from "@/lib/columns";
import { FONT_OPTIONS, getFontOption } from "@/lib/fonts";
import { applyCaseTransform, substitutePlaceholders } from "@/lib/placeholders";
import type { DetailField } from "@/lib/types";

// Canvas boxes for the details, showing column names rather than values from the sheet.
export function detailCanvasItems(fields: DetailField[]): EditableItem[] {
  return fields.map((f) => ({
    id: f.id,
    label: columnLabel(f.column),
    position: f.position,
    kind: "text",
    textPreview: applyCaseTransform(substitutePlaceholders(f.format, {}, columnLabel), f.caseTransform),
    fontSize: f.fontSize,
    fontColor: f.color,
    fontFamily: getFontOption(f.fontFamily).cssFamily,
    align: "left",
    verticalAlign: "bottom",
  }));
}

function newDetail(column: string, index: number): DetailField {
  return {
    id: "detail-" + Math.random().toString(36).slice(2, 10),
    column,
    format: `{{${column.replace(/[{}]/g, " ").trim()}}}`,
    required: true,
    // Stack new details down the page so they don't land on top of each other.
    position: { x: 0.3, y: 0.35 + (index % 8) * 0.07, width: 0.4, height: 0.06 },
    fontFamily: "Helvetica",
    fontSize: 28,
    color: "#111111",
    caseTransform: "none",
  };
}

export function DetailFieldsEditor({
  columns,
  fields,
  onChange,
  activeId,
  onSelect,
}: {
  columns: string[];
  fields: DetailField[];
  onChange: (fields: DetailField[]) => void;
  activeId?: string | null;
  onSelect?: (id: string) => void;
}) {
  const usedKeys = new Set(fields.map((f) => columnKey(f.column)));
  const unticked = columns.filter((c) => !usedKeys.has(columnKey(c)));

  function add(names: string[]) {
    onChange([...fields, ...names.map((c, i) => newDetail(c, fields.length + i))]);
  }
  function toggle(column: string, ticked: boolean) {
    if (ticked) add([column]);
    else onChange(fields.filter((f) => columnKey(f.column) !== columnKey(column)));
  }
  function update(id: string, patch: Partial<DetailField>) {
    onChange(fields.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  }

  return (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="mb-2 text-xs font-medium text-slate-600">Columns in your sheet (tick to print on the certificate)</legend>
        {columns.length > 1 && (
          <label className="flex items-center gap-2 border-b pb-2 text-sm text-slate-600">
            <input type="checkbox" checked={unticked.length === 0} onChange={(e) => (e.target.checked ? add(unticked) : onChange([]))} />
            Select all
          </label>
        )}
        {columns.map((c) => (
          <label key={c} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={usedKeys.has(columnKey(c))} onChange={(e) => toggle(c, e.target.checked)} />
            {c}
          </label>
        ))}
      </fieldset>

      {fields.map((f) => (
        <div
          key={f.id}
          onFocus={() => onSelect?.(f.id)}
          className={`space-y-2 rounded border p-3 ${activeId === f.id ? "border-blue-500" : ""}`}
        >
          <p className="text-sm font-medium">{columnLabel(f.column)}</p>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Text" className="basis-full">
              <Input className="h-9 w-full" value={f.format} onChange={(e) => update(f.id, { format: e.target.value })} />
            </Field>
            <Field label="Font" className="min-w-[9rem] flex-1">
              <select className={SELECT_CLASS} value={f.fontFamily || "Helvetica"} onChange={(e) => update(f.id, { fontFamily: e.target.value })}>
                {FONT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Size" className="w-20">
              <Input type="number" min={1} className="h-9 w-full" value={f.fontSize} onChange={(e) => update(f.id, { fontSize: Number(e.target.value) })} />
            </Field>
            <Field label="Color">
              <ColorPicker value={f.color} onChange={(hex) => update(f.id, { color: hex })} />
            </Field>
            <Field label="Case" className="min-w-[8rem] flex-1">
              <select
                className={SELECT_CLASS}
                value={f.caseTransform || "none"}
                onChange={(e) => update(f.id, { caseTransform: e.target.value as DetailField["caseTransform"] })}
              >
                <option value="none">As-is</option>
                <option value="upper">UPPERCASE</option>
                <option value="lower">lowercase</option>
                <option value="title">Title Case</option>
              </select>
            </Field>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={f.required} onChange={(e) => update(f.id, { required: e.target.checked })} />
            Required (skip rows where this is blank)
          </label>
        </div>
      ))}
    </div>
  );
}

const SELECT_CLASS = "h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm";

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <label className="mb-1 block text-xs font-medium text-slate-600">{label}</label>
      {children}
    </div>
  );
}
