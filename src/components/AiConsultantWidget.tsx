'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  products?: any[];
}

export default function AiConsultantWidget() {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith('/admin');

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initial message
  useEffect(() => {
    if (messages.length === 0) {
      setMessages([
        {
          id: '1',
          sender: 'ai',
          text: `Halo! 👋 Saya AI Consultant.\n\nSaya bisa membantu kamu mencari produk skincare berdasarkan kebutuhan kulit dan produk yang tersedia di website ini.\n\nContohnya:\n• Saya punya kulit berminyak, produk apa yang cocok?\n• Saya mencari serum untuk membantu mencerahkan kulit.\n• Produk apa yang memiliki kandungan niacinamide?\n• Apakah ada moisturizer untuk kulit sensitif?`
        }
      ]);
    }
  }, [messages.length]);

  // Scroll to bottom
  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isMinimized, isLoading]);

  if (isAdmin) return null; // Don't show in admin pages

  const toggleWidget = () => {
    if (!isOpen) {
      setIsOpen(true);
      setIsMinimized(false);
    } else {
      setIsMinimized(!isMinimized);
    }
  };

  const closeWidget = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsOpen(false);
  };

  const handleSend = async (text: string) => {
    if (!text.trim()) return;

    const newMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: text.trim(),
    };
    
    setMessages(prev => [...prev, newMsg]);
    setInputValue('');
    setIsLoading(true);

    // Get current product context if on product detail page
    const currentProductId = pathname?.startsWith('/products/') && pathname !== '/products' 
      ? pathname.split('/products/')[1] 
      : null;

    try {
      const res = await fetch('/api/ai/consult', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          message: text,
          currentProductId
        }),
      });

      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to get response');
      }

      const aiMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: data.answer || "Maaf, terjadi kesalahan saat memproses jawaban.",
        products: data.products || []
      };

      setMessages(prev => [...prev, aiMsg]);
    } catch (error: any) {
      console.error("AI Error:", error);
      const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: "Maaf, AI Consultant sedang mengalami kendala. Silakan coba lagi beberapa saat.",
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
          className={`bg-white shadow-2xl rounded-2xl border border-gray-100 flex flex-col overflow-hidden transition-all duration-300 origin-bottom-right mb-4
            ${isMinimized ? 'h-14 w-[380px] md:w-[400px]' : 'w-[calc(100vw-3rem)] h-[calc(100vh-8rem)] md:w-[400px] md:h-[600px]'}
          `}
        >
          {/* Header */}
          <div 
            className="bg-gray-900 text-white p-4 flex items-center justify-between cursor-pointer select-none"
            onClick={toggleWidget}
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
              </div>
              <div>
                <h3 className="font-bold text-sm leading-tight">AI Consultant</h3>
                <p className="text-xs text-gray-400">Asisten rekomendasi skincare</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button className="p-2 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-white/10" aria-label="Minimize AI Consultant">
                {isMinimized ? (
                   <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" /></svg>
                ) : (
                   <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                )}
              </button>
              <button 
                onClick={closeWidget} 
                className="p-2 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-white/10" 
                aria-label="Tutup AI Consultant"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
          </div>

          {!isMinimized && (
            <>
              {/* Chat Area */}
              <div className="flex-1 overflow-y-auto p-4 bg-gray-50/50 flex flex-col gap-4">
                {messages.map(msg => (
                  <div key={msg.id} className={`flex flex-col max-w-[85%] ${msg.sender === 'user' ? 'self-end items-end' : 'self-start items-start'}`}>
                    <div 
                      className={`px-4 py-3 rounded-2xl text-sm whitespace-pre-wrap ${
                        msg.sender === 'user' 
                          ? 'bg-gray-900 text-white rounded-br-sm' 
                          : 'bg-white border border-gray-100 shadow-sm text-gray-800 rounded-bl-sm'
                      }`}
                    >
                      {msg.text}
                    </div>

                    {/* Render Products if any */}
                    {msg.sender === 'ai' && msg.products && msg.products.length > 0 && (
                      <div className="mt-3 w-full flex gap-3 overflow-x-auto pb-2 snap-x">
                        {msg.products.map(product => (
                          <div key={product.id} className="min-w-[200px] w-[200px] bg-white border border-gray-200 rounded-xl p-3 shadow-sm snap-start shrink-0 flex flex-col">
                            <div className="aspect-square bg-gray-50 rounded-lg mb-2 p-2 flex items-center justify-center relative overflow-hidden">
                              {product.imageUrl ? (
                                <img src={product.imageUrl} alt={product.name} className="w-full h-full object-contain mix-blend-multiply" />
                              ) : (
                                <svg className="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                              )}
                            </div>
                            <span className="text-[10px] font-bold text-gray-400 uppercase truncate">{product.brand}</span>
                            <span className="text-xs font-bold text-gray-900 line-clamp-2 leading-tight mt-0.5">{product.name}</span>
                            {product.price && (
                               <span className="text-xs font-bold text-gray-900 mt-1">Rp {Number(product.price).toLocaleString('id-ID')}</span>
                            )}
                            {product.reason && (
                               <p className="text-[10px] text-gray-500 mt-2 line-clamp-3 leading-relaxed border-t border-gray-100 pt-2">{product.reason}</p>
                            )}
                            <Link href={`/products/${product.id}`} className="mt-3 block w-full py-1.5 text-center text-xs font-semibold bg-gray-50 hover:bg-gray-100 text-gray-900 rounded-lg transition-colors">
                              Lihat Produk
                            </Link>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                
                {isLoading && (
                  <div className="self-start px-4 py-3 rounded-2xl bg-white border border-gray-100 shadow-sm rounded-bl-sm">
                     <div className="flex items-center gap-1">
                        <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                        <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                        <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                     </div>
                  </div>
                )}
                
                {/* Quick actions for empty state */}
                {messages.length === 1 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {[
                      "🌿 Cari berdasarkan kulit",
                      "✨ Cari berdasarkan manfaat",
                      "🧴 Cari berdasarkan ingredient"
                    ].map(q => (
                      <button 
                        key={q} 
                        onClick={() => handleSend(q)}
                        className="text-xs bg-white border border-gray-200 text-gray-600 px-3 py-1.5 rounded-full hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 transition-colors shadow-sm"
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
                    placeholder="Tanya rekomendasi skincare..."
                    className="w-full max-h-32 min-h-[44px] bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 focus:bg-white resize-none"
                    rows={1}
                    disabled={isLoading}
                  />
                  <button 
                    onClick={() => handleSend(inputValue)}
                    disabled={!inputValue.trim() || isLoading}
                    className="h-11 w-11 shrink-0 bg-gray-900 text-white rounded-xl flex items-center justify-center hover:bg-gray-800 disabled:opacity-50 disabled:hover:bg-gray-900 transition-colors shadow-sm"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
                  </button>
                </div>
                <div className="text-center mt-2">
                  <span className="text-[10px] text-gray-400">AI dapat membuat kesalahan. Harap periksa kembali.</span>
                </div>
              </div>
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
          <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
        </button>
      )}
    </div>
  );
}
