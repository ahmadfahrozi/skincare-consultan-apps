'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { validateImageFile, analyzeCanvasQuality, ImageQualityResult } from '@/lib/imageValidation';
import { SkinAnalysisResponse } from '@/app/api/skin-analysis/analyze/route';

interface RecommendedProduct {
  id: string;
  name: string;
  brand: string;
  category: string;
  price: number | null;
  imageUrl: string | null;
  bpomStatus: string;
  bpomNumber: string | null;
  recommendationReason: string;
}

interface AnalysisResultData {
  success: boolean;
  id: string | null;
  isGuest: boolean;
  analysis: SkinAnalysisResponse;
  recommendedProducts: RecommendedProduct[];
  analyzedAt: string;
}

export default function SkinAnalysisPage() {
  const [mode, setMode] = useState<'camera' | 'upload'>('camera');
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);

  // Selected or captured image
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [qualityWarning, setQualityWarning] = useState<string | null>(null);
  const [qualityAdvice, setQualityAdvice] = useState<string | null>(null);

  // Loading & Progress
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [loadingStep, setLoadingStep] = useState<string>('Memulai pemeriksaan...');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Results
  const [result, setResult] = useState<AnalysisResultData | null>(null);

  // DOM Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 1. INSIALISASI KAMERA
  const startCamera = useCallback(async () => {
    setCameraError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Browser Anda tidak mendukung akses kamera.');
      }

      // Hentikan stream sebelumnya jika ada
      if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user', // Kamera depan
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      setCameraStream(stream);
      setIsCameraActive(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err: unknown) {
      console.error('Camera access error:', err);
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Izin akses kamera ditolak. Silakan izinkan akses kamera di pengaturan browser Anda, atau gunakan opsi Unggah Foto.'
          : 'Kamera tidak dapat diakses atau sedang digunakan oleh aplikasi lain.';
      setCameraError(msg);
      setIsCameraActive(false);
    }
  }, [cameraStream]);

  const stopCamera = useCallback(() => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      setCameraStream(null);
    }
    setIsCameraActive(false);
  }, [cameraStream]);

  // Efek saat berpindah mode kamera / upload
  useEffect(() => {
    if (mode === 'camera' && !capturedImage && !result) {
      startCamera();
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };
  }, [mode, capturedImage, result]);

  // 2. TANGKAP FOTO DARI KAMERA
  const handleCapture = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Gambar frame video ke canvas
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Jalankan validasi kualitas otomatis (pencahayaan & ketajaman)
    const quality = analyzeCanvasQuality(canvas);
    if (!quality.isValid) {
      setQualityWarning(quality.reason || 'Kualitas foto kurang optimal.');
      setQualityAdvice(quality.advice || 'Pastikan pencahayaan cukup dan wajah terlihat jelas.');
    } else {
      setQualityWarning(null);
      setQualityAdvice(null);
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setCapturedImage(dataUrl);
    stopCamera();
  };

  // 3. PROSES UNGGAH BERKAS FOTO
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.isValid) {
      setErrorMessage(validation.error || 'Berkas foto tidak valid.');
      return;
    }

    setErrorMessage(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;

      // Buat image object untuk memeriksa kualitas canvas
      const img = new window.Image();
      img.onload = () => {
        if (!canvasRef.current) return;
        const canvas = canvasRef.current;
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          const quality = analyzeCanvasQuality(canvas);
          if (!quality.isValid) {
            setQualityWarning(quality.reason || 'Kualitas foto kurang optimal.');
            setQualityAdvice(quality.advice || 'Pastikan pencahayaan cukup dan wajah terlihat jelas.');
          } else {
            setQualityWarning(null);
            setQualityAdvice(null);
          }
        }
        setCapturedImage(dataUrl);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  // 4. RESET FOTO
  const handleRetake = () => {
    setCapturedImage(null);
    setQualityWarning(null);
    setQualityAdvice(null);
    setErrorMessage(null);
    setResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (mode === 'camera') {
      startCamera();
    }
  };

  // 5. KIRIM KE GEMINI VISION BACKEND
  const handleStartAnalysis = async () => {
    if (!capturedImage) return;

    setIsAnalyzing(true);
    setErrorMessage(null);

    // Langkah simulasi visual
    setLoadingStep('Memeriksa kelayakan dan resolusi foto...');
    const t1 = setTimeout(() => {
      setLoadingStep('Menganalisis tampilan pori, kemerahan, & kilap visual dengan Gemini Vision...');
    }, 1800);
    const t2 = setTimeout(() => {
      setLoadingStep('Mencari produk perawatan yang terdaftar resmi di BPOM...');
    }, 4500);

    try {
      const response = await fetch('/api/skin-analysis/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: capturedImage,
          consentSavePhoto: true,
        }),
      });

      clearTimeout(t1);
      clearTimeout(t2);

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Terjadi kendala saat menganalisis foto.');
      }

      setResult(data);
    } catch (err: unknown) {
      console.error('Analysis failed:', err);
      setErrorMessage(
        err instanceof Error ? err.message : 'Terjadi kendala saat menghubungi server analisis.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/40 pb-24">
      {/* Hidden processing canvas */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Hero Header */}
      <div className="bg-white border-b border-gray-100 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold uppercase tracking-wider mb-3">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            AI Face Scan & Visual Analysis
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-gray-900 tracking-tight mb-4">
            Pemeriksaan Kondisi Kulit Wajah
          </h1>
          <p className="text-base sm:text-lg text-gray-600 max-w-2xl mx-auto leading-relaxed">
            Dapatkan estimasi visual jenis kulit, kilap minyak, tampilan pori, dan rekomendasi perawatan berbasis katalog produk resmi BPOM.
          </p>
          <div className="mt-4 flex items-center justify-center gap-4 text-xs text-gray-500">
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4 text-emerald-600" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
              Didukung Gemini Vision
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4 text-emerald-600" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
              Katalog Terverifikasi BPOM
            </span>
            <span>•</span>
            <Link href="/skin-analysis/history" className="text-emerald-700 hover:text-emerald-800 font-semibold underline">
              Riwayat Analisis
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {/* JIKA BELUM ADA HASIL: TAMPILKAN SCANNER / UPLOADER */}
        {!result ? (
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8">
            {/* Mode Switcher Tabs */}
            {!capturedImage && (
              <div className="flex bg-gray-100 p-1.5 rounded-2xl max-w-sm mx-auto mb-8">
                <button
                  type="button"
                  onClick={() => {
                    setMode('camera');
                    setErrorMessage(null);
                  }}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                    mode === 'camera'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                  Kamera Langsung
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('upload');
                    setErrorMessage(null);
                    stopCamera();
                  }}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                    mode === 'upload'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                  Unggah Foto
                </button>
              </div>
            )}

            {/* Error Message Alert */}
            {errorMessage && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-2xl flex items-start gap-3 text-sm text-red-800 animate-in fade-in">
                <svg className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                <div>
                  <p className="font-semibold">{errorMessage}</p>
                  <p className="text-xs text-red-700 mt-1">Silakan ambil ulang foto dengan posisi wajah tegak dan pencahayaan yang cukup.</p>
                </div>
              </div>
            )}

            {/* Quality Warning Box */}
            {qualityWarning && capturedImage && (
              <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3 text-sm text-amber-900 animate-in fade-in">
                <svg className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                <div>
                  <p className="font-bold">{qualityWarning}</p>
                  {qualityAdvice && <p className="text-xs text-amber-800 mt-0.5">{qualityAdvice}</p>}
                  <p className="text-xs text-amber-700 mt-1 italic">Anda tetap dapat mencoba melanjutkan analisis, namun hasil perkiraan mungkin kurang akurat.</p>
                </div>
              </div>
            )}

            {/* AREA 1: KAMERA REAL-TIME */}
            {mode === 'camera' && !capturedImage && (
              <div className="flex flex-col items-center">
                {cameraError ? (
                  <div className="w-full py-12 px-6 bg-gray-50 border-2 border-dashed border-gray-200 rounded-3xl text-center">
                    <div className="w-16 h-16 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">Akses Kamera Terkendala</h3>
                    <p className="text-sm text-gray-600 max-w-md mx-auto mb-6">{cameraError}</p>
                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                      <button
                        type="button"
                        onClick={startCamera}
                        className="px-6 py-2.5 bg-gray-900 text-white rounded-xl text-sm font-semibold hover:bg-gray-800 transition-colors"
                      >
                        Coba Lagi
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode('upload')}
                        className="px-6 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-semibold hover:bg-gray-200 transition-colors"
                      >
                        Beralih ke Unggah Foto
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="relative w-full max-w-md aspect-[3/4] bg-black rounded-3xl overflow-hidden shadow-inner flex items-center justify-center">
                    {/* Live Video Feed */}
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="w-full h-full object-cover transform -scale-x-100" // Cermin kamera depan
                    />

                    {/* Panduan Oval Wajah (Face Guide Overlay) */}
                    <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-6">
                      <div className="relative w-52 sm:w-60 h-72 sm:h-80 border-2 border-dashed border-white/80 rounded-[50%] shadow-[0_0_0_9999px_rgba(0,0,0,0.35)] flex items-center justify-center animate-pulse">
                        <span className="text-white/80 text-xs font-medium tracking-wide bg-black/40 backdrop-blur-sm px-3 py-1 rounded-full text-center">
                          Posisikan Wajah di Sini
                        </span>
                      </div>
                      <p className="absolute bottom-4 text-xs text-white/90 bg-black/60 backdrop-blur-md px-4 py-1.5 rounded-full font-medium">
                        Hindari kacamata hitam atau masker
                      </p>
                    </div>
                  </div>
                )}

                {/* Shutter Button */}
                {isCameraActive && (
                  <div className="mt-6 flex flex-col items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCapture}
                      className="group relative flex items-center justify-center w-20 h-20 rounded-full bg-white border-4 border-emerald-500 shadow-xl hover:scale-105 active:scale-95 transition-all"
                    >
                      <div className="w-14 h-14 rounded-full bg-emerald-500 group-hover:bg-emerald-600 transition-colors flex items-center justify-center">
                        <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /></svg>
                      </div>
                    </button>
                    <span className="text-xs font-semibold text-gray-500">Ambil Foto</span>
                  </div>
                )}
              </div>
            )}

            {/* AREA 2: UPLOAD FOTO */}
            {mode === 'upload' && !capturedImage && (
              <div className="max-w-md mx-auto">
                <label className="flex flex-col items-center justify-center w-full aspect-[4/3] border-2 border-dashed border-gray-300 hover:border-emerald-500 bg-gray-50/50 hover:bg-emerald-50/20 rounded-3xl cursor-pointer transition-all p-6 text-center group">
                  <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center text-gray-400 group-hover:text-emerald-600 group-hover:scale-110 transition-all mb-4">
                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                  </div>
                  <span className="text-base font-bold text-gray-900 mb-1">
                    Pilih Foto Wajah
                  </span>
                  <span className="text-xs text-gray-500 mb-4 max-w-xs leading-relaxed">
                    Mendukung format JPG, PNG, atau WebP (Maksimal 5 MB). Pastikan wajah menghadap depan.
                  </span>
                  <span className="px-5 py-2 bg-gray-900 text-white rounded-xl text-xs font-bold shadow hover:bg-gray-800 transition-colors">
                    Telusuri Berkas
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                </label>
              </div>
            )}

            {/* PREVIEW FOTO YANG SUDAH DIAMBIL / DIUNGGAH */}
            {capturedImage && (
              <div className="flex flex-col items-center animate-in fade-in duration-300">
                <div className="relative w-full max-w-sm aspect-[3/4] bg-black rounded-3xl overflow-hidden shadow-md">
                  <img
                    src={capturedImage}
                    alt="Pratinjau Foto Wajah"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md text-white px-3 py-1 rounded-full text-xs font-medium">
                    Pratinjau Foto
                  </div>
                </div>

                {/* Tombol Aksi Foto */}
                <div className="mt-8 flex flex-col sm:flex-row gap-4 w-full max-w-md">
                  <button
                    type="button"
                    onClick={handleRetake}
                    disabled={isAnalyzing}
                    className="flex-1 py-3.5 px-6 border-2 border-gray-200 text-gray-700 rounded-2xl font-bold text-sm hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    Foto Ulang
                  </button>

                  <button
                    type="button"
                    onClick={handleStartAnalysis}
                    disabled={isAnalyzing}
                    className="flex-1 py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-sm shadow-lg shadow-emerald-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isAnalyzing ? (
                      <>
                        <svg className="animate-spin w-4 h-4 text-white" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                        Menganalisis...
                      </>
                    ) : (
                      <>
                        Mulai Analisis Kulit
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                      </>
                    )}
                  </button>
                </div>

                {/* Status Bar Progres Analisis */}
                {isAnalyzing && (
                  <div className="w-full max-w-md mt-6 p-4 bg-emerald-50 border border-emerald-100 rounded-2xl text-center">
                    <div className="flex items-center justify-center gap-2 mb-2">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                      <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                        Sedang Diproses oleh AI
                      </span>
                    </div>
                    <p className="text-sm font-medium text-emerald-950">{loadingStep}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* JIKA HASIL ANALISIS SUDAH SIAP: TAMPILKAN HASIL KOMPREHENSIF */
          <div className="space-y-8 animate-in fade-in duration-500">
            {/* Kartu Ringkasan Utama */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 relative overflow-hidden">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-gray-100">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                      Tipe Kulit: {result.analysis.estimatedSkinType}
                    </span>
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                      Tingkat Keyakinan: {result.analysis.confidence}
                    </span>
                  </div>
                  <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight">
                    Hasil Analisis Visual Wajah
                  </h2>
                  <p className="text-xs text-gray-400 mt-1">
                    Dianalisis pada {new Date(result.analyzedAt).toLocaleString('id-ID')}
                  </p>
                </div>

                {/* Thumbnail foto yang dianalisis */}
                {capturedImage && (
                  <div className="w-20 h-24 rounded-2xl overflow-hidden shadow-sm border border-gray-100 flex-shrink-0">
                    <img src={capturedImage} alt="Thumbnail Wajah" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              {/* Ringkasan Keseluruhan */}
              <div className="mt-6">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                  Ringkasan Kondisi Kulit
                </h3>
                <p className="text-base text-gray-700 leading-relaxed bg-gray-50 p-4 rounded-2xl border border-gray-100">
                  {result.analysis.overallSummary}
                </p>
              </div>

              {/* Banner Akun Guest */}
              {result.isGuest && (
                <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-2xl flex items-center justify-between gap-4 text-xs text-blue-900">
                  <div className="flex items-center gap-2.5">
                    <svg className="w-5 h-5 text-blue-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    <span>Anda menganalisis sebagai <strong>Tamu</strong>. Masuk ke akun Anda agar riwayat analisis kulit tersimpan secara permanen.</span>
                  </div>
                  <Link href="/login" className="px-3.5 py-1.5 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 whitespace-nowrap">
                    Masuk
                  </Link>
                </div>
              )}
            </div>

            {/* Parameter Temuan Visual (Grid 5 Kartu) */}
            <div>
              <h3 className="text-xl font-bold text-gray-900 mb-4 tracking-tight">
                Parameter Temuan Visual
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* 1. Jerawat & Noda */}
                <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-bold text-gray-900">Jerawat & Noda</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      result.analysis.acne.visualSeverity === 'None'
                        ? 'bg-emerald-50 text-emerald-700'
                        : result.analysis.acne.visualSeverity === 'Mild'
                        ? 'bg-yellow-50 text-yellow-800'
                        : 'bg-red-50 text-red-700'
                    }`}>
                      {result.analysis.acne.visualSeverity}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mb-2 font-medium">
                    Area: <span className="text-gray-800">{result.analysis.acne.distribution || '-'}</span>
                  </p>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {result.analysis.acne.description}
                  </p>
                </div>

                {/* 2. Rona Kemerahan */}
                <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-bold text-gray-900">Rona Kemerahan</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      result.analysis.redness.visualIntensity === 'None'
                        ? 'bg-emerald-50 text-emerald-700'
                        : result.analysis.redness.visualIntensity === 'Low'
                        ? 'bg-yellow-50 text-yellow-800'
                        : 'bg-red-50 text-red-700'
                    }`}>
                      {result.analysis.redness.visualIntensity}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mb-2 font-medium">
                    Area: <span className="text-gray-800">{result.analysis.redness.areas || '-'}</span>
                  </p>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {result.analysis.redness.description}
                  </p>
                </div>

                {/* 3. Kilap Minyak */}
                <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-bold text-gray-900">Kilap Minyak</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700">
                      {result.analysis.oiliness.visualShine}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mb-2 font-medium">
                    Area: <span className="text-gray-800">{result.analysis.oiliness.areas || '-'}</span>
                  </p>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {result.analysis.oiliness.description}
                  </p>
                </div>

                {/* 4. Kekeringan & Dehidrasi */}
                <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-bold text-gray-900">Kekeringan / Flakiness</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800">
                      {result.analysis.dryness.visualFlakiness}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mb-2 font-medium">
                    Area: <span className="text-gray-800">{result.analysis.dryness.areas || '-'}</span>
                  </p>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {result.analysis.dryness.description}
                  </p>
                </div>

                {/* 5. Tekstur & Pori-pori */}
                <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm md:col-span-2 lg:col-span-2">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-bold text-gray-900">Tekstur & Pori-pori</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-50 text-purple-700">
                      {result.analysis.texture.poresAppearance}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mb-2 font-medium">
                    Permukaan: <span className="text-gray-800">{result.analysis.texture.surfaceTexture}</span>
                  </p>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {result.analysis.texture.description}
                  </p>
                </div>
              </div>
            </div>

            {/* Rekomendasi Perawatan & Batasan Medis (2 Kolom) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Rekomendasi Perawatan Harian */}
              <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                <h4 className="text-base font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  Saran Rutinitas Perawatan
                </h4>
                <ul className="space-y-2.5">
                  {result.analysis.recommendations.map((rec, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs text-gray-700 leading-relaxed">
                      <span className="w-5 h-5 rounded-full bg-emerald-50 text-emerald-700 font-bold flex items-center justify-center flex-shrink-0 text-[10px]">
                        {idx + 1}
                      </span>
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Batasan Teknis & Medis */}
              <div className="bg-amber-50/60 border border-amber-200/80 p-6 rounded-3xl">
                <h4 className="text-base font-bold text-amber-950 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  Batasan Medis & Teknis
                </h4>
                <ul className="space-y-2.5">
                  {result.analysis.limitations.map((lim, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-amber-900 leading-relaxed">
                      <span className="text-amber-500 font-bold">•</span>
                      <span>{lim}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 pt-4 border-t border-amber-200/50 text-[11px] text-amber-800 italic">
                  *Apabila Anda mengalami iritasi parah, rasa gatal panas, atau jerawat meradang menahun, sangat disarankan berkonsultasi langsung dengan dokter spesialis dermatologi.
                </div>
              </div>
            </div>

            {/* REKOMENDASI PRODUK KATALOG BPOM */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-xl font-bold text-gray-900 tracking-tight">
                    Rekomendasi Produk Katalog
                  </h3>
                  <p className="text-xs text-gray-500">
                    Produk terpilih dari database kami yang sesuai dengan profil visual kulit Anda.
                  </p>
                </div>
                <Link
                  href="/products"
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-800 transition-colors flex items-center gap-1"
                >
                  Lihat Semua Katalog
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                </Link>
              </div>

              {result.recommendedProducts && result.recommendedProducts.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {result.recommendedProducts.map((p) => (
                    <div
                      key={p.id}
                      className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow p-4 flex flex-col justify-between"
                    >
                      <div>
                        {/* Gambar Produk */}
                        <div className="w-full aspect-square bg-gray-50 rounded-xl overflow-hidden mb-3 relative">
                          {p.imageUrl ? (
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="w-full h-full object-contain p-2"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-300">
                              <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                            </div>
                          )}

                          {/* BPOM Badge */}
                          {p.bpomStatus === 'verified' && (
                            <div className="absolute top-2 left-2 bg-emerald-600/90 backdrop-blur-sm text-white px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1 shadow-sm">
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                              BPOM
                            </div>
                          )}
                        </div>

                        {/* Info Produk */}
                        <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">
                          {p.brand}
                        </span>
                        <h4 className="text-sm font-bold text-gray-900 line-clamp-2 mt-0.5 mb-1.5">
                          {p.name}
                        </h4>
                        <p className="text-xs text-gray-500 line-clamp-1 mb-2 font-medium">
                          {p.category}
                        </p>

                        {/* Alasan Rekomendasi */}
                        <div className="p-2.5 bg-gray-50 rounded-xl text-[11px] text-gray-600 mb-3 border border-gray-100/60 leading-relaxed">
                          💡 <span className="font-semibold text-gray-800">Alasan:</span> {p.recommendationReason}
                        </div>
                      </div>

                      <div>
                        {/* Harga */}
                        <div className="text-sm font-extrabold text-gray-900 mb-3">
                          {p.price
                            ? new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(p.price)
                            : 'Hubungi Toko'}
                        </div>

                        {/* Link ke Detail Produk */}
                        <Link
                          href={`/products/${p.id}`}
                          className="w-full py-2 px-3 bg-gray-900 hover:bg-gray-800 text-white rounded-xl text-xs font-bold text-center block transition-colors"
                        >
                          Lihat Detail Produk
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 bg-white rounded-2xl border border-gray-100 text-center text-sm text-gray-500">
                  Belum ada produk katalog spesifik yang sepenuhnya cocok saat ini. Jelajahi katalog lengkap kami untuk pilihan lainnya.
                </div>
              )}
            </div>

            {/* Bottom Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-6">
              <button
                type="button"
                onClick={handleRetake}
                className="w-full sm:w-auto px-8 py-3.5 bg-gray-900 text-white font-bold rounded-2xl text-sm hover:bg-gray-800 transition-colors shadow-md"
              >
                Scan Wajah Ulang
              </button>
              <Link
                href="/skin-analysis/history"
                className="w-full sm:w-auto px-8 py-3.5 bg-white text-gray-900 border-2 border-gray-200 font-bold rounded-2xl text-sm hover:bg-gray-50 transition-colors text-center"
              >
                Buka Riwayat Analisis
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
