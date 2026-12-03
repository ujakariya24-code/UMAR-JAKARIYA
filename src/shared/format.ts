const INDONESIAN_DAYS = [
  'MINGGU',
  'SENIN',
  'SELASA',
  'RABU',
  'KAMIS',
  'JUMAT',
  'SABTU',
];

const INDONESIAN_MONTHS_UPPER = [
  'JANUARI',
  'FEBRUARI',
  'MARET',
  'APRIL',
  'MEI',
  'JUNI',
  'JULI',
  'AGUSTUS',
  'SEPTEMBER',
  'OKTOBER',
  'NOVEMBER',
  'DESEMBER',
];

const INDONESIAN_MONTHS_TITLE = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function parseIsoDate(dateStr: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

/**
 * Formats YYYY-MM-DD as "SENIN, 02 NOVEMBER 2026"
 */
export function formatIndonesianDayDate(dateStr: string): string {
  const parsed = parseIsoDate(dateStr);
  if (!parsed) return dateStr;
  const utcDate = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  const dayName = INDONESIAN_DAYS[utcDate.getUTCDay()];
  const dayPadded = String(parsed.day).padStart(2, '0');
  const monthName = INDONESIAN_MONTHS_UPPER[parsed.month - 1];
  return `${dayName}, ${dayPadded} ${monthName} ${parsed.year}`;
}

/**
 * Formats start & end dates as clean Indonesian period string:
 * - Same day: "02 November 2026"
 * - Same month & year: "02–05 November 2026"
 * - Same year, different month: "30 Oktober – 02 November 2026"
 * - Different year: "30 Desember 2026 – 02 Januari 2027"
 */
export function formatTripPeriod(startDate: string, endDate: string): string {
  const s = parseIsoDate(startDate);
  const e = parseIsoDate(endDate);
  if (!s || !e) return `${startDate} – ${endDate}`;

  const sDay = String(s.day).padStart(2, '0');
  const eDay = String(e.day).padStart(2, '0');
  const sMonth = INDONESIAN_MONTHS_TITLE[s.month - 1];
  const eMonth = INDONESIAN_MONTHS_TITLE[e.month - 1];

  if (s.year === e.year && s.month === e.month && s.day === e.day) {
    return `${sDay} ${sMonth} ${s.year}`;
  }
  if (s.year === e.year && s.month === e.month) {
    return `${sDay}–${eDay} ${sMonth} ${s.year}`;
  }
  if (s.year === e.year) {
    return `${sDay} ${sMonth} – ${eDay} ${eMonth} ${s.year}`;
  }
  return `${sDay} ${sMonth} ${s.year} – ${eDay} ${eMonth} ${e.year}`;
}

/**
 * Formats HH:mm into Indonesian dot notation (19.00).
 */
export function formatDotTime(timeStr: string): string {
  const trimmed = timeStr.trim();
  const match = /^(\d{2}):(\d{2})/.exec(trimmed);
  if (!match) return trimmed;
  return `${match[1]}.${match[2]}`;
}

/**
 * Formats single or range time per FAJARIA MYJOURNEY rules:
 * - Single time: "19.00 WIB"
 * - Range time: "04.00–06.30 WIB"
 */
export function formatAgendaTime(startTime: string, endTime?: string | null): string {
  const start = formatDotTime(startTime);
  const end = endTime && endTime.trim() ? formatDotTime(endTime) : '';
  if (!end || end === start) {
    return `${start} WIB`;
  }
  return `${start}–${end} WIB`;
}

export interface GroupedAgendaDay<T extends { activityDate: string; startTime: string; sortOrder: number; id: number }> {
  date: string;
  label: string;
  dayNumber: number;
  items: T[];
}

/**
 * Groups agendas by activityDate ascending and sorts items within each day by
 * startTime ascending, then sortOrder ascending, then id ascending.
 */
export function groupAndSortAgendas<
  T extends { activityDate: string; startTime: string; sortOrder: number; id: number }
>(agendas: T[]): GroupedAgendaDay<T>[] {
  const map = new Map<string, T[]>();

  for (const item of agendas) {
    const existing = map.get(item.activityDate);
    if (existing) {
      existing.push(item);
    } else {
      map.set(item.activityDate, [item]);
    }
  }

  const sortedDates = Array.from(map.keys()).sort((a, b) => a.localeCompare(b));

  return sortedDates.map((date, idx) => {
    const items = (map.get(date) ?? []).slice().sort((a, b) => {
      const timeCmp = a.startTime.localeCompare(b.startTime);
      if (timeCmp !== 0) return timeCmp;
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.id - b.id;
    });

    return {
      date,
      label: formatIndonesianDayDate(date),
      dayNumber: idx + 1,
      items,
    };
  });
}

export function getStatusLabel(status: string): string {
  switch (status) {
    case 'published':
      return 'Dipublikasikan';
    case 'archived':
      return 'Diarsipkan';
    case 'draft':
    default:
      return 'Draft';
  }
}
