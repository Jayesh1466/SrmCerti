"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ColorPicker } from "@/components/ui/color-picker";
import type { EditableItem } from "@/components/wizard/canvas-editor";
import { columnKey, columnLabel } from "@/lib/columns";
import { FONT_OPTIONS, getFontOption } from "@/lib/fonts";
import { applyCaseTransform, substitutePlaceholders } from "@/lib/placeholders";
import type { DetailField } from "@/lib/types";

// Canvas boxes for the details, filled with the sheet's first row (or the column name if unknown).
export function detailCanvasItems(fields: DetailField[], sampleData: Record<string, string>): EditableItem[] {
  return fields.map((f) => ({
    id: f.id,
    label: columnLabel(f.column),
    position: f.position,
    kind: "text",
    textPreview: applyCaseTransform(substitutePlaceholders(f.format, sampleData, columnLabel), f.caseTransform),
    fontSize: f.fontSize,
    fontColor: f.color,
    fontFamily: getFontOption(f.fontFamily).cssFamily,
    align: "left",
    verticalAlign: "bottom",
  }));
}

// First sheet row keyed for placeholders. Blank cells are left out so the preview shows the column name.
export function toSampleData(row: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(row).filter(([, v]) => v).map(([k, v]) => [columnKey(k), v]));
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
  const [customName, setCustomName] = useState("");
  const usedKeys = new Set(fields.map((f) => columnKey(f.column)));
  const available = columns.filter((c) => !usedKeys.has(columnKey(c)));
  const custom = customName.trim();

  function add(names: string[]) {
    onChange([...fields, ...names.map((c, i) => newDetail(c, fields.length + i))]);
  }
  function update(id: string, patch: Partial<DetailField>) {
    onChange(fields.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  }
  function addCustom() {
    if (!custom || usedKeys.has(columnKey(custom))) return;
    add([custom]);
    setCustomName("");
  }

  return (
    <div className="space-y-4">
      {available.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-slate-600">Columns in your sheet (click to add)</p>
          <div className="flex flex-wrap gap-2">
            {available.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => add([c])}
                className="rounded-full border border-slate-300 px-3 py-1 text-xs text-slate-700 hover:bg-slate-100"
              >
                + {c}
              </button>
            ))}
            {available.length > 1 && (
              <button type="button" onClick={() => add(available)} className="px-2 py-1 text-xs text-blue-600 hover:underline">
                Add all
              </button>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2">
        <Input
          aria-label="Column name"
          className="h-9 flex-1"
          value={customName}
          onChange={(e) => setCustomName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addCustom()}
          placeholder="Or type a column name"
        />
        <Button type="button" size="sm" variant="outline" onClick={addCustom} disabled={!custom || usedKeys.has(columnKey(custom))}>
          Add
        </Button>
      </div>

      {fields.length === 0 && <p className="text-sm text-slate-500">No details on the certificate yet.</p>}

      {fields.map((f) => (
        <div
          key={f.id}
          onFocus={() => onSelect?.(f.id)}
          className={`space-y-2 rounded border p-3 ${activeId === f.id ? "border-blue-500" : ""}`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">{columnLabel(f.column)}</p>
            <button
              type="button"
              aria-label={`Remove ${columnLabel(f.column)}`}
              className="text-xs text-red-600"
              onClick={() => onChange(fields.filter((x) => x.id !== f.id))}
            >
              Remove
            </button>
          </div>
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
