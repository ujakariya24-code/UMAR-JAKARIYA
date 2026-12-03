import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  CalendarDays,
  Check,
  Copy,
  Eye,
  KeyRound,
  LogOut,
  Plus,
  QrCode,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import {
  buildPublicItineraryUrl,
  createAdminTrip,
  deleteAdminTrip,
  fetchAdminTrips,
  regenerateAdminTripSlug,
  updateAdminTripStatus,
  type TripPayload,
} from '../lib/api.ts';
import { formatTripPeriod, getStatusLabel } from '../shared/format.ts';
import type { TripDTO, TripStatus } from '../shared/types.ts';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { TripFormModal } from '../components/TripFormModal.tsx';
import { QrCodeModal } from '../components/QrCodeModal.tsx';
import { ChangePasswordModal } from '../components/ChangePasswordModal.tsx';

type FilterStatus = 'all' | TripStatus;

function StatusText({ status }: { status: TripStatus }) {
  if (status === 'published') {
    return (
      <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">
        Dipublikasikan
      </span>
    );
  }
  if (status === 'archived') {
    return (
      <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
        Diarsipkan
      </span>
    );
  }
  return (
    <span className="text-xs font-bold text-[#D97706] whitespace-nowrap">
      Draft
    </span>
  );
}

export function AdminDashboardPage() {
  const { adminProfile, getToken, logout } = useAuth();
  const navigate = useNavigate();

  const [trips, setTrips] = useState<TripDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [qrTrip, setQrTrip] = useState<TripDTO | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [busyTripId, setBusyTripId] = useState<number | null>(null);

  const loadTrips = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      const data = await fetchAdminTrips(token, {
        status: statusFilter,
        search: searchQuery,
      });
      setTrips(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat daftar perjalanan dari database.'
      );
    } finally {
      setLoading(false);
    }
  }, [getToken, statusFilter, searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadTrips();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadTrips]);

  const handleCreateTrip = async (payload: TripPayload) => {
    const token = await getToken();
    const created = await createAdminTrip(token, payload);
    navigate(`/admin/trips/${created.id}`);
  };

  const handleStatusChange = async (trip: TripDTO, nextStatus: TripStatus) => {
    setBusyTripId(trip.id);
    setError(null);
    try {
      const token = await getToken();
      const updated = await updateAdminTripStatus(token, trip.id, nextStatus);
      setTrips((prev) =>
        prev.map((item) =>
          item.id === trip.id
            ? { ...updated, agendaCount: item.agendaCount }
            : item
        )
      );
      if (qrTrip?.id === trip.id) {
        setQrTrip({ ...updated, agendaCount: qrTrip.agendaCount });
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memperbarui status perjalanan.'
      );
    } finally {
      setBusyTripId(null);
    }
  };

  const handleRegenerateSlug = async (trip: TripDTO) => {
    const token = await getToken();
    const updated = await regenerateAdminTripSlug(token, trip.id);
    setTrips((prev) =>
      prev.map((item) =>
        item.id === trip.id
          ? { ...updated, agendaCount: item.agendaCount }
          : item
      )
    );
    if (qrTrip?.id === trip.id) {
      setQrTrip({ ...updated, agendaCount: qrTrip.agendaCount });
    }
  };

  const handleDeleteTrip = async (tripId: number) => {
    setBusyTripId(tripId);
    setError(null);
    try {
      const token = await getToken();
      await deleteAdminTrip(token, tripId);
      setTrips((prev) => prev.filter((item) => item.id !== tripId));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menghapus perjalanan.'
      );
    } finally {
      setBusyTripId(null);
    }
  };

  const handleCopyLink = async (trip: TripDTO) => {
    try {
      await navigator.clipboard.writeText(buildPublicItineraryUrl(trip.publicSlug));
      setCopiedId(trip.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setQrTrip(trip);
    }
  };

  const filterTabs: { value: FilterStatus; label: string }[] = [
    { value: 'all', label: 'Semua' },
    { value: 'published', label: 'Dipublikasikan' },
    { value: 'draft', label: 'Draft' },
    { value: 'archived', label: 'Diarsipkan' },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Top Bar Contract: 3 clean zones separated cleanly */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
          <Link to="/admin" className="shrink-0">
            <BrandLogo variant="light" compact />
          </Link>

          <nav
            aria-label="Navigasi admin"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <Link
              to="/admin"
              className="text-[#0B1F3A] font-semibold whitespace-nowrap shrink-0"
            >
              Pengelolaan Perjalanan
            </Link>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => setShowPasswordModal(true)}
              className="text-xs font-medium text-slate-500 hover:text-[#0B1F3A] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Admin ({adminProfile?.username}) · Ubah Password</span>
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#E31E52] text-white text-xs sm:text-sm font-bold hover:bg-[#C81344] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Perjalanan</span>
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              aria-label="Keluar dari panel admin"
              title="Keluar"
              className="min-h-[40px] min-w-[40px] px-3 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-[#181A1F] transition-colors inline-flex items-center justify-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-5 sm:px-8 py-8">
        {/* Page Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <p className="text-xs font-bold tracking-[0.1em] text-[#E31E52]">
              PANEL ADMIN · CV. FAJARIA MULTI MANDIRI
            </p>
            <h1 className="mt-1.5 font-display text-2xl sm:text-[28px] font-bold text-[#181A1F] tracking-tight">
              Daftar Rundown Perjalanan
            </h1>
          </div>
          <p className="text-sm text-slate-500 tabular-nums">
            {loading ? 'Memuat data...' : `${trips.length} perjalanan ditampilkan`}
          </p>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="mt-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter status perjalanan"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto max-w-full"
          >
            {filterTabs.map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.value)}
                  className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#0B1F3A] shadow-xs'
                      : 'text-slate-600 hover:text-[#0B1F3A]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-80">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama perjalanan, rombongan, kode..."
              aria-label="Cari perjalanan"
              className="w-full min-h-[42px] pl-10 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-xl text-[#0B1F3A] placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F3A]"
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between gap-4"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadTrips()}
              className="text-xs font-semibold underline whitespace-nowrap cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading ? (
          <div className="mt-6 space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-24 bg-white border border-slate-200 rounded-2xl"
              />
            ))}
          </div>
        ) : trips.length === 0 ? (
          /* Empty State */
          <div className="mt-8 bg-white border border-slate-200 rounded-2xl p-12 text-center">
            <CalendarDays
              className="w-10 h-10 text-slate-300 mx-auto"
              aria-hidden="true"
            />
            <h2 className="mt-4 font-display text-lg font-bold text-[#0B1F3A]">
              {searchQuery || statusFilter !== 'all'
                ? 'Tidak Ada Perjalanan yang Sesuai'
                : 'Belum Ada Rundown Perjalanan'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
              {searchQuery || statusFilter !== 'all'
                ? 'Ubah kata kunci pencarian atau pilih filter status lain.'
                : 'Mulai buat rundown perjalanan pertama untuk menghasilkan halaman digital dan QR Code konsumen.'}
            </p>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="mt-6 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold hover:bg-[#132E54] transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#D8B258]" />
              Buat Rundown Perjalanan Baru
            </button>
          </div>
        ) : (
          /* Trips List */
          <div className="mt-6 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="divide-y divide-slate-100">
              {trips.map((trip) => {
                const isBusy = busyTripId === trip.id;
                const isConfirmingDelete = confirmDeleteId === trip.id;

                return (
                  <div
                    key={trip.id}
                    className="p-5 sm:px-6 sm:py-5 hover:bg-[#F8FAFC]/80 transition-colors"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      {/* Trip Info */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                          <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                            {trip.tripCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <StatusText status={trip.status} />
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {trip.agendaCount ?? 0} agenda
                          </span>
                        </div>

                        <Link
                          to={`/admin/trips/${trip.id}`}
                          className="mt-1.5 block font-display text-base sm:text-lg font-bold text-[#0B1F3A] hover:text-[#1D4073] transition-colors leading-snug"
                        >
                          {trip.tripName}
                        </Link>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
                          <span className="font-medium text-slate-800">
                            {trip.groupName}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            /
                          </span>
                          <span>{trip.customerName}</span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="tabular-nums text-slate-500">
                            {formatTripPeriod(trip.startDate, trip.endDate)}
                          </span>
                        </div>
                      </div>

                      {/* Trip Actions */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Link
                          to={`/admin/trips/${trip.id}`}
                          className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#E31E52] text-white text-xs font-bold hover:bg-[#C81344] transition-colors inline-flex items-center whitespace-nowrap"
                        >
                          Kelola Agenda
                        </Link>

                        <Link
                          to={`/admin/preview/${trip.id}`}
                          className="min-h-[38px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-[#FFF0F4] hover:border-[#F8BBD0] hover:text-[#C81344] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Preview
                        </Link>

                        <button
                          type="button"
                          onClick={() => setQrTrip(trip)}
                          className="min-h-[38px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-[#FFF0F4] hover:border-[#F8BBD0] hover:text-[#C81344] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5 text-[#E31E52]" />
                          QR &amp; Link
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleCopyLink(trip)}
                          className="min-h-[38px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50 hover:text-[#0B1F3A] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          {copiedId === trip.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              Tersalin
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Salin Link
                            </>
                          )}
                        </button>

                        {trip.status !== 'published' ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusChange(trip, 'published')}
                            className="min-h-[38px] px-3 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-semibold hover:bg-emerald-50 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Publikasikan
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusChange(trip, 'archived')}
                            title="Arsipkan / Nonaktifkan"
                            className="min-h-[38px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-600 text-xs font-medium hover:bg-slate-50 hover:text-[#0B1F3A] disabled:opacity-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <Archive className="w-3.5 h-3.5" />
                            Arsipkan
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            setConfirmDeleteId(isConfirmingDelete ? null : trip.id)
                          }
                          aria-label={`Hapus perjalanan ${trip.tripName}`}
                          className="min-h-[38px] min-w-[38px] px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50 transition-colors inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Inline Delete Confirmation */}
                    {isConfirmingDelete && (
                      <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-red-50/70 rounded-xl px-4 py-3 text-xs">
                        <span className="text-red-800 font-medium">
                          Hapus perjalanan &ldquo;{trip.tripName}&rdquo; beserta seluruh
                          agendanya? Tindakan ini permanen.
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeleteTrip(trip.id)}
                            className="px-3.5 py-1.5 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                          >
                            {isBusy ? 'Menghapus...' : 'Ya, Hapus Permanen'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <footer className="mt-auto border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            <strong className="text-[#0B1F3A]">FAJARIA MYJOURNEY</strong> · YOUR
            JOURNEY, YOUR STORY.
          </span>
          <span>CV. FAJARIA MULTI MANDIRI — FAJARIA WISATA</span>
        </div>
      </footer>

      {showCreateModal && (
        <TripFormModal
          mode="create"
          onClose={() => setShowCreateModal(false)}
          onSubmit={handleCreateTrip}
        />
      )}

      {showPasswordModal && (
        <ChangePasswordModal
          getToken={getToken}
          onClose={() => setShowPasswordModal(false)}
        />
      )}

      {qrTrip && (
        <QrCodeModal
          trip={qrTrip}
          onClose={() => setQrTrip(null)}
          onPublishNow={
            qrTrip.status !== 'published'
              ? () => handleStatusChange(qrTrip, 'published')
              : undefined
          }
          onRegenerateSlug={() => handleRegenerateSlug(qrTrip)}
        />
      )}
    </div>
  );
}
