export type ProgressFindingInput = {
  key: string;
  label: string;
  severity: string;
  observation: string;
  area: string;
  confidence: string;
  status: string;
};

export function getProgressFindings(value: unknown): ProgressFindingInput[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  const result = value as Record<string, unknown>;
  if (!Array.isArray(result.findings)) return [];
  return result.findings.slice(0, 20).flatMap((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const finding = item as Record<string, unknown>;
    const text = (key: string, fallback: string) => typeof finding[key] === 'string' ? String(finding[key]).slice(0, 1000) : fallback;
    return [{
      key: text('key', `finding-${index}`), label: text('label', 'Temuan visual'),
      severity: text('severity', 'Unknown'), observation: text('observation', 'Tidak ada detail pengamatan.'),
      area: text('area', 'Tidak disebutkan'), confidence: text('confidence', 'Low'),
      status: text('status', 'present'),
    }];
  });
}

export function parseProgressPhoto(body: Record<string, unknown>) {
  if (body.photoConsent !== true || typeof body.imageBase64 !== 'string') return null;
  const matches = body.imageBase64.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!matches) throw new Error('Foto tidak valid. Unggah JPG, PNG, atau WebP yang valid.');
  const data = Buffer.from(matches[2].replace(/\s/g, ''), 'base64');
  if (!data.length || data.length > 5 * 1024 * 1024) throw new Error('Ukuran foto progres maksimal 5 MB.');
  return { mimeType: matches[1].toLowerCase(), data };
}

export function boundedNote(value: unknown) {
  return typeof value === 'string' ? value.trim().slice(0, 2000) || null : null;
}
