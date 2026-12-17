import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { GenerationPanel } from "@/components/templates/generation-panel";
import { DetailSettings } from "@/components/templates/detail-settings";
import { detailsForColumns, getDetailFields, getTemplateUsedFields } from "@/lib/details";
import { DeleteTemplateButton } from "@/components/templates/delete-template-button";

export default async function TemplateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const template = await prisma.template.findUnique({ where: { id } });
  if (!template) notFound();

  const logos = JSON.parse(template.logos);
  const seals = JSON.parse(template.seals);
  const signatures = JSON.parse(template.signatures);
  const textBlocks = JSON.parse(template.textBlocks);
  const watermark = JSON.parse(template.watermark);
  const qrConfig = JSON.parse(template.qrConfig);
  const usedFields = getTemplateUsedFields(template);
  const dataset = await prisma.studentDataset.findFirst({
    where: { project: { templateId: id } },
    orderBy: { createdAt: "desc" },
    select: { rows: true },
  });
  const columns = dataset ? Object.keys(JSON.parse(dataset.rows)[0] ?? {}) : [];
  const savedDetails = getDetailFields(template);
  // The saved template still prints something the column list can't show as ticked.
  const needsColumnChoice = detailsForColumns(savedDetails, columns).length < savedDetails.length;
  const qrConfigForSettings = {
    enabled: false,
    position: { x: 0.85, y: 0.85, width: 0.1, height: 0.1 },
    ...JSON.parse(template.qrConfig),
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">{template.name}</h1>
        <DeleteTemplateButton templateId={template.id} templateName={template.name} redirectTo="/templates" />
      </div>
      <div className="grid grid-cols-2 gap-6">
        <Card>
          <CardContent className="p-4">
            <img src={template.backgroundPath} alt={template.name} className="w-full rounded border" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-2 p-4 text-sm">
            <p><strong>Size:</strong> {template.width}x{template.height} ({template.orientation})</p>
            <p><strong>Logos:</strong> {logos.length}</p>
            <p><strong>Seals:</strong> {seals.length}</p>
            <p><strong>Signatures:</strong> {signatures.length}</p>
            <p><strong>Text blocks:</strong> {textBlocks.length}</p>
            <p><strong>Watermark:</strong> {watermark.enabled ? "enabled" : "disabled"}</p>
            <p><strong>QR code:</strong> {qrConfig.enabled ? "enabled" : "disabled"}</p>
            <p><strong>Status:</strong> {template.status}</p>
          </CardContent>
        </Card>
      </div>

      <GenerationPanel templateId={template.id} usedFields={usedFields} needsColumnChoice={needsColumnChoice}>
        <DetailSettings
          templateId={template.id}
          backgroundUrl={template.backgroundPath}
          naturalWidth={template.width}
          naturalHeight={template.height}
          initialDetailFields={savedDetails}
          initialQrConfig={qrConfigForSettings}
          columns={columns}
        />
      </GenerationPanel>
    </div>
  );
}
