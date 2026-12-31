'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  FileSignature,
  ImagePlus,
  Loader2,
  MapPin,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import type { OrderTrackingTimeline } from '@/lib/delivery-progress/types';
import { captureCurrentPosition } from '@/lib/geo/geolocation';
import { processPodPhoto } from '@/lib/media/pod-photo';
import { PodCameraCapture } from './pod-camera-capture';

interface PodFormProps {
  shipmentNo: string;
  driverName?: string | null;
  stop: OrderTrackingTimeline;
  submitting: boolean;
  onPreviewPhoto: (url: string, caption: string) => void;
  onSubmit: (data: {
    receivedByName: string;
    notes: string | null;
    photoBlob: Blob;
    photoPreviewUrl: string;
    latitude: number | null;
    longitude: number | null;
  }) => Promise<void>;
}

export function PodForm({
  shipmentNo,
  driverName = null,
  stop,
  submitting,
  onPreviewPhoto,
  onSubmit,
}: PodFormProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [receivedByName, setReceivedByName] = useState(
    stop.customerContactPerson ?? '',
  );
  const [notes, setNotes] = useState('');
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoSizeKb, setPhotoSizeKb] = useState<number | null>(null);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [pickerSheetOpen, setPickerSheetOpen] = useState(false);

  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );
  const [gpsStatus, setGpsStatus] = useState<'detecting' | 'ready' | 'unavailable'>(
    'detecting',
  );
  const [gpsMessage, setGpsMessage] = useState<string>('Mendeteksi lokasi GPS...');
  const [formError, setFormError] = useState<string | null>(null);

  const detectGps = async (): Promise<{ latitude: number; longitude: number } | null> => {
    setGpsStatus('detecting');
    setGpsMessage('Mendeteksi koordinat GPS...');
    const res = await captureCurrentPosition(8000);
    if (res.ok) {
      const nextCoords = { latitude: res.latitude, longitude: res.longitude };
      setCoords(nextCoords);
      setGpsStatus('ready');
      setGpsMessage(
        `${res.latitude.toFixed(5)}, ${res.longitude.toFixed(5)} (±${res.accuracyMeters}m)`,
      );
      return nextCoords;
    }
    setGpsStatus('unavailable');
    setGpsMessage(res.error);
    return null;
  };

  useEffect(() => {
    let active = true;
    void captureCurrentPosition(8000).then((res) => {
      if (!active) return;
      if (res.ok) {
        setCoords({ latitude: res.latitude, longitude: res.longitude });
        setGpsStatus('ready');
        setGpsMessage(
          `${res.latitude.toFixed(5)}, ${res.longitude.toFixed(5)} (±${res.accuracyMeters}m)`,
        );
      } else {
        setGpsStatus('unavailable');
        setGpsMessage(res.error);
      }
    });

    return () => {
      active = false;
      if (previewUrlRef.current?.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const processSelectedFile = async (file: File) => {
    setFormError(null);
    setCameraOpen(false);
    setProcessingPhoto(true);
    try {
      const effectiveCoords = coords ?? (await detectGps());
      let locationLines: string[] = [];

      if (effectiveCoords) {
        const geoRes = await fetch(
          `/api/driver/reverse-geocode?lat=${encodeURIComponent(
            effectiveCoords.latitude,
          )}&lng=${encodeURIComponent(effectiveCoords.longitude)}`,
          { cache: 'no-store' },
        )
          .then((r) => r.json())
          .catch(() => null);

        if (Array.isArray(geoRes?.data?.lines)) {
          locationLines = geoRes.data.lines.filter(
            (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0,
          );
        }
      }

      const processed = await processPodPhoto(file, {
        shipmentNo,
        doNumber: stop.deliveryNo,
        batchNo: stop.isMultiBatch ? (stop.batchNo ?? null) : null,
        customerName: stop.customerName,
        driverName,
        capturedAtIso: new Date().toISOString(),
        latitude: effectiveCoords?.latitude ?? null,
        longitude: effectiveCoords?.longitude ?? null,
        locationLines,
      });

      if (previewUrlRef.current?.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
      previewUrlRef.current = processed.previewUrl;
      setPhotoBlob(processed.blob);
      setPhotoPreviewUrl(processed.previewUrl);
      setPhotoSizeKb(Math.max(1, Math.round(processed.sizeBytes / 1024)));
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Gagal memproses foto surat jalan. Coba ambil ulang.',
      );
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processSelectedFile(file);
  };

  const clearPhoto = () => {
    if (previewUrlRef.current?.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = null;
    setPhotoBlob(null);
    setPhotoPreviewUrl(null);
    setPhotoSizeKb(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const receiver = receivedByName.trim();
    if (!receiver) {
      setFormError('Nama penerima / PIC customer wajib diisi.');
      return;
    }
    if (!photoBlob || !photoPreviewUrl) {
      setFormError('Foto surat jalan (DO) wajib diambil terlebih dahulu.');
      return;
    }

    try {
      await onSubmit({
        receivedByName: receiver,
        notes: notes.trim() || null,
        photoBlob,
        photoPreviewUrl,
        latitude: coords?.latitude ?? null,
        longitude: coords?.longitude ?? null,
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal mengirim bukti POD.',
      );
    }
  };

  const receiverSuggestions = Array.from(
    new Set(
      [
        stop.customerContactPerson ? `${stop.customerContactPerson} - Receiving` : null,
        'PIC Gudang Receiving',
        'Admin WH Customer',
        'Pos Security Gate',
      ].filter((x): x is string => Boolean(x)),
    ),
  );

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border-2 border-blue-600/30 bg-white p-4 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">
            Form Bukti Serah Terima (POD)
          </h3>
          <p className="text-[11px] text-slate-500">
            Isi nama penerima &amp; ambil foto surat jalan DO {stop.deliveryNo}
          </p>
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
          <FileSignature className="h-4 w-4" />
        </span>
      </div>

      {/* 1. Nama Penerima */}
      <div>
        <label
          htmlFor="pod-receiver-name"
          className="mb-1.5 block text-xs font-extrabold text-slate-800"
        >
          1. Nama Penerima / PIC Customer <span className="text-rose-600">*</span>
        </label>
        <input
          id="pod-receiver-name"
          type="text"
          maxLength={150}
          value={receivedByName}
          onChange={(e) => setReceivedByName(e.target.value)}
          placeholder="Contoh: Bpk. Hendra - Receiving"
          className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-xs font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {receiverSuggestions.map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => setReceivedByName(label)}
              className="rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-200"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Foto Surat Jalan (Live Camera atau Pilih File/Galeri + Watermark) */}
      <div>
        <label className="mb-1.5 block text-xs font-extrabold text-slate-800">
          2. Foto Surat Jalan &amp; Barang <span className="text-rose-600">*</span>
        </label>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoChange}
          className="hidden"
        />

        {processingPhoto ? (
          <div className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-blue-300 bg-blue-50/70 p-4 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-blue-700" />
            <p className="text-xs font-bold text-blue-900">
              Menyematkan watermark waktu &amp; GPS...
            </p>
          </div>
        ) : cameraOpen ? (
          <PodCameraCapture
            onCapture={(file) => void processSelectedFile(file)}
            onClose={() => setCameraOpen(false)}
          />
        ) : photoPreviewUrl ? (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() =>
                onPreviewPhoto(photoPreviewUrl, `POD ${stop.deliveryNo} — ${stop.customerName}`)
              }
              className="block w-full bg-slate-50 focus:outline-none"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoPreviewUrl}
                alt={`Foto POD ${stop.deliveryNo}`}
                className="max-h-56 w-full object-cover"
              />
            </button>
            <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-white px-3 py-2.5 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Siap Kirim ({photoSizeKb} KB)
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPickerSheetOpen(true)}
                  className="font-bold text-blue-700 hover:underline"
                >
                  Ganti Foto
                </button>
                <button
                  type="button"
                  onClick={clearPhoto}
                  aria-label="Hapus foto POD"
                  className="inline-flex items-center gap-1 font-bold text-rose-600 hover:underline"
                >
                  <Trash2 className="h-3 w-3" />
                  Hapus
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setPickerSheetOpen(true)}
            className="flex min-h-[112px] w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/60 px-4 py-4 text-center text-blue-900 transition hover:bg-blue-100/60"
          >
            <Camera className="h-7 w-7 text-blue-700" />
            <span className="text-xs font-extrabold">Tambah Foto Surat Jalan</span>
            <span className="text-[10px] font-medium text-blue-700">
              Ambil foto langsung atau pilih dari file / galeri
            </span>
          </button>
        )}

        {pickerSheetOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            onClick={() => setPickerSheetOpen(false)}
          >
            <div
              className="w-full max-w-[448px] space-y-2 rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="px-1 pb-1 text-xs font-extrabold text-slate-900">
                Sumber Foto Surat Jalan
              </p>
              <button
                type="button"
                onClick={() => {
                  setPickerSheetOpen(false);
                  setCameraOpen(true);
                }}
                className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 text-left text-xs font-bold text-slate-900 transition hover:bg-slate-50"
              >
                <Camera className="h-4 w-4 shrink-0 text-blue-700" />
                <span>Ambil Foto Langsung (Kamera)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPickerSheetOpen(false);
                  fileInputRef.current?.click();
                }}
                className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 text-left text-xs font-bold text-slate-900 transition hover:bg-slate-50"
              >
                <ImagePlus className="h-4 w-4 shrink-0 text-slate-600" />
                <span>Pilih dari File / Galeri</span>
              </button>
              <button
                type="button"
                onClick={() => setPickerSheetOpen(false)}
                className="mt-1 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-600 transition hover:bg-slate-200"
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3. Status GPS */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px]">
        <div className="flex min-w-0 items-center gap-2">
          <MapPin
            className={`h-4 w-4 shrink-0 ${
              gpsStatus === 'ready'
                ? 'text-emerald-600'
                : gpsStatus === 'detecting'
                  ? 'animate-pulse text-blue-600'
                  : 'text-amber-600'
            }`}
          />
          <div className="min-w-0">
            <span className="block text-[10px] font-bold uppercase text-slate-400">
              Lokasi GPS Otomatis
            </span>
            <span className="block truncate font-mono text-[11px] font-semibold text-slate-700">
              {gpsMessage}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void detectGps()}
          disabled={gpsStatus === 'detecting'}
          className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3 w-3 ${gpsStatus === 'detecting' ? 'animate-spin' : ''}`}
          />
          GPS
        </button>
      </div>

      {/* 4. Catatan Opsional */}
      <div>
        <label
          htmlFor="pod-notes-input"
          className="mb-1.5 block text-xs font-extrabold text-slate-800"
        >
          3. Catatan Serah Terima (Opsional)
        </label>
        <textarea
          id="pod-notes-input"
          rows={2}
          maxLength={500}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Contoh: Barang diterima lengkap, palet kosong dibawa kembali"
          className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      {formError && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting || processingPhoto}
        className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60"
      >
        {submitting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>Menyimpan POD...</span>
          </>
        ) : (
          <>
            <Send className="h-4 w-4" />
            <span>Kirim Bukti POD &amp; Selesaikan Stop</span>
          </>
        )}
      </button>
    </form>
  );
}
