'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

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

export default function AiConsultantWidget() {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith('/admin');

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);

  // Auth & Session States
  const [user, setUser] = useState<{ id: string; username: string; role: string } | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [showHistoryView, setShowHistoryView] = useState(false);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 1. Cek status login user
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
    checkAuth();
  }, [checkAuth]);

  // 2. Default Welcome Message
  const initDefaultWelcome = useCallback(() => {
    setMessages([
      {
        id: 'welcome-1',
        sender: 'ai',
        text: `Halo! 👋 Saya AI Skincare Consultant.\n\nSaya siap membantu Anda menemukan produk skincare yang cocok berdasarkan jenis kulit, keluhan, kandungan aktif, dan anggaran yang Anda miliki.\n\nContoh pertanyaan:\n• Kulit saya berminyak dan berjerawat, butuh rekomendasi serum.\n• Produk apa yang mengandung Niacinamide atau Ceramide?\n• Rekomendasi moisturizer untuk kulit sensitif dan kering.\n• Sunscreen yang tidak bikin kusam dan terverifikasi BPOM.`,
      },
    ]);
  }, []);

  useEffect(() => {
    if (messages.length === 0) {
      initDefaultWelcome();
    }
  }, [messages.length, initDefaultWelcome]);

  // 3. Scroll to bottom
  useEffect(() => {
    if (isOpen && !isMinimized && !showHistoryView) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isMinimized, isLoading, showHistoryView]);

  if (isAdmin) return null; // Sembunyikan di halaman admin

  // 4. Fetch User Sessions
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

  // 5. Muat Sesi Tertentu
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

  // 6. Buat Sesi Baru
  const startNewSession = () => {
    setCurrentSessionId(null);
    setShowHistoryView(false);
    setLastFailedMessage(null);
    initDefaultWelcome();
  };

  // 7. Hapus Sesi
  const deleteSession = async (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    if (!confirm('Hapus sesi konsultasi ini dari riwayat?')) return;
    try {
      const res = await fetch(`/api/ai/sessions/${sessionId}`, { method: 'DELETE' });
      if (res.ok) {
        setSessions(prev => prev.filter(s => s.id !== sessionId));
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

  // 8. Kirim Pesan
  const handleSend = async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userText = text.trim();
    const newMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: userText,
    };

    setMessages(prev => [...prev, newMsg]);
    setInputValue('');
    setIsLoading(true);
    setLastFailedMessage(null);

    const currentProductId = pathname?.startsWith('/products/') && pathname !== '/products' 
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

      setMessages(prev => [...prev, aiMsg]);
    } catch (error: unknown) {
      console.error('AI Error:', error);
      setLastFailedMessage(userText);
      const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: 'Maaf, AI Consultant sedang mengalami kendala jaringan atau batas kuota. Silakan tekan tombol coba lagi.',
      };
      setMessages(prev => [...prev, errorMsg]);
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
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      
      {/* Chat Window */}
      {isOpen && (
        <div 
          className={`bg-white shadow-2xl rounded-3xl border border-gray-100 flex flex-col overflow-hidden transition-all duration-300 origin-bottom-right mb-4
            ${isMinimized ? 'h-14 w-[360px] sm:w-[420px]' : 'w-[calc(100vw-2.5rem)] h-[calc(100vh-7.5rem)] sm:w-[420px] sm:h-[620px]'}
          `}
        >
          {/* Header */}
          <div 
            className="bg-gray-900 text-white p-4 flex items-center justify-between cursor-pointer select-none"
            onClick={toggleWidget}
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center shadow-sm">
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <h3 className="font-bold text-sm leading-tight flex items-center gap-1.5">
                  AI Consultant
                  {user && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  )}
                </h3>
                <p className="text-[11px] text-gray-400">
                  {user ? `@${user.username}` : 'Asisten Rekomendasi Skincare'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              {/* History Button (User Only) */}
              {user && (
                <button
                  onClick={() => {
                    if (!showHistoryView) fetchSessions();
                    setShowHistoryView(!showHistoryView);
                  }}
                  className={`p-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1 ${
                    showHistoryView ? 'bg-emerald-600 text-white' : 'text-gray-300 hover:text-white hover:bg-white/10'
                  }`}
                  title="Riwayat Percakapan"
                  aria-label="Riwayat Percakapan"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </button>
              )}

              {/* New Chat Button */}
              <button
                onClick={startNewSession}
                className="p-1.5 text-xs text-gray-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                title="Mulai Sesi Baru"
                aria-label="Mulai Sesi Baru"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </button>

              {/* Minimize */}
              <button 
                onClick={toggleWidget}
                className="p-1.5 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-white/10" 
                aria-label="Minimize AI Consultant"
              >
                {isMinimized ? (
                   <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" /></svg>
                ) : (
                   <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                )}
              </button>

              {/* Close */}
              <button 
                onClick={closeWidget} 
                className="p-1.5 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-white/10" 
                aria-label="Tutup AI Consultant"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
          </div>

          {!isMinimized && (
            <>
              {/* History View (Drawer) */}
              {showHistoryView ? (
                <div className="flex-1 overflow-y-auto p-4 bg-gray-50 flex flex-col gap-3">
                  <div className="flex items-center justify-between pb-2 border-b border-gray-200">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-600">
                      Riwayat Konsultasi
                    </h4>
                    <button
                      onClick={startNewSession}
                      className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                    >
                      + Sesi Baru
                    </button>
                  </div>

                  {isLoadingSessions ? (
                    <div className="py-8 text-center text-xs text-gray-400">
                      Memuat riwayat sesi...
                    </div>
                  ) : sessions.length === 0 ? (
                    <div className="py-12 text-center text-gray-400 text-xs">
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
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-950 font-semibold'
                              : 'bg-white border-gray-100 hover:border-gray-300 text-gray-800'
                          }`}
                        >
                          <div className="flex-1 pr-2 overflow-hidden">
                            <p className="text-xs font-bold truncate">{sess.title}</p>
                            <p className="text-[10px] text-gray-400 mt-0.5">
                              {new Date(sess.updatedAt).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </p>
                          </div>
                          <button
                            onClick={(e) => deleteSession(e, sess.id)}
                            className="p-1.5 text-gray-300 hover:text-red-500 rounded-lg hover:bg-red-50 transition-colors opacity-0 group-hover:opacity-100"
                            title="Hapus Sesi"
                            aria-label="Hapus Sesi"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    onClick={() => setShowHistoryView(false)}
                    className="mt-auto py-2.5 text-center text-xs font-bold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-100 transition-colors"
                  >
                    Kembali ke Obrolan
                  </button>
                </div>
              ) : (
                /* Regular Chat View */
                <>
                  {/* Guest Notice Banner */}
                  {!user && (
                    <div className="bg-emerald-50/80 border-b border-emerald-100 px-4 py-2 flex items-center justify-between text-[11px] text-emerald-800">
                      <span>💡 Anda berkonsultasi sebagai Tamu.</span>
                      <Link href="/login" className="font-bold underline hover:text-emerald-950">
                        Masuk
                      </Link>
                    </div>
                  )}

                  {/* Chat Area */}
                  <div className="flex-1 overflow-y-auto p-4 bg-gray-50/40 flex flex-col gap-4">
                    {messages.map(msg => (
                      <div key={msg.id} className={`flex flex-col max-w-[88%] ${msg.sender === 'user' ? 'self-end items-end' : 'self-start items-start'}`}>
                        <div 
                          className={`px-4 py-3 rounded-2xl text-xs sm:text-sm whitespace-pre-wrap leading-relaxed ${
                            msg.sender === 'user' 
                              ? 'bg-gray-900 text-white rounded-br-sm shadow-sm' 
                              : 'bg-white border border-gray-100 shadow-sm text-gray-800 rounded-bl-sm'
                          }`}
                        >
                          {msg.text}
                        </div>

                        {/* Render Products if any */}
                        {msg.sender === 'ai' && msg.products && msg.products.length > 0 && (
                          <div className="mt-3 w-full flex gap-3 overflow-x-auto pb-2 snap-x">
                            {msg.products.map(product => (
                              <div key={product.id} className="min-w-[210px] w-[210px] bg-white border border-gray-200 rounded-2xl p-3 shadow-sm snap-start shrink-0 flex flex-col justify-between">
                                <div>
                                  <div className="aspect-square bg-gray-50 rounded-xl mb-2.5 p-2 flex items-center justify-center relative overflow-hidden">
                                    {product.imageUrl ? (
                                      <img src={product.imageUrl} alt={product.name} className="w-full h-full object-contain mix-blend-multiply" />
                                    ) : (
                                      <svg className="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                    )}
                                    {product.bpomStatus === 'verified' && (
                                      <span className="absolute top-2 left-2 bg-emerald-100 text-emerald-800 text-[9px] font-bold px-1.5 py-0.5 rounded-md">
                                        BPOM ✓
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block truncate">{product.brand}</span>
                                  <h5 className="text-xs font-bold text-gray-900 line-clamp-2 leading-tight mt-0.5">{product.name}</h5>
                                  {product.price && (
                                    <span className="text-xs font-extrabold text-emerald-700 block mt-1.5">
                                      Rp {Number(product.price).toLocaleString('id-ID')}
                                    </span>
                                  )}
                                  {product.reason && (
                                    <p className="text-[10px] text-gray-500 mt-2 line-clamp-3 leading-relaxed border-t border-gray-100 pt-2 bg-gray-50/60 p-1.5 rounded-lg">
                                      {product.reason}
                                    </p>
                                  )}
                                </div>
                                <Link 
                                  href={`/products/${product.id}`} 
                                  className="mt-3 block w-full py-2 text-center text-xs font-bold bg-gray-900 hover:bg-gray-800 text-white rounded-xl transition-all shadow-sm"
                                >
                                  Lihat Detail
                                </Link>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                    
                    {/* Loading State */}
                    {isLoading && (
                      <div className="self-start px-4 py-3 rounded-2xl bg-white border border-gray-100 shadow-sm rounded-bl-sm flex items-center gap-2">
                        <span className="text-xs text-gray-500 font-medium">AI sedang menyusun analisa</span>
                        <div className="flex items-center gap-1">
                          <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                          <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                          <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                        </div>
                      </div>
                    )}

                    {/* Retry Button if Failed */}
                    {lastFailedMessage && !isLoading && (
                      <div className="self-center">
                        <button
                          onClick={() => handleSend(lastFailedMessage)}
                          className="px-4 py-2 bg-red-50 text-red-700 border border-red-200 text-xs font-bold rounded-xl hover:bg-red-100 transition-colors flex items-center gap-1.5"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                          </svg>
                          Coba Kirim Ulang
                        </button>
                      </div>
                    )}
                    
                    {/* Quick suggestion prompt pills */}
                    {messages.length === 1 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {[
                          "Serum untuk kulit berminyak & jerawat",
                          "Moisturizer untuk kulit kering sensitif",
                          "Produk pencerah berbahan Niacinamide",
                          "Sunscreen terdaftar BPOM"
                        ].map(q => (
                          <button 
                            key={q} 
                            onClick={() => handleSend(q)}
                            className="text-[11px] bg-white border border-gray-200 text-gray-700 px-3 py-1.5 rounded-full hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 transition-colors shadow-sm text-left"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>

                  {/* Input Area */}
                  <div className="p-3 bg-white border-t border-gray-100">
                    <div className="relative flex items-end gap-2">
                      <textarea
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Ketik pertanyaan atau keluhan kulit Anda..."
                        className="w-full max-h-32 min-h-[44px] bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white resize-none"
                        rows={1}
                        disabled={isLoading}
                        maxLength={1000}
                      />
                      <button 
                        onClick={() => handleSend(inputValue)}
                        disabled={!inputValue.trim() || isLoading}
                        className="h-11 w-11 shrink-0 bg-gray-900 text-white rounded-2xl flex items-center justify-center hover:bg-gray-800 disabled:opacity-40 disabled:hover:bg-gray-900 transition-colors shadow-sm"
                        aria-label="Kirim Pesan"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                        </svg>
                      </button>
                    </div>
                    <div className="text-center mt-2 flex items-center justify-center gap-1 text-[10px] text-gray-400">
                      <span>Rekomendasi berbasis database & Gemini AI. Bukan pengganti saran medis.</span>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* Floating Button */}
      {!isOpen && (
        <button
          onClick={toggleWidget}
          className="group w-14 h-14 bg-gray-900 hover:bg-gray-800 rounded-full shadow-2xl flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
          aria-label="Buka AI Consultant"
        >
          <div className="absolute -top-10 bg-gray-900 text-white text-xs font-bold px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-lg">
            Tanya AI Consultant
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-gray-900 rotate-45"></div>
          </div>
          <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
        </button>
      )}
    </div>
  );
}
