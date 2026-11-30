import rawFestivalsJson from '@/src/data/festivals.json';
import type {
  BankHolidayMatchInfo,
  KeralaOccasion,
  OccasionDateStatus,
} from './keralaHolidays';

export interface RawBankHolidayMatch {
  is_bank_holiday?: boolean | null;
  matched_dates?: string[] | null;
  holiday_names?: string[] | null;
  closure_reasons?: string[] | null;
  basis?: string | null;
}

export interface RawBankHolidayEntry {
  date: string;
  names?: string[] | null;
  types?: string[] | null;
  sources?: string[] | null;
}

export interface RawBankHolidayRules {
  region?: string;
  year?: number;
  weekly_closure?: string;
  saturday_closure?: string;
  special_holidays?: string;
  festival_red_rule?: string;
  moon_sighting_dependent_dates?: string[] | null;
  important?: string;
}

export interface RawKeralaFestivalRecord {
  id: string;
  name: string;
  district?: string | null;
  venue_or_location?: string | null;
  source?: string | null;
  date?: string | null;
  original_date?: string | null;
  date_start?: string | null;
  date_end?: string | null;
  date_status?: string | null;
  date_precision?: string | null;
  date_source?: string | null;
  date_source_url?: string | null;
  date_last_checked?: string | null;
  source_record_id?: number | string | null;
  malayalam_name?: string | null;
  is_major?: boolean | null;
  description?: string | null;
  tags?: string[] | null;
  category?: string | null;
  bank_holiday_match?: RawBankHolidayMatch | null;
}

export type NormalizedFestivalStatus =
  | OccasionDateStatus
  | 'pending'
  | 'invalid';

export interface ParsedFestivalDateResult {
  kind: 'dated' | 'pending' | 'invalid';
  dates: string[];
  startDate?: string;
  endDate?: string;
  isMultiDay: boolean;
}

export interface FestivalDirectoryItem {
  id: string;
  name: string;
  malayalamName?: string;
  district?: string;
  venueOrLocation?: string;
  source?: string;
  rawDate?: string;
  originalDate?: string;
  dateStatus: NormalizedFestivalStatus;
  rawDateStatus?: string;
  datePrecision?: string;
  isMajor: boolean;
  isMoonSightingDependent: boolean;
  bankHolidayMatch: BankHolidayMatchInfo;
  description?: string;
  category?: string;
  tags: string[];
  dates: string[];
  startDate?: string;
  endDate?: string;
  isMultiDay: boolean;
}

export interface BankHolidayDateInfo {
  isBankHoliday: boolean;
  isRecurringClosure: boolean;
  isSecondSaturday: boolean;
  isFourthSaturday: boolean;
  isMoonSightingDependent: boolean;
  names: string[];
  types: string[];
  sources: string[];
}

export interface FestivalDatasetStats {
  totalRecords: number;
  datedFestivals: number;
  datedCalendarEntries: number;
  pendingFestivals: number;
  invalidRecords: number;
  bankHolidays2027Count: number;
  festivalsMatchingBankHolidays: number;
}

interface RawFestivalsPayload {
  festivals?: RawKeralaFestivalRecord[];
  bank_holidays_2027?: RawBankHolidayEntry[];
  bank_holiday_rules?: RawBankHolidayRules;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_RANGE_DAYS = 120;

const MONTH_MAP: Record<string, number> = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};

function toISODate(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function validateISODate(iso: string): string | null {
  const match = ISO_DATE_RE.exec(iso.trim());
  if (!match) return null;
  return toISODate(Number(match[1]), Number(match[2]), Number(match[3]));
}

function parseMonthDayYearToken(raw: string): string | null {
  const cleaned = raw.trim().replace(/,/g, ' ').replace(/\s+/g, ' ');
  const dmy = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/.exec(cleaned);
  if (dmy) {
    const month = MONTH_MAP[dmy[2].toLowerCase()];
    if (!month) return null;
    return toISODate(Number(dmy[3]), month, Number(dmy[1]));
  }
  const mdy = /^([A-Za-z]+)\s+(\d{1,2})\s+(\d{4})$/.exec(cleaned);
  if (mdy) {
    const month = MONTH_MAP[mdy[1].toLowerCase()];
    if (!month) return null;
    return toISODate(Number(mdy[3]), month, Number(mdy[2]));
  }
  return null;
}

export function expandISODateRange(startIso: string, endIso?: string): string[] {
  const validStart = validateISODate(startIso);
  if (!validStart) return [];

  if (!endIso) return [validStart];
  const validEnd = validateISODate(endIso);
  if (!validEnd || validEnd < validStart) return [];
  if (validEnd === validStart) return [validStart];

  const [sy, sm, sd] = validStart.split('-').map(Number);
  const [ey, em, ed] = validEnd.split('-').map(Number);
  const start = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));

  const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  if (diffDays <= 0 || diffDays > MAX_RANGE_DAYS) {
    return [];
  }

  const dates: string[] = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    dates.push(
      `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, '0')}-${String(cursor.getUTCDate()).padStart(2, '0')}`
    );
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export function parseFestivalDateRange(record: RawKeralaFestivalRecord): ParsedFestivalDateResult {
  const rawStatus = record.date_status?.trim().toLowerCase();
  if (rawStatus === 'date_pending') {
    return { kind: 'pending', dates: [], isMultiDay: false };
  }

  if (record.date_start) {
    const start = validateISODate(record.date_start);
    const end = record.date_end ? validateISODate(record.date_end) : start;
    if (!start || (record.date_end && !end)) {
      return { kind: 'invalid', dates: [], isMultiDay: false };
    }
    const dates = expandISODateRange(start, end ?? undefined);
    if (dates.length === 0) {
      return { kind: 'invalid', dates: [], isMultiDay: false };
    }
    return {
      kind: 'dated',
      dates,
      startDate: dates[0],
      endDate: dates[dates.length - 1],
      isMultiDay: dates.length > 1,
    };
  }

  const rawDate = record.date?.trim();
  if (!rawDate) {
    return { kind: 'pending', dates: [], isMultiDay: false };
  }

  const withoutParen = rawDate.replace(/\s*\([^)]*\)\s*$/, '').trim();

  if (ISO_DATE_RE.test(withoutParen)) {
    const valid = validateISODate(withoutParen);
    if (!valid) return { kind: 'invalid', dates: [], isMultiDay: false };
    return {
      kind: 'dated',
      dates: [valid],
      startDate: valid,
      endDate: valid,
      isMultiDay: false,
    };
  }

  const single = parseMonthDayYearToken(withoutParen);
  if (single) {
    return {
      kind: 'dated',
      dates: [single],
      startDate: single,
      endDate: single,
      isMultiDay: false,
    };
  }

  const fullRangeMatch = /^(.+?)\s*[-–]\s*(.+)$/.exec(withoutParen);
  if (fullRangeMatch) {
    const left = fullRangeMatch[1].trim();
    const right = fullRangeMatch[2].trim();

    const isoLeft = validateISODate(left);
    const isoRight = validateISODate(right);
    if (isoLeft && isoRight) {
      const dates = expandISODateRange(isoLeft, isoRight);
      if (dates.length === 0) return { kind: 'invalid', dates: [], isMultiDay: false };
      return {
        kind: 'dated',
        dates,
        startDate: dates[0],
        endDate: dates[dates.length - 1],
        isMultiDay: dates.length > 1,
      };
    }

    const parsedLeft = parseMonthDayYearToken(left);
    const parsedRight = parseMonthDayYearToken(right);
    if (parsedLeft && parsedRight) {
      const dates = expandISODateRange(parsedLeft, parsedRight);
      if (dates.length === 0) return { kind: 'invalid', dates: [], isMultiDay: false };
      return {
        kind: 'dated',
        dates,
        startDate: dates[0],
        endDate: dates[dates.length - 1],
        isMultiDay: dates.length > 1,
      };
    }

    const sharedYearMatch = /^([A-Za-z]+\s+\d{1,2})\s*[-–]\s*([A-Za-z]+\s+\d{1,2}),?\s+(\d{4})$/.exec(
      withoutParen
    );
    if (sharedYearMatch) {
      const year = sharedYearMatch[3];
      const startIso = parseMonthDayYearToken(`${sharedYearMatch[1]} ${year}`);
      const endIso = parseMonthDayYearToken(`${sharedYearMatch[2]} ${year}`);
      if (startIso && endIso) {
        const dates = expandISODateRange(startIso, endIso);
        if (dates.length === 0) return { kind: 'invalid', dates: [], isMultiDay: false };
        return {
          kind: 'dated',
          dates,
          startDate: dates[0],
          endDate: dates[dates.length - 1],
          isMultiDay: dates.length > 1,
        };
      }
      return { kind: 'invalid', dates: [], isMultiDay: false };
    }
  }

  return { kind: 'pending', dates: [], isMultiDay: false };
}

export function normalizeFestivalDateStatus(
  rawStatus: string | null | undefined,
  parsedKind: ParsedFestivalDateResult['kind'],
  isMoonSightingDependent = false
): NormalizedFestivalStatus {
  if (parsedKind === 'invalid') return 'invalid';
  if (parsedKind === 'pending') return 'pending';

  const status = rawStatus?.trim().toLowerCase();
  if (status === 'verified') return 'verified';
  if (status === 'confirmed') return 'confirmed';
  if (isMoonSightingDependent) {
    // Moon-sighting-dependent holidays retain provisional status until officially confirmed
    return 'estimated';
  }
  if (status === 'source_provided_unverified') return 'source_provided_unverified';
  if (status === 'provisional' || status === 'estimated' || status === 'approximate') {
    return 'estimated';
  }
  if (status === 'date_pending') return 'pending';

  return 'confirmed';
}

function stripMarkdownBold(text: string): string {
  return text.replace(/\*\*(.*?)\*\*/g, '$1').trim();
}

function buildFestivalDataset(): {
  allRecords: FestivalDirectoryItem[];
  datedOccasions: KeralaOccasion[];
  occasionsByMonth: Map<string, KeralaOccasion[]>;
  bankHolidaysByDate: Map<string, RawBankHolidayEntry>;
  moonSightingDates: Set<string>;
  bankHolidayRules?: RawBankHolidayRules;
  stats: FestivalDatasetStats;
} {
  const payload = rawFestivalsJson as RawFestivalsPayload | RawKeralaFestivalRecord[];
  const rawList: RawKeralaFestivalRecord[] = Array.isArray(payload)
    ? payload
    : Array.isArray(payload.festivals)
    ? payload.festivals
    : [];

  const bankHolidayEntries: RawBankHolidayEntry[] =
    !Array.isArray(payload) && Array.isArray(payload.bank_holidays_2027)
      ? payload.bank_holidays_2027
      : [];

  const bankHolidayRules = !Array.isArray(payload) ? payload.bank_holiday_rules : undefined;
  const moonSightingDates = new Set<string>(
    (bankHolidayRules?.moon_sighting_dependent_dates ?? [])
      .map((d) => validateISODate(String(d)))
      .filter((d): d is string => Boolean(d))
  );

  const bankHolidaysByDate = new Map<string, RawBankHolidayEntry>();
  for (const entry of bankHolidayEntries) {
    const valid = entry?.date ? validateISODate(entry.date) : null;
    if (!valid) continue;
    bankHolidaysByDate.set(valid, entry);
    if (entry.types?.includes('KERALA_NI_ACT_MOON_SIGHTING')) {
      moonSightingDates.add(valid);
    }
  }

  const allRecords: FestivalDirectoryItem[] = [];
  const datedOccasions: KeralaOccasion[] = [];
  const occasionsByMonth = new Map<string, KeralaOccasion[]>();
  const seenKeyPerDate = new Set<string>();

  let datedFestivals = 0;
  let pendingFestivals = 0;
  let invalidRecords = 0;
  let festivalsMatchingBankHolidays = 0;

  for (const raw of rawList) {
    if (!raw || !raw.id || !raw.name) {
      invalidRecords++;
      continue;
    }

    const parsed = parseFestivalDateRange(raw);
    const isMoonSightingDependent = parsed.dates.some((d) => moonSightingDates.has(d));
    const status = normalizeFestivalDateStatus(
      raw.date_status,
      parsed.kind,
      isMoonSightingDependent
    );

    if (status === 'invalid') {
      invalidRecords++;
    } else if (status === 'pending') {
      pendingFestivals++;
    } else {
      datedFestivals++;
    }

    const rawMatch = raw.bank_holiday_match;
    const bankHolidayMatch: BankHolidayMatchInfo = {
      isBankHoliday: Boolean(rawMatch?.is_bank_holiday),
      matchedDates: Array.isArray(rawMatch?.matched_dates)
        ? rawMatch.matched_dates.map((d) => String(d).trim()).filter(Boolean)
        : [],
      holidayNames: Array.isArray(rawMatch?.holiday_names)
        ? rawMatch.holiday_names.map((n) => String(n).trim()).filter(Boolean)
        : [],
      closureReasons: Array.isArray(rawMatch?.closure_reasons)
        ? rawMatch.closure_reasons.map((r) => String(r).trim()).filter(Boolean)
        : [],
      basis: rawMatch?.basis?.trim() || undefined,
    };

    if (bankHolidayMatch.isBankHoliday) {
      festivalsMatchingBankHolidays++;
    }

    const name = raw.name.trim();
    const malayalamName = raw.malayalam_name?.trim() || undefined;
    const district = raw.district?.trim() || undefined;
    const venueOrLocation = raw.venue_or_location?.trim() || undefined;
    const description = raw.description ? stripMarkdownBold(raw.description) : undefined;
    const tags = Array.isArray(raw.tags)
      ? raw.tags.map((t) => String(t).trim()).filter(Boolean)
      : [];
    const category = raw.category?.trim() || tags[0] || undefined;

    allRecords.push({
      id: raw.id,
      name,
      malayalamName,
      district,
      venueOrLocation,
      source: raw.source?.trim() || undefined,
      rawDate: raw.date?.trim() || undefined,
      originalDate: raw.original_date?.trim() || undefined,
      dateStatus: status,
      rawDateStatus: raw.date_status?.trim() || undefined,
      datePrecision: raw.date_precision?.trim() || undefined,
      isMajor: Boolean(raw.is_major),
      isMoonSightingDependent,
      bankHolidayMatch,
      description,
      category,
      tags,
      dates: parsed.dates,
      startDate: parsed.startDate,
      endDate: parsed.endDate,
      isMultiDay: parsed.isMultiDay,
    });

    if (status === 'pending' || status === 'invalid' || parsed.dates.length === 0) {
      continue;
    }

    const dedupeKeyBase = `${name.toLowerCase()}__${(venueOrLocation || district || '').toLowerCase()}`;
    const matchedDateSet = new Set(bankHolidayMatch.matchedDates);

    for (const iso of parsed.dates) {
      const dateDedupeKey = `${iso}__${dedupeKeyBase}`;
      if (seenKeyPerDate.has(dateDedupeKey)) {
        continue;
      }
      seenKeyPerDate.add(dateDedupeKey);

      const year = Number(iso.slice(0, 4));
      const monthKey = iso.slice(0, 7);
      const isDateBankMatch =
        bankHolidayMatch.isBankHoliday &&
        (matchedDateSet.size === 0 || matchedDateSet.has(iso));

      const occasion: KeralaOccasion = {
        id: `ktf-${raw.id}-${iso}`,
        date: iso,
        year,
        title: name,
        malayalamTitle: malayalamName || '',
        description,
        district,
        venue: venueOrLocation,
        category,
        tags: tags.length > 0 ? tags : undefined,
        dateStatus: status,
        dateLabel: raw.date?.trim() || undefined,
        isMajor: Boolean(raw.is_major),
        isMoonSightingDependent: moonSightingDates.has(iso),
        bankHolidayMatch: isDateBankMatch ? bankHolidayMatch : undefined,
        isGovernmentHoliday: false,
        isTraditionalFestival: true,
        isKeralaStateFestival: isDateBankMatch,
        source: 'kerala-festivals-json',
      };

      datedOccasions.push(occasion);
      const monthList = occasionsByMonth.get(monthKey);
      if (monthList) {
        monthList.push(occasion);
      } else {
        occasionsByMonth.set(monthKey, [occasion]);
      }
    }
  }

  return {
    allRecords,
    datedOccasions,
    occasionsByMonth,
    bankHolidaysByDate,
    moonSightingDates,
    bankHolidayRules,
    stats: {
      totalRecords: rawList.length,
      datedFestivals,
      datedCalendarEntries: datedOccasions.length,
      pendingFestivals,
      invalidRecords,
      bankHolidays2027Count: bankHolidaysByDate.size,
      festivalsMatchingBankHolidays,
    },
  };
}

const DATASET = buildFestivalDataset();

/**
 * Determine whether a specific Gregorian date is an official bank holiday:
 * - Present in `bank_holidays_2027` from `src/data/festivals.json`, OR
 * - Dynamically calculated recurring bank closure: Every Sunday, 2nd Saturday, or 4th Saturday.
 */
export function getBankHolidayInfoForDate(
  isoDate: string,
  year: number,
  month1Based: number,
  day: number
): BankHolidayDateInfo {
  const dt = new Date(year, month1Based - 1, day);
  const dow = dt.getDay();
  const isSunday = dow === 0;
  const saturdayIndex = dow === 6 ? Math.ceil(day / 7) : 0;
  const isSecondSaturday = saturdayIndex === 2;
  const isFourthSaturday = saturdayIndex === 4;
  const isRecurringClosure = isSunday || isSecondSaturday || isFourthSaturday;

  const entry = DATASET.bankHolidaysByDate.get(isoDate);
  const names = entry?.names?.map((n) => n.trim()).filter(Boolean) ?? [];
  const types = entry?.types?.map((t) => t.trim()).filter(Boolean) ?? [];
  const sources = entry?.sources?.map((s) => s.trim()).filter(Boolean) ?? [];

  if (names.length === 0 && isRecurringClosure) {
    if (isSunday) {
      names.push('Sunday (weekly bank closure)');
      types.push('WEEKLY_BANK_CLOSURE');
    } else if (isSecondSaturday) {
      names.push('Second Saturday (bank closure)');
      types.push('SATURDAY_BANK_CLOSURE');
    } else if (isFourthSaturday) {
      names.push('Fourth Saturday (bank closure)');
      types.push('SATURDAY_BANK_CLOSURE');
    }
  }

  return {
    isBankHoliday: Boolean(entry) || isRecurringClosure,
    isRecurringClosure,
    isSecondSaturday,
    isFourthSaturday,
    isMoonSightingDependent:
      DATASET.moonSightingDates.has(isoDate) ||
      types.includes('KERALA_NI_ACT_MOON_SIGHTING'),
    names,
    types,
    sources,
  };
}

export function getAllFestivalRecords(): FestivalDirectoryItem[] {
  return DATASET.allRecords;
}

export function getFestivalDatasetStats(): FestivalDatasetStats {
  return DATASET.stats;
}

export function getKeralaFestivalsForMonth(year: number, month1Based: number): KeralaOccasion[] {
  const monthKey = `${year}-${String(month1Based).padStart(2, '0')}`;
  return DATASET.occasionsByMonth.get(monthKey) ?? [];
}

export function getAllDatedKeralaFestivals(): KeralaOccasion[] {
  return DATASET.datedOccasions;
}

export async function fetchKeralaFestivals(): Promise<KeralaOccasion[]> {
  return DATASET.datedOccasions;
}
