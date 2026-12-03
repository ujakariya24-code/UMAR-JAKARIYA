import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  X,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { buildPublicItineraryUrl } from '../lib/api.ts';
import { formatTripPeriod, getStatusLabel } from '../shared/format.ts';
import type { TripDTO } from '../shared/types.ts';

interface QrCodeModalProps {
  trip: TripDTO;
  onClose: () => void;
  onPublishNow?: () => Promise<void>;
  onRegenerateSlug?: () => Promise<void>;
}

export function QrCodeModal({
  trip,
  onClose,
  onPublishNow,
  onRegenerateSlug,
}: QrCodeModalProps) {
  const [copied, setCopied] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const publicUrl = buildPublicItineraryUrl(trip.publicSlug);
  const isPublished = trip.status === 'published';

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback('Gagal menyalin otomatis. Silakan salin tautan secara manual.');
    }
  };

  const handleDownloadQrPng = () => {
    const sourceCanvas = document.getElementById(
      `qr-canvas-${trip.id}`
    ) as HTMLCanvasElement | null;
    if (!sourceCanvas) return;

    // Compose a clean, branded print-ready QR card PNG
    const width = 800;
    const height = 1040;
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = width;
    exportCanvas.height = height;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return;

    // White background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    // Bukalapak Crimson Header Band
    ctx.fillStyle = '#E31E52';
    ctx.fillRect(0, 0, width, 200);

    // Warm Amber accent stripe
    ctx.fillStyle = '#FFB800';
    ctx.fillRect(0, 200, width, 6);

    // Header text
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FAJARIA MYJOURNEY', width / 2, 86);

    ctx.fillStyle = '#FFE4EC';
    ctx.font = '600 16px "Nunito Sans", sans-serif';
    ctx.fillText('YOUR JOURNEY, YOUR STORY.', width / 2, 122);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 15px "Nunito Sans", sans-serif';
    ctx.fillText('CV. FAJARIA MULTI MANDIRI — FAJARIA WISATA', width / 2, 162);

    // Trip Title & Group
    ctx.fillStyle = '#181A1F';
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    const title =
      trip.tripName.length > 44
        ? `${trip.tripName.slice(0, 41)}...`
        : trip.tripName;
    ctx.fillText(title, width / 2, 266);

    ctx.fillStyle = '#606770';
    ctx.font = '500 19px "Nunito Sans", sans-serif';
    const sub = `${trip.groupName}  ·  ${formatTripPeriod(trip.startDate, trip.endDate)}`;
    ctx.fillText(sub.length > 62 ? `${sub.slice(0, 59)}...` : sub, width / 2, 304);

    // Subtle QR frame
    const qrSize = 440;
    const qrX = (width - qrSize) / 2;
    const qrY = 350;
    ctx.strokeStyle = '#FBD0DC';
    ctx.lineWidth = 3;
    ctx.strokeRect(qrX - 24, qrY - 24, qrSize + 48, qrSize + 48);

    // Draw QR code
    ctx.drawImage(sourceCanvas, qrX, qrY, qrSize, qrSize);

    // Scan instruction
    ctx.fillStyle = '#181A1F';
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Pindai QR Code untuk Melihat Rundown Perjalanan', width / 2, 868);

    ctx.fillStyle = '#E31E52';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText(trip.tripCode, width / 2, 906);

    // Footer divider
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(80, 954, width - 160, 1);

    ctx.fillStyle = '#64748B';
    ctx.font = '400 15px "DM Sans", sans-serif';
    ctx.fillText('Akses langsung melalui browser tanpa instalasi aplikasi', width / 2, 992);

    const dataUrl = exportCanvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `QR-${trip.tripCode}-${trip.publicSlug}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handlePublish = async () => {
    if (!onPublishNow) return;
    setPublishing(true);
    setFeedback(null);
    try {
      await onPublishNow();
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Gagal mempublikasikan perjalanan.'
      );
    } finally {
      setPublishing(false);
    }
  };

  const handleRegenerate = async () => {
    if (!onRegenerateSlug) return;
    setRegenerating(true);
    setFeedback(null);
    try {
      await onRegenerateSlug();
      setConfirmRegen(false);
      setFeedback('Tautan publik dan QR Code baru telah dibuat.');
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Gagal memperbarui tautan publik.'
      );
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#071529]/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-100">
          <div className="min-w-0">
            <h2
              id="qr-modal-title"
              className="font-display text-lg font-bold text-[#0B1F3A]"
            >
              Link Khusus &amp; QR Code Konsumen
            </h2>
            <p className="text-xs text-slate-500 mt-1 truncate">
              {trip.tripName} ·{' '}
              <span className="font-mono tabular-nums">{trip.tripCode}</span>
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

        <div className="p-6 space-y-5">
          {/* Status Warning when not published */}
          {!isPublished && (
            <div className="bg-[#FFF9E6] border border-[#FDE293] rounded-xl p-4 text-sm text-[#78350F]">
              <p className="font-bold text-[#B45309]">
                Status saat ini: {getStatusLabel(trip.status)}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#78350F]">
                Tautan publik dan QR Code belum dapat dibuka oleh konsumen hingga
                perjalanan ini dipublikasikan.
              </p>
              {onPublishNow && (
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => void handlePublish()}
                  className="mt-3 px-4 py-2 rounded-lg bg-[#E31E52] text-white text-xs font-bold hover:bg-[#C81344] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {publishing ? 'Mempublikasikan...' : 'Publikasikan Sekarang'}
                </button>
              )}
            </div>
          )}

          {/* QR Code Display */}
          <div className="flex flex-col items-center justify-center bg-[#F5F6F8] border border-[#E5E7EB] rounded-2xl p-6">
            <div className="bg-white p-4 rounded-xl border border-[#FBD0DC]">
              <QRCodeCanvas
                id={`qr-canvas-${trip.id}`}
                value={publicUrl}
                size={216}
                bgColor="#FFFFFF"
                fgColor="#181A1F"
                level="H"
                includeMargin={false}
              />
            </div>
            <p className="mt-4 text-sm font-bold text-[#181A1F] text-center">
              {trip.groupName}
            </p>
            <p className="text-xs text-[#606770] mt-0.5 tabular-nums">
              {formatTripPeriod(trip.startDate, trip.endDate)}
            </p>
          </div>

          {/* Public Link Field */}
          <div>
            <label
              htmlFor="public-link-input"
              className="block text-xs font-bold text-[#181A1F] mb-1.5"
            >
              Link Publik Perjalanan
            </label>
            <div className="flex items-stretch gap-2">
              <input
                id="public-link-input"
                type="text"
                readOnly
                value={publicUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 min-w-0 px-3.5 py-2.5 text-xs font-mono bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl text-[#181A1F] focus:outline-none focus:border-[#E31E52]"
              />
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E31E52] text-white text-xs font-bold hover:bg-[#C81344] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Salin Link
                  </>
                )}
              </button>
            </div>
          </div>

          {feedback && (
            <p className="text-xs text-[#C81344] bg-[#FFF0F4] rounded-lg px-3 py-2 font-medium">
              {feedback}
            </p>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleDownloadQrPng}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E31E52] text-white text-sm font-bold hover:bg-[#C81344] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Unduh QR Code (PNG)
            </button>

            {isPublished ? (
              <Link
                to={`/j/${trip.publicSlug}`}
                onClick={onClose}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-[#0B1F3A] text-sm font-medium hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4 text-slate-600" />
                Buka Halaman Konsumen
              </Link>
            ) : (
              <Link
                to={`/admin/preview/${trip.id}`}
                onClick={onClose}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-[#0B1F3A] text-sm font-medium hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4 text-slate-600" />
                Lihat Preview Konsumen
              </Link>
            )}
          </div>

          {/* Optional Regenerate Link */}
          {onRegenerateSlug && (
            <div className="pt-4 border-t border-slate-100">
              {!confirmRegen ? (
                <button
                  type="button"
                  onClick={() => setConfirmRegen(true)}
                  className="text-xs font-medium text-slate-500 hover:text-[#0B1F3A] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Buat ulang tautan khusus &amp; QR Code baru
                </button>
              ) : (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs space-y-2.5">
                  <p className="text-slate-700 leading-relaxed">
                    Tautan dan QR Code sebelumnya tidak akan lagi berfungsi setelah
                    diperbarui. Lanjutkan?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={regenerating}
                      onClick={() => void handleRegenerate()}
                      className="px-3.5 py-2 rounded-lg bg-[#0B1F3A] text-white font-semibold hover:bg-[#132E54] disabled:opacity-60 cursor-pointer"
                    >
                      {regenerating ? 'Memperbarui...' : 'Ya, Buat Ulang'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRegen(false)}
                      className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 font-medium hover:bg-slate-100 cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
