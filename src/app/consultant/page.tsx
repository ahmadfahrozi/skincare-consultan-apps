'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowRightIcon,
  BottlePlaceholderIcon,
  ChatBubbleIcon,
  CloseIcon,
  HistoryIcon,
  PlusIcon,
  SendIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TrashIcon,
} from '@/components/ui/Icons';

export interface RecommendedProduct {
  id: string;
  name: string;
  brand: string;
  imageUrl?: string | null;
  price?: number | null;
  bpomStatus?: string;
  reason?: string;
}

interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  products?: RecommendedProduct[];
}

interface ChatSessionSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  _count?: { messages: number };
}

const QUICK_PROMPTS = [
  {
    tag: 'Acne & Oil Control',
    prompt: 'Kulit saya berminyak dan mudah berjerawat, butuh rekomendasi serum dan pembersih yang ringan.',
  },
  {
    tag: 'Barrier & Dry Skin',
    prompt: 'Rekomendasi moisturizer berbahan Ceramide atau Panthenol untuk kulit kering dan sensitif.',
  },
  {
    tag: 'Brightening Actives',
    prompt: 'Produk apa yang mengandung Niacinamide atau Vitamin C untuk membantu meratakan warna kulit?',
  },
  {
    tag: 'BPOM Sunscreen',
    prompt: 'Rekomendasi sunscreen yang nyaman dipakai harian dan sudah terverifikasi BPOM.',
  },
];

const DEFAULT_WELCOME_MSG: ChatMessage = {
  id: 'welcome-1',
  sender: 'ai',
  text: 'Halo, saya AI Skincare Consultant SkinCheck.\n\nCeritakan jenis kulit, keluhan utama, kandungan aktif yang ingin dicari, atau kisaran anggaran Anda. Rekomendasi akan dicocokkan langsung dengan katalog produk dan status BPOM yang tersedia.',
};

export default function ConsultantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([DEFAULT_WELCOME_MSG]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);

  const [user, setUser] = useState<{ id: string; username: string; role: string } | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchSessions = useCallback(async () => {
    setIsLoadingSessions(true);
    try {
      const res = await fetch('/api/ai/sessions');
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions || []);
      }
    } catch (err) {
      console.error('Failed to fetch sessions:', err);
    } finally {
      setIsLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        setUser(data?.user ?? null);
        if (data?.user) {
          void fetchSessions();
        }
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => {
      active = false;
    };
  }, [fetchSessions]);

  const initDefaultWelcome = useCallback(() => {
    setMessages([DEFAULT_WELCOME_MSG]);
  }, []);

  useEffect(() => {
    if (messages.length > 1 || isLoading) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading]);

  const loadSession = async (sessionId: string) => {
    setIsLoading(true);
    setMobileSidebarOpen(false);
    try {
      const res = await fetch(`/api/ai/sessions/${sessionId}`);
      if (res.ok) {
        const data = await res.json();
        setCurrentSessionId(data.session.id);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const loadedMsgs: ChatMessage[] = data.session.messages.map((m: any) => ({
          id: m.id,
          sender: m.role === 'user' ? 'user' : 'ai',
          text: m.content,
          products: (m.metadata?.products || m.metadata) as RecommendedProduct[] | undefined,
        }));
        setMessages(loadedMsgs);
        if (loadedMsgs.length === 0) initDefaultWelcome();
      }
    } catch (err) {
      console.error('Failed to load session:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const startNewSession = () => {
    setCurrentSessionId(null);
    setLastFailedMessage(null);
    setMobileSidebarOpen(false);
    initDefaultWelcome();
  };

  const deleteSession = async (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    if (!confirm('Hapus sesi konsultasi ini dari riwayat?')) return;
    try {
      const res = await fetch(`/api/ai/sessions/${sessionId}`, { method: 'DELETE' });
      if (res.ok) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        if (currentSessionId === sessionId) {
          startNewSession();
        }
      }
    } catch (err) {
      console.error('Failed to delete session:', err);
    }
  };

  const handleSend = async (text: string) => {
    if (!text.trim() || isLoading) return;
    const userText = text.trim();

    const newMsg: ChatMessage = {
      id: crypto.randomUUID(),
      sender: 'user',
      text: userText,
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputValue('');
    setIsLoading(true);
    setLastFailedMessage(null);

    try {
      const res = await fetch('/api/ai/consult', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          currentProductId: null,
          sessionId: currentSessionId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memproses konsultasi.');
      }

      if (data.sessionId && !currentSessionId) {
        setCurrentSessionId(data.sessionId);
        if (user) void fetchSessions();
      }

      const aiMsg: ChatMessage = {
        id: crypto.randomUUID(),
        sender: 'ai',
        text: data.answer || 'Maaf, saya belum dapat menyusun rekomendasi saat ini.',
        products: data.products || [],
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      console.error('AI Error:', err);
      setLastFailedMessage(userText);
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          sender: 'ai',
          text: 'Maaf, AI Consultant sedang mengalami kendala koneksi atau batas kuota. Silakan coba kirim ulang.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend(inputValue);
    }
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-[#E8E3D9] space-y-3">
        <button
          type="button"
          onClick={startNewSession}
          className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#1C1D1B] text-[#FAF8F5] text-xs font-semibold hover:bg-[#3E5040] transition-colors shadow-xs cursor-pointer"
        >
          <PlusIcon className="w-4 h-4" />
          <span>Konsultasi Baru</span>
        </button>

        {!user && (
          <div className="rounded-2xl bg-[#EAF0E9] border border-[#CFDCD0] p-3.5 text-xs text-[#3E5040]">
            <p className="font-semibold">Mode Tamu</p>
            <p className="mt-0.5 text-[11px] leading-relaxed">
              Masuk untuk menyimpan riwayat konsultasi skincare Anda secara otomatis.
            </p>
            <Link
              href="/login?redirect=/consultant"
              className="mt-2 inline-flex items-center gap-1 font-bold underline"
            >
              <span>Masuk ke Akun</span>
              <ArrowRightIcon className="w-3 h-3" />
            </Link>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        <p className="px-2 pt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#868881]">
          Riwayat Sesi
        </p>

        {!user ? (
          <div className="px-2 py-6 text-xs text-[#868881]">
            Riwayat percakapan tersedia setelah Anda masuk.
          </div>
        ) : isLoadingSessions ? (
          <div className="px-2 py-6 text-xs text-[#868881]">Memuat riwayat…</div>
        ) : sessions.length === 0 ? (
          <div className="px-2 py-6 text-xs text-[#868881]">
            Belum ada percakapan tersimpan.
          </div>
        ) : (
          sessions.map((sess) => {
            const active = currentSessionId === sess.id;
            return (
              <div
                key={sess.id}
                onClick={() => loadSession(sess.id)}
                className={`group flex items-center justify-between gap-2 p-3 rounded-2xl border cursor-pointer transition-all ${
                  active
                    ? 'bg-[#EAF0E9] border-[#CFDCD0] text-[#1C1D1B]'
                    : 'bg-white border-transparent hover:border-[#E8E3D9] text-[#3C3E3A]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold truncate">{sess.title}</p>
                  <p className="text-[10px] font-mono text-[#868881] mt-0.5">
                    {new Date(sess.updatedAt).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => deleteSession(e, sess.id)}
                  aria-label="Hapus sesi"
                  className="p-1.5 text-[#868881] hover:text-[#A3483F] rounded-lg opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <TrashIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-[calc(100dvh-5rem)] py-4 sm:py-6 px-3 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto min-h-[520px] h-[calc(100dvh-10.5rem)] lg:h-[calc(100dvh-8rem)] flex gap-4 sm:gap-5">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-72 shrink-0 flex-col bg-white border border-[#E7DFD2] rounded-[28px] overflow-hidden shadow-xs">
          {renderSidebarContent()}
        </aside>

        {/* Mobile History Drawer */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 flex bg-[#1B1B19]/45 backdrop-blur-md lg:hidden">
            <div className="w-80 max-w-[85vw] bg-[#FAF8F4] h-full shadow-2xl flex flex-col">
              <div className="p-4 border-b border-[#E7DFD2] flex items-center justify-between">
                <span className="font-display font-bold text-sm text-[#1B1B19]">
                  Riwayat Konsultasi
                </span>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  className="p-2 rounded-full bg-white border border-[#E7DFD2]"
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-hidden">{renderSidebarContent()}</div>
            </div>
          </div>
        )}

        {/* Main Chat Surface */}
        <section className="flex-1 min-w-0 flex flex-col bg-white border border-[#E7DFD2] rounded-[28px] overflow-hidden shadow-xs">
          {/* Top Bar */}
          <header className="px-5 sm:px-6 py-4 border-b border-[#EFEAE0] bg-[#FAF8F4]/80 backdrop-blur-md flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Riwayat konsultasi"
                className="lg:hidden p-2 rounded-xl bg-white border border-[#E7DFD2] text-[#1B1B19]"
              >
                <HistoryIcon className="w-4 h-4" />
              </button>
              <div className="w-10 h-10 rounded-full bg-[#1B1B19] text-[#FAF8F4] flex items-center justify-center shrink-0">
                <SparklesIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1B1B19] truncate">
                  AI Skincare Consultant
                </h1>
                <p className="text-[11px] text-[#5E5C56] truncate">
                  Rekomendasi katalog &amp; bahan aktif
                </p>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#ECF1EC] border border-[#CED9CF] text-[11px] font-semibold text-[#364637]">
                <ShieldCheckIcon className="w-3.5 h-3.5" />
                <span>Grounded Catalog</span>
              </span>
            </div>
          </header>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#FAF8F5]/45">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[90%] sm:max-w-[78%] px-5 py-3.5 rounded-[22px] text-sm whitespace-pre-wrap leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-[#1C1D1B] text-[#FAF8F5] rounded-br-md shadow-xs'
                      : 'bg-white border border-[#E8E3D9] text-[#1C1D1B] rounded-bl-md shadow-xs'
                  }`}
                >
                  {msg.text}
                </div>

                {/* Product Recommendation Cards */}
                {msg.sender === 'ai' && msg.products && msg.products.length > 0 && (
                  <div className="mt-3 w-full grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 max-w-4xl">
                    {msg.products.map((product) => (
                      <div
                        key={product.id}
                        className="bg-white border border-[#E8E3D9] rounded-[20px] p-4 flex flex-col justify-between gap-3 shadow-xs hover:border-[#CFDCD0] transition-colors"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-16 h-16 rounded-xl bg-[#F3EFE8] p-2 flex items-center justify-center shrink-0 relative">
                            {product.imageUrl ? (
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                                className="w-full h-full object-contain mix-blend-multiply"
                              />
                            ) : (
                              <BottlePlaceholderIcon className="w-7 h-7 text-[#C2B9A9]" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#556B57] truncate">
                                {product.brand}
                              </span>
                              {product.bpomStatus === 'verified' && (
                                <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#EAF0E9] text-[#3E5040] border border-[#CFDCD0] shrink-0">
                                  BPOM
                                </span>
                              )}
                            </div>
                            <h3 className="font-display text-xs font-bold text-[#1C1D1B] line-clamp-2 mt-0.5">
                              {product.name}
                            </h3>
                            {product.price && (
                              <p className="font-mono text-xs font-bold text-[#1C1D1B] mt-1">
                                Rp {Number(product.price).toLocaleString('id-ID')}
                              </p>
                            )}
                          </div>
                        </div>

                        {product.reason && (
                          <p className="text-[11px] text-[#5C5E58] bg-[#FAF8F5] border border-[#EFECE4] rounded-xl p-2.5 leading-relaxed line-clamp-3">
                            {product.reason}
                          </p>
                        )}

                        <Link
                          href={`/products/${product.id}`}
                          className="w-full py-2 text-center text-xs font-semibold bg-[#1C1D1B] hover:bg-[#3E5040] text-[#FAF8F5] rounded-full transition-colors"
                        >
                          Lihat Detail Produk
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {/* Quick Prompt Cards (when initial state) */}
            {messages.length === 1 && !isLoading && (
              <div className="pt-2 max-w-3xl">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#5C5E58] mb-3">
                  Mulai Dengan Pertanyaan Cepat
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {QUICK_PROMPTS.map((item) => (
                    <button
                      key={item.tag}
                      type="button"
                      onClick={() => handleSend(item.prompt)}
                      className="group text-left bg-white border border-[#E8E3D9] hover:border-[#556B57] hover:bg-[#EAF0E9]/35 rounded-2xl p-4 transition-all cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#556B57]">
                          {item.tag}
                        </span>
                        <ArrowRightIcon className="w-3.5 h-3.5 text-[#868881] group-hover:text-[#3E5040]" />
                      </div>
                      <p className="text-xs font-medium text-[#1C1D1B] leading-relaxed">
                        {item.prompt}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Loading Indicator */}
            {isLoading && (
              <div className="inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-white border border-[#E8E3D9] shadow-xs">
                <ChatBubbleIcon className="w-4 h-4 text-[#556B57]" />
                <span className="text-xs text-[#5C5E58] font-medium">
                  Menyusun analisis & mencocokkan katalog
                </span>
                <div className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-[#556B57] rounded-full animate-bounce" />
                  <span
                    className="w-1.5 h-1.5 bg-[#556B57] rounded-full animate-bounce"
                    style={{ animationDelay: '150ms' }}
                  />
                  <span
                    className="w-1.5 h-1.5 bg-[#556B57] rounded-full animate-bounce"
                    style={{ animationDelay: '300ms' }}
                  />
                </div>
              </div>
            )}

            {lastFailedMessage && !isLoading && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => handleSend(lastFailedMessage)}
                  className="px-4 py-2 bg-[#FDF2F0] text-[#A3483F] border border-[#F3D4CF] text-xs font-semibold rounded-full hover:bg-[#F9E3DF] cursor-pointer"
                >
                  Coba Kirim Ulang
                </button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Composer */}
          <div className="p-4 bg-white border-t border-[#EFECE4]">
            <div className="flex items-end gap-2.5">
              <textarea
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Tanya produk atau bahan..."
                className="w-full max-h-32 min-h-[46px] bg-[#FAF8F5] border border-[#E8E3D9] rounded-2xl px-4 py-3 text-sm leading-5 text-[#1C1D1B] placeholder-[#868881] focus:outline-none focus:ring-2 focus:ring-[#556B57]/25 focus:border-[#556B57] focus:bg-white resize-none transition-all overflow-hidden"
                rows={1}
                disabled={isLoading}
                maxLength={1000}
              />
              <button
                type="button"
                onClick={() => handleSend(inputValue)}
                disabled={!inputValue.trim() || isLoading}
                aria-label="Kirim pesan"
                className="h-[46px] w-[46px] shrink-0 bg-[#1C1D1B] text-[#FAF8F5] rounded-2xl flex items-center justify-center hover:bg-[#3E5040] disabled:opacity-40 transition-colors cursor-pointer"
              >
                <SendIcon className="w-4 h-4" />
              </button>
            </div>
            <p className="text-center mt-2 text-[10px] text-[#868881]">
              Rekomendasi berbasis katalog SkinCheck & Gemini AI. Bukan pengganti saran atau diagnosis medis.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
