export const PROGRESS_TIME_PERIODS = ['morning', 'daytime', 'evening'] as const;
export type ProgressTimePeriod = (typeof PROGRESS_TIME_PERIODS)[number];

export const TIME_PERIOD_LABELS: Record<ProgressTimePeriod, string> = {
  morning: 'Pagi',
  daytime: 'Siang / Aktivitas',
  evening: 'Malam / Tidur',
};

export const FINDING_STATUS_LABELS: Record<string, string> = {
  new: 'Baru',
  still_present: 'Masih ada',
  improving: 'Membaik',
  worsening: 'Memburuk',
  not_visible: 'Tidak terdeteksi lagi',
};

export const FINDING_STATUSES = Object.keys(FINDING_STATUS_LABELS);

const severityLevel: Record<string, number> = {
  None: 0,
  Low: 1,
  Mild: 1,
  Moderate: 2,
  High: 3,
  Severe: 4,
};

export function severityScore(value: string | null | undefined) {
  if (!value) return undefined;
  return severityLevel[value];
}

export function inferFindingStatus(
  currentSeverity: string | null | undefined,
  previousSeverity: string | null | undefined,
): string {
  if (!previousSeverity) return 'new';
  const before = severityScore(previousSeverity);
  const after = severityScore(currentSeverity);
  if (before === undefined || after === undefined) return 'still_present';
  if (after < before) return 'improving';
  if (after > before) return 'worsening';
  return 'still_present';
}

export function jakartaDateKey(value: Date | string | number = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(value));
}

export function jakartaDateFromKey(key: string) {
  return new Date(`${key}T00:00:00.000Z`);
}

export type ProgressFindingInput = {
  key: string;
  label: string;
  severity: string;
  observation: string;
  area: string;
  confidence: string;
  status: string;
  changeExplanation?: string | null;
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
      key: text('key', `finding-${index}`).slice(0, 80),
      label: text('label', 'Temuan visual'),
      severity: text('severity', 'Unknown'),
      observation: text('observation', 'Tidak ada detail pengamatan.'),
      area: text('area', 'Tidak disebutkan'),
      confidence: text('confidence', 'Low'),
      status: FINDING_STATUSES.includes(String(finding.status)) ? String(finding.status) : 'still_present',
      changeExplanation: typeof finding.changeExplanation === 'string' ? finding.changeExplanation.slice(0, 400) : null,
    }];
  });
}

export type ProgressPhotoQuality = {
  width: number;
  height: number;
  brightness: number;
  variance: number;
};

export function parsePhotoQuality(value: unknown): ProgressPhotoQuality | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'object' || Array.isArray(value)) throw new Error('Informasi kualitas foto tidak valid.');
  const record = value as Record<string, unknown>;
  const [width, height, brightness, variance] = ['width', 'height', 'brightness', 'variance'].map(key =>
    typeof record[key] === 'number' && Number.isFinite(record[key]) ? Math.round(Number(record[key])) : null,
  );
  if (width === null || height === null || brightness === null || variance === null) throw new Error('Informasi kualitas foto tidak lengkap.');
  if (width < 240 || height < 240) throw new Error('Resolusi foto terlalu rendah untuk dianalisis.');
  if (brightness < 40 || brightness > 225) throw new Error('Pencahayaan foto kurang baik. Ambil foto ulang dengan cahaya yang merata.');
  if (variance < 15) throw new Error('Foto tampak buram atau kurang kontras. Ambil foto ulang dengan fokus yang jelas.');
  return { width, height, brightness, variance };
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

export function normalizeRoutine(value: unknown) {
  const record = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  return Object.fromEntries(PROGRESS_TIME_PERIODS.map(period => {
    const items = Array.isArray(record[period]) ? record[period] as unknown[] : [];
    return [period, items.slice(0, 12).flatMap((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
      const product = item as Record<string, unknown>;
      const name = typeof product.name === 'string' ? product.name.trim().slice(0, 140) : '';
      if (!name) return [];
      return [{
        productId: typeof product.productId === 'string' ? product.productId : null,
        name,
        brand: typeof product.brand === 'string' ? product.brand.slice(0, 100) : null,
        category: typeof product.category === 'string' ? product.category.slice(0, 100) : null,
        timeOfDay: period,
        position: index,
        isCustom: product.isCustom === true || typeof product.productId !== 'string',
      }];
    })];
  })) as Record<ProgressTimePeriod, Array<{
    productId: string | null;
    name: string;
    brand: string | null;
    category: string | null;
    timeOfDay: ProgressTimePeriod;
    position: number;
    isCustom: boolean;
  }>>;
}
