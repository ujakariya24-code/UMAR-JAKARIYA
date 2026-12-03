import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  Clock,
  Compass,
  Users,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo.tsx';
import {
  formatAgendaTime,
  formatTripPeriod,
  groupAndSortAgendas,
} from '../shared/format.ts';
import type { PublicItineraryDTO } from '../shared/types.ts';

interface ItineraryTimelineProps {
  itinerary: PublicItineraryDTO;
  isPreview?: boolean;
}

/**
 * Bukalapak-inspired Digital Itinerary view for FAJARIA MYJOURNEY consumers.
 * Features signature Bukalapak Crimson (#E31E52) curved header with floating white
 * trip card, bold crimson Day Headlines, fluid rose-to-neutral timeline spine,
 * and warm amber-highlighted special notes.
 */
export function ItineraryTimeline({
  itinerary,
  isPreview = false,
}: ItineraryTimelineProps) {
  const groupedDays = useMemo(
    () => groupAndSortAgendas(itinerary.agendas),
    [itinerary.agendas]
  );
  const [selectedDay, setSelectedDay] = useState<string>('all');

  const visibleDays = useMemo(() => {
    if (selectedDay === 'all') return groupedDays;
    return groupedDays.filter((d) => d.date === selectedDay);
  }, [groupedDays, selectedDay]);

  const periodText = formatTripPeriod(itinerary.startDate, itinerary.endDate);

  const handleSelectDay = (date: string) => {
    setSelectedDay(date);
    if (date !== 'all') {
      const el = document.getElementById(`day-section-${date}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  return (
    <div className="min-h-screen itinerary-canvas text-[#181A1F] flex flex-col">
      {/* 1. Signature Bukalapak Crimson Curved Header */}
      <div className="relative">
        <header className="itinerary-hero text-white pb-16 sm:pb-20 rounded-b-[26px] sm:rounded-b-[32px]">
          <div className="max-w-[860px] mx-auto px-4 sm:px-7 pt-4 sm:pt-5">
            <div className="flex items-center justify-between gap-3">
              <BrandLogo variant="dark" compact />
              <div className="text-right leading-tight">
                <div className="text-[11px] font-bold tracking-[0.06em] text-white">
                  FAJARIA WISATA
                </div>
                <div className="text-[10px] text-white/80 mt-0.5 hidden sm:block">
                  CV. FAJARIA MULTI MANDIRI
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* 2. Floating Crisp White Trip Overview Card */}
        <div className="max-w-[860px] mx-auto px-4 sm:px-7 -mt-11 sm:-mt-14 relative z-10">
          <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-[0_6px_24px_rgba(24,26,31,0.08)] px-4 py-4 sm:px-6 sm:py-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="inline-flex items-center gap-1.5 font-bold tracking-[0.06em] text-[#E31E52]">
                <Compass className="w-3.5 h-3.5" strokeWidth={2.2} aria-hidden="true" />
                <span>RUNDOWN PERJALANAN</span>
              </div>
              <span className="font-mono text-[11px] font-semibold text-[#606770] tabular-nums">
                {itinerary.tripCode}
              </span>
            </div>

            <h1 className="mt-1.5 font-display text-[19px] sm:text-[23px] font-bold tracking-[-0.015em] text-[#181A1F] leading-snug [text-wrap:balance]">
              {itinerary.tripName}
            </h1>

            <div className="mt-3.5 pt-3.5 border-t border-[#F1F2F4] flex flex-wrap items-center gap-x-6 gap-y-2.5 text-[12.5px] sm:text-[13px]">
              <div className="inline-flex items-center gap-2 min-w-0">
                <span
                  aria-hidden="true"
                  className="w-7 h-7 rounded-lg bg-[#FFF0F4] text-[#E31E52] flex items-center justify-center shrink-0"
                >
                  <Users className="w-3.5 h-3.5" strokeWidth={2.2} />
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="text-[10.5px] font-medium text-[#606770]">
                    Rombongan
                  </div>
                  <div className="font-semibold text-[#181A1F] truncate">
                    {itinerary.groupName}
                    {itinerary.customerName &&
                      itinerary.customerName.toLowerCase() !==
                        itinerary.groupName.toLowerCase() && (
                        <span className="font-normal text-[#606770] hidden sm:inline">
                          {' '}
                          · {itinerary.customerName}
                        </span>
                      )}
                  </div>
                </div>
              </div>

              <div className="inline-flex items-center gap-2 shrink-0">
                <span
                  aria-hidden="true"
                  className="w-7 h-7 rounded-lg bg-[#FFF9E6] text-[#D97706] flex items-center justify-center shrink-0"
                >
                  <CalendarDays className="w-3.5 h-3.5" strokeWidth={2.2} />
                </span>
                <div className="leading-tight">
                  <div className="text-[10.5px] font-medium text-[#606770]">
                    Periode Perjalanan
                  </div>
                  <div className="font-semibold text-[#181A1F] tabular-nums">
                    {periodText}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Bukalapak-Style Clean Sticky Day Selector */}
      {groupedDays.length > 1 && (
        <nav
          aria-label="Navigasi hari perjalanan"
          className="sticky top-0 z-20 mt-4 bg-white/95 backdrop-blur-md border-y border-[#E5E7EB] no-print"
        >
          <div className="max-w-[860px] mx-auto px-4 sm:px-7 py-2 overflow-x-auto">
            <div className="flex items-center gap-1.5 min-w-max">
              <button
                type="button"
                onClick={() => setSelectedDay('all')}
                className={`min-h-[34px] px-3.5 py-1.5 text-[12px] font-bold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedDay === 'all'
                    ? 'bg-[#E31E52] text-white shadow-[0_2px_8px_rgba(227,30,82,0.28)]'
                    : 'bg-[#F3F4F6] text-[#4B5563] hover:bg-[#FFF0F4] hover:text-[#C81344]'
                }`}
              >
                Semua ({groupedDays.length} Hari)
              </button>

              {groupedDays.map((day) => {
                const isActive = selectedDay === day.date;
                const dayName = day.label.split(',')[0];
                const shortDay =
                  dayName.charAt(0) + dayName.slice(1).toLowerCase();
                const dayDateNum = day.date.slice(8, 10);

                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => handleSelectDay(day.date)}
                    className={`min-h-[34px] px-3.5 py-1.5 text-[12px] rounded-xl transition-all whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                      isActive
                        ? 'bg-[#E31E52] text-white font-bold shadow-[0_2px_8px_rgba(227,30,82,0.28)]'
                        : 'bg-[#F3F4F6] text-[#4B5563] font-semibold hover:bg-[#FFF0F4] hover:text-[#C81344]'
                    }`}
                  >
                    Hari {day.dayNumber} · {shortDay}, {dayDateNum}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      )}

      {/* 4. Main Fluid Bukalapak-Style Itinerary Timeline */}
      <main className="flex-1 w-full max-w-[860px] mx-auto px-4 sm:px-7 py-5 sm:py-7">
        {groupedDays.length === 0 ? (
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-9 text-center max-w-lg mx-auto shadow-[0_2px_12px_rgba(24,26,31,0.05)]">
            <p className="font-display text-base font-bold text-[#181A1F]">
              Belum Ada Agenda Kegiatan
            </p>
            <p className="text-[13.5px] text-[#606770] mt-1.5 leading-relaxed">
              {isPreview
                ? 'Tambahkan agenda kegiatan pada panel editor agar susunan rundown tampil di sini.'
                : 'Susunan kegiatan perjalanan ini sedang disiapkan oleh tim FAJARIA WISATA.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5 sm:space-y-6">
            {visibleDays.map((day) => {
              const [dayNameUpper, dateRestUpper] = day.label.split(', ');
              const dayNameFormatted = dayNameUpper
                ? dayNameUpper.charAt(0) + dayNameUpper.slice(1).toLowerCase()
                : day.label;
              const dateFormatted = dateRestUpper
                ? dateRestUpper
                    .toLowerCase()
                    .replace(/\b\w/g, (c) => c.toUpperCase())
                : '';

              return (
                <section
                  key={day.date}
                  id={`day-section-${day.date}`}
                  aria-label={day.label}
                  className="scroll-mt-16 bg-white rounded-2xl border border-[#E5E7EB] shadow-[0_4px_18px_rgba(24,26,31,0.05)] overflow-hidden"
                >
                  {/* Bold Unmistakable Bukalapak Crimson Day Headline */}
                  <div className="itinerary-day-banner px-4 sm:px-6 py-3.5 text-white flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white/18 border border-white/30 flex flex-col items-center justify-center shrink-0">
                        <span className="text-[8.5px] font-bold tracking-[0.1em] text-white/90 leading-none">
                          HARI
                        </span>
                        <span className="font-display text-[16px] font-extrabold text-white leading-none mt-0.5 tabular-nums">
                          {String(day.dayNumber).padStart(2, '0')}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <h2 className="font-display text-[15.5px] sm:text-[17.5px] font-bold tracking-[-0.01em] text-white leading-tight">
                          {dayNameFormatted}
                          {dateFormatted && (
                            <span className="font-semibold text-white/95">
                              , {dateFormatted}
                            </span>
                          )}
                        </h2>
                        <p className="text-[11.5px] font-medium text-[#FFE4EC] mt-0.5">
                          Hari ke-{day.dayNumber} · {day.items.length} Kegiatan Terjadwal
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Fluid Continuous Timeline Inside the White Sheet */}
                  <div className="px-4 sm:px-6 py-4 sm:py-5">
                    <ol className="relative pl-6 sm:pl-7">
                      {/* Soft Crimson-to-Rose Vertical Timeline Spine */}
                      <div
                        aria-hidden="true"
                        className="absolute left-[6px] sm:left-[7px] top-3 bottom-3 w-[2px] rounded-full bg-gradient-to-b from-[#E31E52] via-[#F48AA8] to-[#FCE0E8]"
                      />

                      {day.items.map((agenda, idx) => {
                        const timeText = formatAgendaTime(
                          agenda.startTime,
                          agenda.endTime
                        );
                        const isLast = idx === day.items.length - 1;

                        return (
                          <li
                            key={agenda.id}
                            className={`relative ${
                              isLast
                                ? 'pb-0'
                                : 'pb-4 mb-4 border-b border-[#F1F2F4]'
                            }`}
                          >
                            {/* Bukalapak Crimson Timeline Marker */}
                            <span
                              aria-hidden="true"
                              className="absolute -left-6 sm:-left-7 top-[4px] w-[14px] h-[14px] sm:w-[16px] sm:h-[16px] rounded-full bg-white border-[2.5px] border-[#E31E52] flex items-center justify-center shadow-[0_0_0_3px_#FFFFFF]"
                            >
                              <span className="w-[5px] h-[5px] rounded-full bg-[#E31E52]" />
                            </span>

                            {/* Fluid Content Flow */}
                            <div className="min-w-0">
                              <div className="inline-flex items-center gap-1.5 font-mono text-[12px] sm:text-[12.5px] font-semibold text-[#C81344] tabular-nums leading-none">
                                <Clock
                                  className="w-3.5 h-3.5 text-[#E31E52] shrink-0"
                                  strokeWidth={2.2}
                                  aria-hidden="true"
                                />
                                <span>{timeText}</span>
                              </div>

                              <h3 className="mt-1.5 font-display text-[15px] sm:text-[15.5px] font-bold text-[#181A1F] leading-snug">
                                {agenda.activityName}
                              </h3>

                              {agenda.activityDescription && (
                                <p className="mt-1 text-[13px] sm:text-[13.5px] text-[#4B5563] leading-[1.6] whitespace-pre-line max-w-[68ch]">
                                  {agenda.activityDescription}
                                </p>
                              )}

                              {agenda.activityNote && (
                                <div className="mt-2.5 inline-flex items-start gap-2 bg-[#FFF9E6] border border-[#FDE293] rounded-xl px-3.5 py-2 max-w-full">
                                  <AlertCircle
                                    className="w-3.5 h-3.5 text-[#D97706] mt-0.5 shrink-0"
                                    strokeWidth={2.2}
                                    aria-hidden="true"
                                  />
                                  <div className="text-[12px] sm:text-[12.5px] leading-relaxed text-[#78350F]">
                                    <span className="font-bold text-[#B45309]">
                                      Catatan:{' '}
                                    </span>
                                    <span className="whitespace-pre-line">
                                      {agenda.activityNote}
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>

      {/* Quiet Brand Footer */}
      <footer className="mt-auto border-t border-[#E5E7EB] bg-white">
        <div className="max-w-[860px] mx-auto px-4 sm:px-7 py-4 flex flex-col sm:flex-row items-center justify-between gap-1.5 text-[11px] text-[#606770]">
          <div className="tracking-wide">
            <span className="font-display font-bold text-[#E31E52]">
              FAJARIA MYJOURNEY
            </span>
            <span className="text-[#D1D5DB] mx-1.5" aria-hidden="true">
              ·
            </span>
            <span>YOUR JOURNEY, YOUR STORY.</span>
          </div>
          <div className="text-[#606770]">
            CV. FAJARIA MULTI MANDIRI — FAJARIA WISATA
          </div>
        </div>
      </footer>
    </div>
  );
}
