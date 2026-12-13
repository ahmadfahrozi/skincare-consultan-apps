'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BottlePlaceholderIcon,
  ChatBubbleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CloseIcon,
  HistoryIcon,
  MaximizeIcon,
  PlusIcon,
  SendIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TrashIcon,
} from './ui/Icons';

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

const DEFAULT_WIDGET_WELCOME: ChatMessage = {
  id: 'welcome-1',
  sender: 'ai',
  text: 'Halo! Saya AI Skincare Consultant SkinCheck.\n\nTanyakan kecocokan produk berdasarkan jenis kulit, keluhan, kandungan aktif, atau anggaran Anda.',
};

export default function AiConsultantWidget() {
  const pathname = usePathname();
  const isHiddenRoute = pathname?.startsWith('/admin') || pathname?.startsWith('/consultant');

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([DEFAULT_WIDGET_WELCOME]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);

  const [user, setUser] = useState<{ id: string; username: string; role: string } | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [showHistoryView, setShowHistoryView] = useState(false);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const checkAuth = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active) setUser(data?.user ?? null);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const initDefaultWelcome = useCallback(() => {
    setMessages([DEFAULT_WIDGET_WELCOME]);
  }, []);

  useEffect(() => {
    if (isOpen && !isMinimized && !showHistoryView) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isMinimized, isLoading, showHistoryView]);

  // Listen to global open-ai custom events (e.g. from Product Detail)
  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<{ prompt?: string }>;
      setIsOpen(true);
      setIsMinimized(false);
      setShowHistoryView(false);
      if (custom.detail?.prompt) {
        setInputValue(custom.detail.prompt);
      }
      void checkAuth();
    };
    window.addEventListener('skincheck:open-ai', handler);
    return () => window.removeEventListener('skincheck:open-ai', handler);
  }, [checkAuth]);

  if (isHiddenRoute) return null;

  const fetchSessions = async () => {
    if (!user) return;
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
  };

  const loadSession = async (sessionId: string) => {
    setIsLoading(true);
    setShowHistoryView(false);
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
        setMessages(loadedMsgs.length > 0 ? loadedMsgs : []);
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
    setShowHistoryView(false);
    setLastFailedMessage(null);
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

  const toggleWidget = () => {
    if (!isOpen) {
      setIsOpen(true);
      setIsMinimized(false);
      checkAuth();
    } else {
      setIsMinimized(!isMinimized);
    }
  };

  const closeWidget = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsOpen(false);
  };

  const handleSend = async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userText = text.trim();
    const newMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: userText,
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputValue('');
    setIsLoading(true);
    setLastFailedMessage(null);

    const currentProductId =
      pathname?.startsWith('/products/') && pathname !== '/products'
        ? pathname.split('/products/')[1]
        : null;

    try {
      const res = await fetch('/api/ai/consult', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          currentProductId,
          sessionId: currentSessionId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memproses konsultasi.');
      }

      if (data.sessionId && !currentSessionId) {
        setCurrentSessionId(data.sessionId);
      }

      const aiMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: data.answer || 'Maaf, saya belum dapat menyusun rekomendasi saat ini.',
        products: data.products || [],
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (error: unknown) {
      console.error('AI Error:', error);
      setLastFailedMessage(userText);
      const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: 'Maaf, AI Consultant sedang mengalami kendala jaringan atau batas kuota. Silakan tekan tombol coba lagi.',
      };
      setMessages((prev) => [...prev, errorMsg]);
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

  return (
    <div className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-50 flex flex-col items-end">
      {/* Chat Window */}
      {isOpen && (
        <div
          className={`bg-[#FAF8F4] shadow-2xl rounded-[26px] border border-[#E7DFD2] flex flex-col overflow-hidden transition-all duration-300 origin-bottom-right mb-3 ${
            isMinimized
              ? 'h-14 w-[calc(100vw-2rem)] sm:w-[400px]'
              : 'w-[calc(100vw-2rem)] h-[calc(100dvh-11rem)] sm:w-[410px] sm:h-[600px]'
          }`}
        >
          {/* Header */}
          <div
            className="bg-[#1B1B19] text-[#FAF8F4] px-4 py-3.5 flex items-center justify-between cursor-pointer select-none"
            onClick={toggleWidget}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 bg-[#4A5D4B] rounded-full flex items-center justify-center shrink-0">
                <SparklesIcon className="w-4 h-4 text-[#FAF8F4]" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-bold text-sm leading-tight flex items-center gap-1.5">
                  <span>AI Consultant</span>
                  {user && <span className="w-1.5 h-1.5 rounded-full bg-[#A8C1AA]" />}
                </h3>
                <p className="text-[11px] text-[#B6B9B2] truncate">
                  {user ? `@${user.username}` : 'Asisten Skincare & BPOM'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              <Link
                href="/consultant"
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-[#B6B9B2] hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                title="Buka Layar Penuh"
                aria-label="Buka Layar Penuh"
              >
                <MaximizeIcon className="w-3.5 h-3.5" />
              </Link>

              {user && (
                <button
                  type="button"
                  onClick={() => {
                    if (!showHistoryView) fetchSessions();
                    setShowHistoryView(!showHistoryView);
                  }}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    showHistoryView
                      ? 'bg-[#556B57] text-white'
                      : 'text-[#B6B9B2] hover:text-white hover:bg-white/10'
                  }`}
                  title="Riwayat Percakapan"
                  aria-label="Riwayat Percakapan"
                >
                  <HistoryIcon className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={startNewSession}
                className="p-1.5 text-[#B6B9B2] hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                title="Mulai Sesi Baru"
                aria-label="Mulai Sesi Baru"
              >
                <PlusIcon className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={toggleWidget}
                className="p-1.5 text-[#B6B9B2] hover:text-white transition-colors rounded-lg hover:bg-white/10 cursor-pointer"
                aria-label="Minimize AI Consultant"
              >
                {isMinimized ? (
                  <ChevronUpIcon className="w-4 h-4" />
                ) : (
                  <ChevronDownIcon className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={closeWidget}
                className="p-1.5 text-[#B6B9B2] hover:text-white transition-colors rounded-lg hover:bg-white/10 cursor-pointer"
                aria-label="Tutup AI Consultant"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <>
              {showHistoryView ? (
                <div className="flex-1 overflow-y-auto p-4 bg-[#FAF8F5] flex flex-col gap-3">
                  <div className="flex items-center justify-between pb-2 border-b border-[#E8E3D9]">
                    <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#5C5E58]">
                      Riwayat Konsultasi
                    </h4>
                    <button
                      type="button"
                      onClick={startNewSession}
                      className="text-xs font-bold text-[#3E5040] hover:underline cursor-pointer"
                    >
                      + Sesi Baru
                    </button>
                  </div>

                  {isLoadingSessions ? (
                    <div className="py-8 text-center text-xs text-[#868881]">
                      Memuat riwayat sesi...
                    </div>
                  ) : sessions.length === 0 ? (
                    <div className="py-12 text-center text-[#868881] text-xs">
                      Belum ada riwayat sesi tersimpan.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {sessions.map((sess) => (
                        <div
                          key={sess.id}
                          onClick={() => loadSession(sess.id)}
                          className={`p-3 rounded-2xl border text-left cursor-pointer transition-all flex items-center justify-between group ${
                            currentSessionId === sess.id
                              ? 'bg-[#EAF0E9] border-[#CFDCD0] text-[#1C1D1B] font-semibold'
                              : 'bg-white border-[#E8E3D9] hover:border-[#CFC7B8] text-[#1C1D1B]'
                          }`}
                        >
                          <div className="flex-1 pr-2 overflow-hidden">
                            <p className="text-xs font-bold truncate">{sess.title}</p>
                            <p className="text-[10px] font-mono text-[#868881] mt-0.5">
                              {new Date(sess.updatedAt).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => deleteSession(e, sess.id)}
                            className="p-1.5 text-[#868881] hover:text-[#A3483F] rounded-lg opacity-0 group-hover:opacity-100 cursor-pointer"
                            title="Hapus Sesi"
                            aria-label="Hapus Sesi"
                          >
                            <TrashIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowHistoryView(false)}
                    className="mt-auto py-2.5 text-center text-xs font-semibold text-[#1C1D1B] bg-white border border-[#E8E3D9] rounded-full hover:bg-[#F3EFE8] transition-colors cursor-pointer"
                  >
                    Kembali ke Obrolan
                  </button>
                </div>
              ) : (
                <>
                  {!user && (
                    <div className="bg-[#EAF0E9] border-b border-[#CFDCD0] px-4 py-2 flex items-center justify-between text-[11px] text-[#3E5040]">
                      <span>Mode Tamu — masuk untuk simpan riwayat</span>
                      <Link href="/login" className="font-bold underline">
                        Masuk
                      </Link>
                    </div>
                  )}

                  {/* Chat Area */}
                  <div className="flex-1 overflow-y-auto p-4 bg-[#FAF8F5] flex flex-col gap-4">
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex flex-col max-w-[92%] sm:max-w-[88%] min-w-0 ${
                          msg.sender === 'user' ? 'self-end items-end' : 'self-start items-start'
                        }`}
                      >
                        <div
                          className={`px-4 py-3 rounded-2xl text-xs sm:text-sm whitespace-pre-wrap leading-relaxed ${
                            msg.sender === 'user'
                              ? 'bg-[#1C1D1B] text-[#FAF8F5] rounded-br-sm'
                              : 'bg-white border border-[#E8E3D9] text-[#1C1D1B] rounded-bl-sm shadow-xs'
                          }`}
                        >
                          {msg.text}
                        </div>

                        {msg.sender === 'ai' && msg.products && msg.products.length > 0 && (
                          <div className="mt-2.5 w-full flex gap-2.5 overflow-x-auto pb-2 snap-x">
                            {msg.products.map((product) => (
                              <div
                                key={product.id}
                                className="min-w-[205px] w-[205px] bg-white border border-[#E8E3D9] rounded-2xl p-3 shadow-xs snap-start shrink-0 flex flex-col justify-between"
                              >
                                <div>
                                  <div className="aspect-square bg-[#F3EFE8] rounded-xl mb-2.5 p-2 flex items-center justify-center relative overflow-hidden">
                                    {product.imageUrl ? (
                                      <img
                                        src={product.imageUrl}
                                        alt={product.name}
                                        className="w-full h-full object-contain mix-blend-multiply"
                                      />
                                    ) : (
                                      <BottlePlaceholderIcon className="w-8 h-8 text-[#C2B9A9]" />
                                    )}
                                    {product.bpomStatus === 'verified' && (
                                      <span className="absolute top-2 left-2 bg-[#EAF0E9] border border-[#CFDCD0] text-[#3E5040] text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-0.5">
                                        <ShieldCheckIcon className="w-2.5 h-2.5" />
                                        BPOM
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[10px] font-bold text-[#556B57] uppercase tracking-wider block truncate">
                                    {product.brand}
                                  </span>
                                  <h5 className="font-display text-xs font-bold text-[#1C1D1B] line-clamp-2 leading-tight mt-0.5">
                                    {product.name}
                                  </h5>
                                  {product.price && (
                                    <span className="font-mono text-xs font-bold text-[#1C1D1B] block mt-1">
                                      Rp {Number(product.price).toLocaleString('id-ID')}
                                    </span>
                                  )}
                                  {product.reason && (
                                    <p className="text-[10px] text-[#5C5E58] mt-2 line-clamp-3 leading-relaxed border-t border-[#EFECE4] pt-2">
                                      {product.reason}
                                    </p>
                                  )}
                                </div>
                                <Link
                                  href={`/products/${product.id}`}
                                  className="mt-3 block w-full py-2 text-center text-xs font-semibold bg-[#1C1D1B] hover:bg-[#3E5040] text-[#FAF8F5] rounded-full transition-colors"
                                >
                                  Lihat Detail
                                </Link>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}

                    {isLoading && (
                      <div className="self-start px-4 py-3 rounded-2xl bg-white border border-[#E8E3D9] shadow-xs rounded-bl-sm flex items-center gap-2">
                        <span className="text-xs text-[#5C5E58] font-medium">
                          AI sedang menyusun analisa
                        </span>
                        <div className="flex items-center gap-1">
                          <div className="w-1.5 h-1.5 bg-[#556B57] rounded-full animate-bounce" />
                          <div
                            className="w-1.5 h-1.5 bg-[#556B57] rounded-full animate-bounce"
                            style={{ animationDelay: '150ms' }}
                          />
                          <div
                            className="w-1.5 h-1.5 bg-[#556B57] rounded-full animate-bounce"
                            style={{ animationDelay: '300ms' }}
                          />
                        </div>
                      </div>
                    )}

                    {lastFailedMessage && !isLoading && (
                      <div className="self-center">
                        <button
                          type="button"
                          onClick={() => handleSend(lastFailedMessage)}
                          className="px-4 py-2 bg-[#FDF2F0] text-[#A3483F] border border-[#F3D4CF] text-xs font-semibold rounded-full hover:bg-[#F9E3DF] cursor-pointer"
                        >
                          Coba Kirim Ulang
                        </button>
                      </div>
                    )}

                    {messages.length === 1 && (
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {[
                          'Serum untuk kulit berminyak & jerawat',
                          'Moisturizer untuk kulit kering sensitif',
                          'Produk pencerah berbahan Niacinamide',
                          'Sunscreen terdaftar BPOM',
                        ].map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => handleSend(q)}
                            className="text-[11px] bg-white border border-[#E8E3D9] text-[#1C1D1B] px-3 py-1.5 rounded-full hover:bg-[#EAF0E9] hover:border-[#CFDCD0] hover:text-[#3E5040] transition-colors text-left cursor-pointer"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>

                  {/* Input Area */}
                  <div className="p-3 bg-white border-t border-[#E8E3D9]">
                    <div className="relative flex items-end gap-2">
                      <textarea
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Ketik pertanyaan atau keluhan kulit Anda..."
                        className="w-full max-h-28 min-h-[42px] bg-[#FAF8F5] border border-[#E8E3D9] rounded-2xl px-4 py-2.5 text-xs sm:text-sm text-[#1C1D1B] placeholder-[#868881] focus:outline-none focus:ring-2 focus:ring-[#556B57]/25 focus:border-[#556B57] focus:bg-white resize-none"
                        rows={1}
                        disabled={isLoading}
                        maxLength={1000}
                      />
                      <button
                        type="button"
                        onClick={() => handleSend(inputValue)}
                        disabled={!inputValue.trim() || isLoading}
                        className="h-10 w-10 shrink-0 bg-[#1C1D1B] text-white rounded-xl flex items-center justify-center hover:bg-[#3E5040] disabled:opacity-40 transition-colors cursor-pointer"
                        aria-label="Kirim Pesan"
                      >
                        <SendIcon className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-center mt-1.5 text-[10px] text-[#868881]">
                      Rekomendasi berbasis katalog & Gemini AI. Bukan saran medis.
                    </p>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* Floating Launcher Button (Desktop/Laptop; mobile uses bottom nav AI Chat + OpenAiButton events) */}
      {!isOpen && (
        <button
          type="button"
          onClick={toggleWidget}
          className="hidden lg:flex group relative w-14 h-14 glass-dark text-[#FAF8F4] hover:bg-[#1B1B19] rounded-full shadow-xl items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
          aria-label="Buka AI Consultant"
        >
          <div className="hidden sm:block absolute -top-10 bg-[#1B1B19] text-[#FAF8F4] text-xs font-semibold px-3 py-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-lg">
            AI Consultant
          </div>
          <ChatBubbleIcon className="w-6 h-6" />
        </button>
      )}
    </div>
  );
}
