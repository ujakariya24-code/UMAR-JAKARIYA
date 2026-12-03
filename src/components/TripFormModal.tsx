import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { TripPayload } from '../lib/api.ts';
import type { TripDTO, TripStatus } from '../shared/types.ts';

interface TripFormModalProps {
  mode: 'create' | 'edit';
  initialTrip?: TripDTO;
  onClose: () => void;
  onSubmit: (payload: TripPayload) => Promise<void>;
}

export function TripFormModal({
  mode,
  initialTrip,
  onClose,
  onSubmit,
}: TripFormModalProps) {
  const todayIso = new Date().toISOString().slice(0, 10);

  const [tripName, setTripName] = useState(initialTrip?.tripName ?? '');
  const [groupName, setGroupName] = useState(initialTrip?.groupName ?? '');
  const [customerName, setCustomerName] = useState(initialTrip?.customerName ?? '');
  const [startDate, setStartDate] = useState(initialTrip?.startDate ?? todayIso);
  const [endDate, setEndDate] = useState(initialTrip?.endDate ?? todayIso);
  const [status, setStatus] = useState<TripStatus>(initialTrip?.status ?? 'draft');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!tripName.trim() || !groupName.trim() || !customerName.trim()) {
      setError('Mohon lengkapi nama perjalanan, nama rombongan, dan nama konsumen.');
      return;
    }
    if (!startDate || !endDate) {
      setError('Mohon tentukan tanggal mulai dan tanggal selesai perjalanan.');
      return;
    }
    if (endDate < startDate) {
      setError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        tripName: tripName.trim(),
        groupName: groupName.trim(),
        customerName: customerName.trim(),
        startDate,
        endDate,
        status,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan data perjalanan.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#071529]/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trip-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
          <div>
            <h2
              id="trip-modal-title"
              className="font-display text-lg font-bold text-[#0B1F3A]"
            >
              {mode === 'create'
                ? 'Buat Rundown Perjalanan Baru'
                : 'Ubah Informasi Perjalanan'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Identitas perjalanan dan periode kegiatan yang tampil pada halaman konsumen.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-[#0B1F3A] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="trip-name"
              className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
            >
              Nama Perjalanan <span className="text-red-600">*</span>
            </label>
            <input
              id="trip-name"
              type="text"
              required
              value={tripName}
              onChange={(e) => setTripName(e.target.value)}
              placeholder="Contoh: Study Tour & Tadabbur Alam Yogyakarta"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-[#0B1F3A] placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/10"
            />
          </div>

          <div>
            <label
              htmlFor="group-name"
              className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
            >
              Nama Rombongan <span className="text-red-600">*</span>
            </label>
            <input
              id="group-name"
              type="text"
              required
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Contoh: Rombongan SMA Islam Al-Azhar Angkatan 2026"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-[#0B1F3A] placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/10"
            />
          </div>

          <div>
            <label
              htmlFor="customer-name"
              className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
            >
              Nama Konsumen / Penanggung Jawab <span className="text-red-600">*</span>
            </label>
            <input
              id="customer-name"
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Contoh: Yayasan Pendidikan Al-Azhar / Bpk. Hendra"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-[#0B1F3A] placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/10"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="start-date"
                className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
              >
                Tanggal Mulai <span className="text-red-600">*</span>
              </label>
              <input
                id="start-date"
                type="date"
                required
                value={startDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setStartDate(val);
                  if (endDate < val) setEndDate(val);
                }}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-[#0B1F3A] tabular-nums focus:outline-none focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/10"
              />
            </div>

            <div>
              <label
                htmlFor="end-date"
                className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
              >
                Tanggal Selesai <span className="text-red-600">*</span>
              </label>
              <input
                id="end-date"
                type="date"
                required
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-[#0B1F3A] tabular-nums focus:outline-none focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/10"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="trip-status"
              className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
            >
              Status Publikasi
            </label>
            <select
              id="trip-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TripStatus)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/10"
            >
              <option value="draft">Draft (Belum dapat diakses konsumen)</option>
              <option value="published">
                Dipublikasikan (Dapat diakses melalui link &amp; QR Code)
              </option>
              {mode === 'edit' && (
                <option value="archived">
                  Diarsipkan (Dinonaktifkan dari akses konsumen)
                </option>
              )}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#E31E52] text-white text-sm font-bold hover:bg-[#C81344] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting
                ? 'Menyimpan...'
                : mode === 'create'
                ? 'Simpan & Kelola Agenda'
                : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
