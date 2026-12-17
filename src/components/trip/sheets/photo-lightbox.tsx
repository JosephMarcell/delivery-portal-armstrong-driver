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
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau Foto POD"
    >
      <div className="flex items-center justify-between gap-2 pb-3 text-white">
        <p className="truncate text-xs font-bold text-slate-200">
          {caption ?? 'Foto Bukti Serah Terima (POD)'}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup foto"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="flex flex-1 items-center justify-center overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={caption ?? 'Foto POD'}
          className="max-h-full max-w-full rounded-2xl object-contain shadow-2xl"
        />
      </div>
    </div>
  );
}
