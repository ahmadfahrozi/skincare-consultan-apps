/**
 * Utilitas validasi kualitas gambar sisi klien sebelum dikirim ke Gemini Vision.
 * Memeriksa format, ukuran file, dimensi, pencahayaan (luminance), dan ketajaman/kontras.
 */

export interface ImageQualityMetrics {
  width: number;
  height: number;
  brightness: number; // 0 - 255
  variance: number;   // Standar deviasi luminance
}

export interface ImageQualityResult {
  isValid: boolean;
  reason?: string;
  advice?: string;
  metrics?: ImageQualityMetrics;
}

/**
 * Validasi awal terhadap berkas (File)
 */
export function validateImageFile(file: File): { isValid: boolean; error?: string } {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type.toLowerCase())) {
    return {
      isValid: false,
      error: 'Format berkas tidak didukung. Harap gunakan format JPG, JPEG, PNG, atau WebP.',
    };
  }

  // Maksimal 5 MB
  const maxBytes = 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      isValid: false,
      error: 'Ukuran foto terlalu besar. Maksimal ukuran foto adalah 5 MB.',
    };
  }

  // Minimal 5 KB untuk menghindari file rusak/kosong
  if (file.size < 5 * 1024) {
    return {
      isValid: false,
      error: 'Ukuran foto terlalu kecil atau berkas rusak. Harap ambil foto kembali.',
    };
  }

  return { isValid: true };
}

/**
 * Memeriksa kualitas gambar menggunakan HTMLCanvasElement
 */
export function analyzeCanvasQuality(canvas: HTMLCanvasElement): ImageQualityResult {
  const width = canvas.width;
  const height = canvas.height;

  // 1. Periksa resolusi minimum
  if (width < 240 || height < 240) {
    return {
      isValid: false,
      reason: 'Resolusi foto terlalu rendah.',
      advice: 'Gunakan kamera dengan resolusi lebih tinggi atau dekatkan wajah ke kamera.',
      metrics: { width, height, brightness: 0, variance: 0 },
    };
  }

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { isValid: true }; // Fallback jika canvas context tidak tersedia
  }

  // Mengambil data piksel untuk analisis pencahayaan
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const totalPixels = width * height;

  let totalLuminance = 0;
  // Sample step untuk optimasi performa (1 dari setiap 4 piksel)
  const step = 4;
  let sampledCount = 0;

  for (let i = 0; i < data.length; i += 4 * step) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    // Formula standar ITU-R BT.601 untuk luminance
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    totalLuminance += lum;
    sampledCount++;
  }

  const avgBrightness = totalLuminance / (sampledCount || 1);

  // 2. Periksa varians / kontras (mendeteksi blur ekstrem atau layar polos satu warna)
  let varianceSum = 0;
  for (let i = 0; i < data.length; i += 4 * step) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    varianceSum += Math.pow(lum - avgBrightness, 2);
  }
  const variance = Math.sqrt(varianceSum / (sampledCount || 1));

  const metrics: ImageQualityMetrics = {
    width,
    height,
    brightness: Math.round(avgBrightness),
    variance: Math.round(variance),
  };

  // 3. Evaluasi Pencahayaan
  if (avgBrightness < 40) {
    return {
      isValid: false,
      reason: 'Pencahayaan foto terlalu gelap (underexposed).',
      advice: 'Harap menghadap ke sumber cahaya alami atau nyalakan lampu ruangan agar wajah terlihat jelas.',
      metrics,
    };
  }

  if (avgBrightness > 225) {
    return {
      isValid: false,
      reason: 'Pencahayaan foto terlalu terang / silau (overexposed).',
      advice: 'Hindari cahaya lampu langsung atau sinar matahari terik yang membuat detail wajah memutih/silau.',
      metrics,
    };
  }

  // 4. Evaluasi Kontras / Ketajaman
  if (variance < 15) {
    return {
      isValid: false,
      reason: 'Foto kurang memiliki kontras atau tampak buram / polos.',
      advice: 'Pegang ponsel atau kamera secara stabil, pastikan lensa fokus pada wajah Anda.',
      metrics,
    };
  }

  return {
    isValid: true,
    metrics,
  };
}
