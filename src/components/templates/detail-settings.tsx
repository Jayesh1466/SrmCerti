"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CanvasEditor, EditableItem } from "@/components/wizard/canvas-editor";
import { DetailFieldsEditor, detailCanvasItems } from "@/components/templates/detail-fields-editor";
import { detailsForColumns } from "@/lib/details";
import type { DetailField, Position, QrConfig } from "@/lib/types";

const DEFAULT_QR_POSITION: Position = { x: 0.85, y: 0.85, width: 0.1, height: 0.1 };

export function DetailSettings({
  templateId,
  backgroundUrl,
  naturalWidth,
  naturalHeight,
  initialDetailFields,
  initialQrConfig,
  columns,
}: {
  templateId: string;
  backgroundUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  initialDetailFields: DetailField[];
  initialQrConfig: QrConfig;
  columns: string[]; // of the uploaded sheet
}) {
  const router = useRouter();
  const [allDetails, setDetailFields] = useState<DetailField[]>(initialDetailFields);
  const detailFields = useMemo(() => detailsForColumns(allDetails, columns), [allDetails, columns]);
  const [qrConfig, setQrConfig] = useState<QrConfig>(initialQrConfig);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const canvasItems: EditableItem[] = useMemo(() => {
    const items = detailCanvasItems(detailFields);
    if (qrConfig.enabled) {
      items.push({ id: "qr", label: "QR Code", position: qrConfig.position || DEFAULT_QR_POSITION, kind: "text", textPreview: "[QR]" });
    }
    return items;
  }, [detailFields, qrConfig]);

  function updatePosition(id: string, position: Position) {
    setMessage(null);
    if (id === "qr") setQrConfig((q) => ({ ...q, position }));
    else setDetailFields((prev) => prev.map((f) => (f.id === id ? { ...f, position } : f)));
  }

  async function handleSave() {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/templates/${templateId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ detailFields, qrConfig: { ...qrConfig, position: qrConfig.position || DEFAULT_QR_POSITION } }),
      });
      if (!res.ok) throw new Error();
      setMessage({ ok: true, text: "Saved" });
      router.refresh(); // the generation steps below depend on which columns are used
    } catch {
      setMessage({ ok: false, text: "Could not save. Please try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader><CardTitle>2. Choose Columns &amp; QR Code</CardTitle></CardHeader>
      <CardContent className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="min-w-0 space-y-5">
          <p className="text-xs text-slate-500">
            Tick the sheet columns to print on the certificate, drag them into place on the preview, then click Save.
          </p>
          <DetailFieldsEditor
            columns={columns}
            fields={detailFields}
            onChange={(f) => {
              setDetailFields(f);
              setMessage(null);
            }}
            activeId={activeId}
            onSelect={setActiveId}
          />
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={!!qrConfig.enabled}
              onChange={(e) => setQrConfig((q) => ({ ...q, enabled: e.target.checked, position: q.position || DEFAULT_QR_POSITION }))}
            />
            Show QR code (links to certificate verification page)
          </label>
          <div className="flex items-center gap-3">
            <Button size="sm" onClick={handleSave} disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
            {message && <span className={`text-xs ${message.ok ? "text-green-600" : "text-red-600"}`}>{message.text}</span>}
          </div>
        </div>

        <div className="min-w-0">
          <p className="mb-2 text-sm font-medium text-slate-600">Live position preview</p>
          {canvasItems.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded border border-dashed border-slate-300 text-sm text-slate-400">
              Tick a column to position it
            </div>
          ) : (
            <CanvasEditor
              backgroundUrl={backgroundUrl}
              naturalWidth={naturalWidth}
              naturalHeight={naturalHeight}
              items={canvasItems}
              activeId={activeId}
              onSelect={setActiveId}
              onChange={updatePosition}
              maxWidth={480}
            />
          )}
        </div>
      </CardContent>
    </Card>
  );
}
