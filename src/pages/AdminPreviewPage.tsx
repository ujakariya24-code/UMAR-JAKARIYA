import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, QrCode } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import {
  fetchAdminTripDetail,
  regenerateAdminTripSlug,
  updateAdminTripStatus,
} from '../lib/api.ts';
import { getStatusLabel } from '../shared/format.ts';
import type { PublicItineraryDTO, TripDetailDTO } from '../shared/types.ts';
import { ItineraryTimeline } from '../components/ItineraryTimeline.tsx';
import { QrCodeModal } from '../components/QrCodeModal.tsx';

export function AdminPreviewPage() {
  const { id } = useParams<{ id: string }>();
  const tripId = Number(id);
  const { getToken } = useAuth();

  const [trip, setTrip] = useState<TripDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  const loadTrip = useCallback(async () => {
    if (!Number.isSafeInteger(tripId) || tripId <= 0) {
      setError('ID perjalanan tidak valid.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      const data = await fetchAdminTripDetail(token, tripId);
      setTrip(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memuat preview perjalanan.'
      );
    } finally {
      setLoading(false);
    }
  }, [tripId, getToken]);

  useEffect(() => {
    void loadTrip();
  }, [loadTrip]);

  const handlePublishNow = async () => {
    if (!trip) return;
    setPublishing(true);
    try {
      const token = await getToken();
      const updated = await updateAdminTripStatus(token, trip.id, 'published');
      setTrip((prev) => (prev ? { ...prev, ...updated } : null));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal mempublikasikan perjalanan.'
      );
    } finally {
      setPublishing(false);
    }
  };

  const handleRegenerateSlug = async () => {
    if (!trip) return;
    const token = await getToken();
    const updated = await regenerateAdminTripSlug(token, trip.id);
    setTrip((prev) => (prev ? { ...prev, ...updated } : null));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <p className="text-sm text-slate-500">Memuat preview tampilan konsumen...</p>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <p className="font-display text-lg font-bold text-[#0B1F3A]">
            Preview Tidak Tersedia
          </p>
          <p className="mt-2 text-sm text-slate-600">
            {error || 'Data perjalanan tidak ditemukan.'}
          </p>
          <Link
            to="/admin"
            className="mt-5 inline-flex items-center justify-center min-h-[42px] px-5 py-2 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold"
          >
            Kembali ke Panel Admin
          </Link>
        </div>
      </div>
    );
  }

  const previewPayload: PublicItineraryDTO = {
    tripCode: trip.tripCode,
    tripName: trip.tripName,
    customerName: trip.customerName,
    groupName: trip.groupName,
    startDate: trip.startDate,
    endDate: trip.endDate,
    publicSlug: trip.publicSlug,
    updatedAt: trip.updatedAt,
    agendas: trip.agendas.map((a) => ({
      id: a.id,
      activityDate: a.activityDate,
      startTime: a.startTime,
      endTime: a.endTime,
      activityName: a.activityName,
      activityDescription: a.activityDescription,
      activityNote: a.activityNote,
      sortOrder: a.sortOrder,
    })),
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Slim Admin Preview Banner */}
      <div className="bg-[#FFF0F4] border-b border-[#F8BBD0] px-4 sm:px-6 py-2.5 no-print">
        <div className="max-w-[860px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to={`/admin/trips/${trip.id}`}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-[#F8BBD0] text-xs font-bold text-[#C81344] hover:bg-[#FFF7F9] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Editor
            </Link>
            <div className="text-xs text-[#9F0D35] truncate">
              <strong className="text-[#181A1F]">Mode Preview Konsumen</strong> ·{' '}
              Status: <span className="font-bold">{getStatusLabel(trip.status)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-[#F8BBD0] text-xs font-bold text-[#C81344] hover:bg-[#FFF7F9] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-[#E31E52]" />
              QR &amp; Link
            </button>

            {trip.status !== 'published' ? (
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handlePublishNow()}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#E31E52] text-white text-xs font-bold hover:bg-[#C81344] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
              >
                {publishing ? 'Mempublikasikan...' : 'Publikasikan Sekarang'}
              </button>
            ) : (
              <Link
                to={`/j/${trip.publicSlug}`}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#E31E52] text-white text-xs font-bold hover:bg-[#C81344] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Buka Link Publik
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Exact Customer Timeline Component */}
      <div className="flex-1">
        <ItineraryTimeline itinerary={previewPayload} isPreview />
      </div>

      {showQrModal && (
        <QrCodeModal
          trip={trip}
          onClose={() => setShowQrModal(false)}
          onPublishNow={trip.status !== 'published' ? handlePublishNow : undefined}
          onRegenerateSlug={handleRegenerateSlug}
        />
      )}
    </div>
  );
}
