import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { AgendaPayload } from '../lib/api.ts';
import { formatAgendaTime, formatIndonesianDayDate } from '../shared/format.ts';
import type { TripAgendaDTO } from '../shared/types.ts';

interface AgendaFormModalProps {
  mode: 'create' | 'edit';
  defaultDate: string;
  initialAgenda?: TripAgendaDTO;
  onClose: () => void;
  onSubmit: (payload: AgendaPayload) => Promise<void>;
}

export function AgendaFormModal({
  mode,
  defaultDate,
  initialAgenda,
  onClose,
  onSubmit,
}: AgendaFormModalProps) {
  const [activityDate, setActivityDate] = useState(
    initialAgenda?.activityDate ?? defaultDate
  );
  const [startTime, setStartTime] = useState(initialAgenda?.startTime ?? '');
  const [endTime, setEndTime] = useState(initialAgenda?.endTime ?? '');
  const [activityName, setActivityName] = useState(
    initialAgenda?.activityName ?? ''
  );
  const [activityDescription, setActivityDescription] = useState(
    initialAgenda?.activityDescription ?? ''
  );
  const [activityNote, setActivityNote] = useState(
    initialAgenda?.activityNote ?? ''
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const previewTime = startTime
    ? formatAgendaTime(startTime, endTime || null)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!activityDate) {
      setError('Tanggal kegiatan wajib diisi.');
      return;
    }
    if (!startTime) {
      setError('Waktu mulai kegiatan wajib diisi.');
      return;
    }
    if (endTime && endTime < startTime) {
      setError('Waktu selesai tidak boleh lebih awal dari waktu mulai.');
      return;
    }
    if (!activityName.trim()) {
      setError('Nama kegiatan wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        activityDate,
        startTime,
        endTime: endTime.trim() ? endTime.trim() : null,
        activityName: activityName.trim(),
        activityDescription: activityDescription.trim()
          ? activityDescription.trim()
          : null,
        activityNote: activityNote.trim() ? activityNote.trim() : null,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan agenda kegiatan.'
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
      aria-labelledby="agenda-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
          <div>
            <h2
              id="agenda-modal-title"
              className="font-display text-lg font-bold text-[#0B1F3A]"
            >
              {mode === 'create' ? 'Tambah Agenda Kegiatan' : 'Ubah Agenda Kegiatan'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Agenda akan tersusun otomatis berdasarkan tanggal dan waktu mulai.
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
              htmlFor="agenda-date"
              className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
            >
              Tanggal Kegiatan <span className="text-red-600">*</span>
            </label>
            <input
              id="agenda-date"
              type="date"
              required
              value={activityDate}
              onChange={(e) => setActivityDate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-[#0B1F3A] tabular-nums focus:outline-none focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/10"
            />
            {activityDate && (
              <p className="text-xs text-slate-500 mt-1">
                Tampil sebagai:{' '}
                <span className="font-medium text-[#0B1F3A]">
                  {formatIndonesianDayDate(activityDate)}
                </span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="agenda-start-time"
                className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
              >
                Waktu Mulai (WIB) <span className="text-red-600">*</span>
              </label>
              <input
                id="agenda-start-time"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-xl text-[#0B1F3A] tabular-nums focus:outline-none focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/10"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="agenda-end-time"
                  className="text-xs font-semibold text-[#0B1F3A]"
                >
                  Waktu Selesai{' '}
                  <span className="font-normal text-slate-400">(Opsional)</span>
                </label>
                {endTime && (
                  <button
                    type="button"
                    onClick={() => setEndTime('')}
                    className="text-[11px] font-medium text-slate-500 hover:text-red-600 cursor-pointer"
                  >
                    Kosongkan
                  </button>
                )}
              </div>
              <input
                id="agenda-end-time"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-xl text-[#0B1F3A] tabular-nums focus:outline-none focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/10"
              />
            </div>
          </div>

          {previewTime && (
            <div className="text-xs text-[#9F0D35] bg-[#FFF0F4] border border-[#F8BBD0] rounded-xl px-3.5 py-2.5 flex items-center justify-between">
              <span>Format waktu di halaman konsumen</span>
              <span className="font-mono font-semibold text-[#C81344] tabular-nums">
                {previewTime}
              </span>
            </div>
          )}

          <div>
            <label
              htmlFor="agenda-name"
              className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
            >
              Nama Kegiatan <span className="text-red-600">*</span>
            </label>
            <input
              id="agenda-name"
              type="text"
              required
              value={activityName}
              onChange={(e) => setActivityName(e.target.value)}
              placeholder="Contoh: Explore dan Tadabbur Alam di Pantai Cemoro Sewu"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-[#0B1F3A] placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/10"
            />
          </div>

          <div>
            <label
              htmlFor="agenda-desc"
              className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
            >
              Deskripsi Kegiatan{' '}
              <span className="font-normal text-slate-400">(Opsional)</span>
            </label>
            <textarea
              id="agenda-desc"
              rows={3}
              value={activityDescription}
              onChange={(e) => setActivityDescription(e.target.value)}
              placeholder="Penjelasan singkat pelaksanaan kegiatan atau lokasi titik kumpul..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-[#0B1F3A] placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/10 resize-y"
            />
          </div>

          <div>
            <label
              htmlFor="agenda-note"
              className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
            >
              Catatan Khusus{' '}
              <span className="font-normal text-slate-400">(Opsional)</span>
            </label>
            <textarea
              id="agenda-note"
              rows={2}
              value={activityNote}
              onChange={(e) => setActivityNote(e.target.value)}
              placeholder="Contoh: Dilarang berenang dan bermain air."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-[#0B1F3A] placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F3A] focus:ring-2 focus:ring-[#0B1F3A]/10 resize-y"
            />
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
                ? 'Tambahkan Agenda'
                : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
