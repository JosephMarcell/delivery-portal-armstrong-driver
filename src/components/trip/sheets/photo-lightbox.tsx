'use client';

import { X } from 'lucide-react';

interface PhotoLightboxProps {
  imageUrl: string | null;
  caption?: string | null;
  onClose: () => void;
}

export function PhotoLightbox({ imageUrl, caption, onClose }: PhotoLightboxProps) {
  if (!imageUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau Foto POD"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-[448px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3.5 py-2.5">
          <p className="truncate text-xs font-extrabold text-slate-900">
            {caption ?? 'Foto Bukti Serah Terima (POD)'}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup foto"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-50 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={caption ?? 'Foto POD'}
            className="max-h-[74vh] w-auto rounded-xl object-contain"
          />
        </div>
      </div>
    </div>
  );
}
