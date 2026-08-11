import { Download, ExternalLink, X } from 'lucide-react';
import React from 'react';

interface ProofModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string | null;
  title?: string;
}

export const ProofModal: React.FC<ProofModalProps> = ({ isOpen, onClose, imageUrl, title = 'صورة إثبات المعاملة' }) => {
  if (!isOpen || !imageUrl) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in" dir="rtl">
      <div className="relative w-full max-w-3xl rounded-2xl bg-white dark:bg-zinc-900 shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 px-6 py-4 bg-zinc-50 dark:bg-zinc-900/50">
          <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            <span>📷</span> {title}
          </h3>
          <div className="flex items-center gap-2">
            <a
              href={imageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 transition"
              title="فتح في نافذة جديدة"
            >
              <ExternalLink className="w-5 h-5" />
            </a>
            <a
              href={imageUrl}
              download
              className="p-2 text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 transition"
              title="تنزيل الملف"
            >
              <Download className="w-5 h-5" />
            </a>
            <button
              onClick={onClose}
              className="p-2 text-zinc-500 hover:text-red-600 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-auto flex items-center justify-center bg-zinc-950/5 min-h-[300px]">
          {imageUrl.endsWith('.pdf') ? (
            <iframe src={imageUrl} className="w-full h-[600px] rounded-lg border" title="PDF Proof" />
          ) : (
            <img
              src={imageUrl}
              alt="صورة إثبات"
              className="max-h-[70vh] w-auto max-w-full rounded-xl object-contain shadow-md"
            />
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-zinc-200 dark:border-zinc-800 px-6 py-3 bg-zinc-50 dark:bg-zinc-900 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-900 text-white font-medium transition cursor-pointer text-sm"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
