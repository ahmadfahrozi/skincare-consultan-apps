'use client';
import Link from 'next/link';

interface NotificationModalProps {
  isOpen: boolean;
  type: 'success' | 'error';
  title: string;
  message: string;
  onClose: () => void;
  actionHref?: string;
  actionText?: string;
}

export default function NotificationModal({ isOpen, type, title, message, onClose, actionHref, actionText }: NotificationModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-xl w-full max-w-sm overflow-hidden flex flex-col items-center text-center p-8 space-y-4 animate-in zoom-in-95 duration-200">
        <div className={`w-20 h-20 rounded-full flex items-center justify-center ${type === 'success' ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
          {type === 'success' ? (
            <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
          ) : (
            <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
          )}
        </div>
        <div>
          <h3 className="text-xl font-bold text-gray-900">{title}</h3>
          <p className="text-gray-500 mt-2 text-sm">{message}</p>
        </div>
        <div className="w-full pt-4 flex flex-col gap-2">
          {actionHref && actionText && type === 'success' ? (
            <>
              <Link href={actionHref} onClick={onClose} className="w-full py-3.5 text-sm font-bold text-white bg-gray-900 hover:bg-gray-800 rounded-full transition-colors">
                {actionText}
              </Link>
              <button onClick={onClose} className="w-full py-3 text-sm font-bold text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-full transition-colors">
                Tutup
              </button>
            </>
          ) : (
            <button onClick={onClose} className="w-full py-3.5 text-sm font-bold text-white bg-gray-900 hover:bg-gray-800 rounded-full transition-colors">
              Mengerti
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
