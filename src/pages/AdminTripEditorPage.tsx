import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Edit3,
  Eye,
  LogOut,
  Plus,
  QrCode,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import {
  buildPublicItineraryUrl,
  createAdminAgenda,
  deleteAdminAgenda,
  fetchAdminTripDetail,
  regenerateAdminTripSlug,
  reorderAdminAgendas,
  updateAdminAgenda,
  updateAdminTrip,
  updateAdminTripStatus,
  type AgendaPayload,
  type TripPayload,
} from '../lib/api.ts';
import {
  formatAgendaTime,
  formatTripPeriod,
  groupAndSortAgendas,
} from '../shared/format.ts';
import type { TripAgendaDTO, TripDetailDTO, TripStatus } from '../shared/types.ts';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { TripFormModal } from '../components/TripFormModal.tsx';
import { AgendaFormModal } from '../components/AgendaFormModal.tsx';
import { QrCodeModal } from '../components/QrCodeModal.tsx';

export function AdminTripEditorPage() {
  const { id } = useParams<{ id: string }>();
  const tripId = Number(id);
  const navigate = useNavigate();
  const { getToken, logout } = useAuth();

  const [trip, setTrip] = useState<TripDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showEditTripModal, setShowEditTripModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [agendaModalState, setAgendaModalState] = useState<
    | { open: false }
    | { open: true; mode: 'create'; defaultDate: string }
    | { open: true; mode: 'edit'; agenda: TripAgendaDTO }
  >({ open: false });

  const [copiedLink, setCopiedLink] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [confirmDeleteAgendaId, setConfirmDeleteAgendaId] = useState<number | null>(
    null
  );
  const [busyAgendaId, setBusyAgendaId] = useState<number | null>(null);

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
        err instanceof Error ? err.message : 'Gagal memuat detail perjalanan.'
      );
    } finally {
      setLoading(false);
    }
  }, [tripId, getToken]);

  useEffect(() => {
    void loadTrip();
  }, [loadTrip]);

  const groupedDays = useMemo(
    () => (trip ? groupAndSortAgendas(trip.agendas) : []),
    [trip]
  );

  const handleUpdateTripInfo = async (payload: TripPayload) => {
    if (!trip) return;
    const token = await getToken();
    const updated = await updateAdminTrip(token, trip.id, payload);
    setTrip((prev) => (prev ? { ...prev, ...updated } : null));
  };

  const handleStatusChange = async (nextStatus: TripStatus) => {
    if (!trip || trip.status === nextStatus) return;
    setStatusBusy(true);
    setError(null);
    try {
      const token = await getToken();
      const updated = await updateAdminTripStatus(token, trip.id, nextStatus);
      setTrip((prev) => (prev ? { ...prev, ...updated } : null));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal mengubah status perjalanan.'
      );
    } finally {
      setStatusBusy(false);
    }
  };

  const handleRegenerateSlug = async () => {
    if (!trip) return;
    const token = await getToken();
    const updated = await regenerateAdminTripSlug(token, trip.id);
    setTrip((prev) => (prev ? { ...prev, ...updated } : null));
  };

  const handleCreateAgenda = async (payload: AgendaPayload) => {
    if (!trip) return;
    const token = await getToken();
    const created = await createAdminAgenda(token, trip.id, payload);
    setTrip((prev) =>
      prev ? { ...prev, agendas: [...prev.agendas, created] } : null
    );
  };

  const handleUpdateAgenda = async (agendaId: number, payload: AgendaPayload) => {
    if (!trip) return;
    const token = await getToken();
    const updated = await updateAdminAgenda(token, trip.id, agendaId, payload);
    setTrip((prev) =>
      prev
        ? {
            ...prev,
            agendas: prev.agendas.map((a) => (a.id === agendaId ? updated : a)),
          }
        : null
    );
  };

  const handleDeleteAgenda = async (agendaId: number) => {
    if (!trip) return;
    setBusyAgendaId(agendaId);
    setError(null);
    try {
      const token = await getToken();
      await deleteAdminAgenda(token, trip.id, agendaId);
      setTrip((prev) =>
        prev
          ? { ...prev, agendas: prev.agendas.filter((a) => a.id !== agendaId) }
          : null
      );
      setConfirmDeleteAgendaId(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menghapus agenda kegiatan.'
      );
    } finally {
      setBusyAgendaId(null);
    }
  };

  const handleMoveSameTimeAgenda = async (
    siblings: TripAgendaDTO[],
    index: number,
    direction: -1 | 1
  ) => {
    if (!trip) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= siblings.length) return;

    const reordered = siblings.slice();
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    const orderedIds = reordered.map((item) => item.id);
    setBusyAgendaId(moved.id);
    setError(null);
    try {
      const token = await getToken();
      await reorderAdminAgendas(token, trip.id, orderedIds);
      const orderMap = new Map<number, number>();
      orderedIds.forEach((agendaId, idx) => orderMap.set(agendaId, idx));
      setTrip((prev) =>
        prev
          ? {
              ...prev,
              agendas: prev.agendas.map((a) =>
                orderMap.has(a.id) ? { ...a, sortOrder: orderMap.get(a.id)! } : a
              ),
            }
          : null
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal mengubah urutan agenda.'
      );
    } finally {
      setBusyAgendaId(null);
    }
  };

  const handleCopyLink = async () => {
    if (!trip) return;
    try {
      await navigator.clipboard.writeText(buildPublicItineraryUrl(trip.publicSlug));
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setShowQrModal(true);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <header className="bg-white border-b border-slate-200 h-16 px-5 sm:px-8 flex items-center">
          <BrandLogo variant="light" compact />
        </header>
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-10 space-y-4 animate-pulse">
          <div className="h-7 w-64 bg-slate-200 rounded" />
          <div className="h-36 bg-white border border-slate-200 rounded-2xl" />
          <div className="h-44 bg-white border border-slate-200 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
        <header className="bg-white border-b border-slate-200 h-16 px-5 sm:px-8 flex items-center justify-between">
          <Link to="/admin">
            <BrandLogo variant="light" compact />
          </Link>
        </header>
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center">
            <h1 className="font-display text-lg font-bold text-[#0B1F3A]">
              Perjalanan Tidak Ditemukan
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {error || 'Data perjalanan yang Anda cari tidak tersedia.'}
            </p>
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="mt-5 min-h-[42px] px-5 py-2 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold hover:bg-[#132E54] cursor-pointer"
            >
              Kembali ke Daftar Perjalanan
            </button>
          </div>
        </main>
      </div>
    );
  }

  const publicUrl = buildPublicItineraryUrl(trip.publicSlug);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/admin"
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-[#0B1F3A] transition-colors inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Daftar Perjalanan</span>
            </Link>
            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              /
            </span>
            <span className="font-mono text-xs font-semibold text-[#0B1F3A] tabular-nums truncate">
              {trip.tripCode}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={`/admin/preview/${trip.id}`}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#0B1F3A] hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Eye className="w-4 h-4 text-slate-600" />
              <span className="hidden sm:inline">Preview Konsumen</span>
              <span className="sm:hidden">Preview</span>
            </Link>

            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#181A1F] hover:bg-[#FFF0F4] hover:border-[#F8BBD0] hover:text-[#C81344] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-[#E31E52]" />
              <span>QR &amp; Link</span>
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              aria-label="Keluar"
              className="min-h-[38px] min-w-[38px] p-2 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-[#0B1F3A] transition-colors inline-flex items-center justify-center cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-8 space-y-7">
        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {/* Trip Overview & Publication Control Card */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                <span className="font-mono font-semibold text-[#8E681B] tabular-nums">
                  {trip.tripCode}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {formatTripPeriod(trip.startDate, trip.endDate)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {trip.agendas.length} agenda kegiatan
                </span>
              </div>

              <h1 className="mt-2 font-display text-2xl sm:text-[28px] font-bold text-[#0B1F3A] tracking-tight leading-snug">
                {trip.tripName}
              </h1>

              <div className="mt-2 text-sm text-slate-600 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span>
                  Rombongan:{' '}
                  <strong className="font-semibold text-[#0B1F3A]">
                    {trip.groupName}
                  </strong>
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span>
                  Konsumen:{' '}
                  <strong className="font-medium text-slate-800">
                    {trip.customerName}
                  </strong>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowEditTripModal(true)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-[#0B1F3A] hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Ubah Info Perjalanan
              </button>
            </div>
          </div>

          {/* Publication Status Segmented Control & Quick Link */}
          <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold text-slate-600">
                Status Publikasi:
              </span>
              <div
                role="group"
                aria-label="Ubah status publikasi perjalanan"
                className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
              >
                {(
                  [
                    { value: 'draft', label: 'Draft' },
                    { value: 'published', label: 'Dipublikasikan' },
                    { value: 'archived', label: 'Diarsipkan' },
                  ] as const
                ).map((opt) => {
                  const isActive = trip.status === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={statusBusy}
                      onClick={() => void handleStatusChange(opt.value)}
                      className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                        isActive
                          ? opt.value === 'published'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#E31E52] text-white'
                          : 'text-slate-600 hover:text-[#C81344]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Public URL Bar */}
            <div className="flex items-center gap-2 min-w-0 max-w-full lg:max-w-md">
              <span className="text-xs font-mono text-slate-600 bg-[#F8FAFC] border border-slate-200 rounded-lg px-3 py-2 truncate flex-1">
                {publicUrl}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0B1F3A] hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Salin
                  </>
                )}
              </button>
            </div>
          </div>

          {trip.status !== 'published' && (
            <p className="mt-3 text-xs text-[#8E681B]">
              Perjalanan berstatus{' '}
              <strong>{trip.status === 'draft' ? 'Draft' : 'Diarsipkan'}</strong>{' '}
              tidak dapat dibuka oleh konsumen hingga Anda memilih{' '}
              <strong>Dipublikasikan</strong>.
            </p>
          )}
        </section>

        {/* Agendas Header + Add CTA */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
              Susunan Agenda Kegiatan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Otomatis dikelompokkan per tanggal dan diurutkan berdasarkan waktu mulai.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setAgendaModalState({
                open: true,
                mode: 'create',
                defaultDate:
                  groupedDays.length > 0
                    ? groupedDays[groupedDays.length - 1].date
                    : trip.startDate,
              })
            }
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E31E52] text-white text-sm font-bold hover:bg-[#C81344] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Agenda
          </button>
        </div>

        {/* Grouped Agenda List */}
        {groupedDays.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
            <h3 className="font-display text-base font-bold text-[#0B1F3A]">
              Belum Ada Agenda Kegiatan
            </h3>
            <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
              Tambahkan kegiatan beserta tanggal, waktu, deskripsi, dan catatan
              khusus. Sistem tidak membuat agenda otomatis tanpa input Anda.
            </p>
            <button
              type="button"
              onClick={() =>
                setAgendaModalState({
                  open: true,
                  mode: 'create',
                  defaultDate: trip.startDate,
                })
              }
              className="mt-5 min-h-[42px] px-5 py-2.5 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold hover:bg-[#132E54] transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#D8B258]" />
              Tambah Agenda Pertama
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {groupedDays.map((day) => {
              // Group siblings sharing identical startTime so up/down arrows accurately reflect tie-break ordering
              const timeBuckets = new Map<string, TripAgendaDTO[]>();
              for (const item of day.items) {
                const bucket = timeBuckets.get(item.startTime);
                if (bucket) bucket.push(item);
                else timeBuckets.set(item.startTime, [item]);
              }

              return (
                <section
                  key={day.date}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
                >
                  {/* Day Header */}
                  <div className="px-5 sm:px-6 py-4 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-[#0B1F3A] tracking-wide">
                        {day.label}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        Hari {day.dayNumber} · {day.items.length} kegiatan
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setAgendaModalState({
                          open: true,
                          mode: 'create',
                          defaultDate: day.date,
                        })
                      }
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-[#0B1F3A] hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#8E681B]" />
                      Tambah di Tanggal Ini
                    </button>
                  </div>

                  {/* Day Agenda Rows */}
                  <div className="divide-y divide-slate-100">
                    {day.items.map((agenda) => {
                      const sameTimeGroup = timeBuckets.get(agenda.startTime) ?? [
                        agenda,
                      ];
                      const idxInGroup = sameTimeGroup.findIndex(
                        (s) => s.id === agenda.id
                      );
                      const canMoveUp =
                        sameTimeGroup.length > 1 && idxInGroup > 0;
                      const canMoveDown =
                        sameTimeGroup.length > 1 &&
                        idxInGroup < sameTimeGroup.length - 1;
                      const isBusy = busyAgendaId === agenda.id;
                      const isConfirmDelete = confirmDeleteAgendaId === agenda.id;

                      return (
                        <div
                          key={agenda.id}
                          className="p-5 sm:px-6 hover:bg-[#F8FAFC]/60 transition-colors"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                            <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-6 min-w-0 flex-1">
                              {/* Time Column */}
                              <div className="sm:w-36 shrink-0 font-mono text-sm font-semibold text-[#C81344] tabular-nums pt-0.5">
                                {formatAgendaTime(agenda.startTime, agenda.endTime)}
                              </div>

                              {/* Content Column */}
                              <div className="min-w-0 flex-1">
                                <h4 className="font-display text-[15px] sm:text-base font-bold text-[#181A1F] leading-snug">
                                  {agenda.activityName}
                                </h4>
                                {agenda.activityDescription && (
                                  <p className="mt-1 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                                    {agenda.activityDescription}
                                  </p>
                                )}
                                {agenda.activityNote && (
                                  <div className="mt-2.5 inline-flex items-start gap-2 bg-[#FFF9E6] border border-[#FDE293] rounded-xl px-3 py-2 text-xs text-[#78350F]">
                                    <AlertCircle
                                      className="w-3.5 h-3.5 text-[#D97706] mt-0.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>
                                      <strong className="text-[#B45309]">
                                        Catatan:{' '}
                                      </strong>
                                      {agenda.activityNote}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Agenda Row Actions */}
                            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-start">
                              {sameTimeGroup.length > 1 && (
                                <>
                                  <button
                                    type="button"
                                    disabled={!canMoveUp || isBusy}
                                    onClick={() =>
                                      void handleMoveSameTimeAgenda(
                                        sameTimeGroup,
                                        idxInGroup,
                                        -1
                                      )
                                    }
                                    title="Pindah ke atas (waktu sama)"
                                    aria-label="Pindah agenda ke atas"
                                    className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-35 inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!canMoveDown || isBusy}
                                    onClick={() =>
                                      void handleMoveSameTimeAgenda(
                                        sameTimeGroup,
                                        idxInGroup,
                                        1
                                      )
                                    }
                                    title="Pindah ke bawah (waktu sama)"
                                    aria-label="Pindah agenda ke bawah"
                                    className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-35 inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  setAgendaModalState({
                                    open: true,
                                    mode: 'edit',
                                    agenda,
                                  })
                                }
                                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-[#0B1F3A] hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Ubah
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  setConfirmDeleteAgendaId(
                                    isConfirmDelete ? null : agenda.id
                                  )
                                }
                                aria-label={`Hapus agenda ${agenda.activityName}`}
                                className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 transition-colors inline-flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {isConfirmDelete && (
                            <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-red-50/70 rounded-xl px-4 py-2.5 text-xs">
                              <span className="text-red-800 font-medium">
                                Hapus agenda &ldquo;{agenda.activityName}&rdquo;?
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleDeleteAgenda(agenda.id)}
                                  className="px-3.5 py-1.5 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                                >
                                  {isBusy ? 'Menghapus...' : 'Ya, Hapus'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteAgendaId(null)}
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
                </section>
              );
            })}
          </div>
        )}
      </main>

      {showEditTripModal && (
        <TripFormModal
          mode="edit"
          initialTrip={trip}
          onClose={() => setShowEditTripModal(false)}
          onSubmit={handleUpdateTripInfo}
        />
      )}

      {agendaModalState.open && agendaModalState.mode === 'create' && (
        <AgendaFormModal
          mode="create"
          defaultDate={agendaModalState.defaultDate}
          onClose={() => setAgendaModalState({ open: false })}
          onSubmit={handleCreateAgenda}
        />
      )}

      {agendaModalState.open && agendaModalState.mode === 'edit' && (
        <AgendaFormModal
          mode="edit"
          defaultDate={agendaModalState.agenda.activityDate}
          initialAgenda={agendaModalState.agenda}
          onClose={() => setAgendaModalState({ open: false })}
          onSubmit={(payload) =>
            handleUpdateAgenda(agendaModalState.agenda.id, payload)
          }
        />
      )}

      {showQrModal && (
        <QrCodeModal
          trip={trip}
          onClose={() => setShowQrModal(false)}
          onPublishNow={
            trip.status !== 'published'
              ? () => handleStatusChange('published')
              : undefined
          }
          onRegenerateSlug={handleRegenerateSlug}
        />
      )}
    </div>
  );
}
