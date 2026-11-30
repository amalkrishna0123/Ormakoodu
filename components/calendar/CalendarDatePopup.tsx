'use client';

import React, { useEffect } from 'react';
import Image from 'next/image';
import type { CalendarDay } from '@/lib/calendarData';
import type { OccasionDateStatus } from '@/lib/keralaHolidays';
import type { CalendarEventDoc } from '@/lib/types';

interface CalendarDatePopupProps {
  day: CalendarDay | null;
  events: CalendarEventDoc[];
  onClose: () => void;
}

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatFullGregorian(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  return `${MONTH_NAMES[m - 1]} ${d}, ${y} · ${WEEKDAY_NAMES[dt.getDay()]}`;
}

function getFestivalStatusBadge(
  status?: OccasionDateStatus,
  isMoonSighting?: boolean
): {
  label: string;
  className: string;
} | null {
  if (isMoonSighting && status !== 'verified' && status !== 'confirmed') {
    return {
      label: 'Provisional (Moon Sighting)',
      className: 'bg-amber-100 text-amber-800',
    };
  }
  switch (status) {
    case 'verified':
      return {
        label: 'Verified',
        className: 'bg-emerald-100 text-emerald-800',
      };
    case 'confirmed':
      return {
        label: 'Confirmed',
        className: 'bg-amber-100 text-amber-800',
      };
    case 'estimated':
      return {
        label: 'Estimated',
        className: 'bg-amber-100 text-amber-800',
      };
    case 'source_provided_unverified':
      return {
        label: 'Unverified',
        className: 'bg-zinc-100 text-zinc-700',
      };
    default:
      return null;
  }
}

export default function CalendarDatePopup({
  day,
  events,
  onClose,
}: CalendarDatePopupProps) {
  useEffect(() => {
    if (!day) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [day, onClose]);

  if (!day) return null;

  const govHolidays = day.occasions.filter((o) => o.isGovernmentHoliday);
  const festivals = day.occasions.filter((o) => o.isTraditionalFestival);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Details for ${day.isoDate}`}
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-200/90 bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-3.5">
          <div>
            <p className="text-xs font-medium text-zinc-500">
              {formatFullGregorian(day.isoDate)}
            </p>
            <h3
              className="mt-1 text-xl font-bold text-zinc-950"
              style={{
                fontFamily: "var(--font-noto-malayalam), 'Noto Sans Malayalam', sans-serif",
              }}
            >
              {day.malayalamMonthMl} {day.malayalamDate}
            </h3>
            <p className="mt-0.5 text-xs text-zinc-500">
              {day.malayalamMonthEn} {day.malayalamDay} · Kollavarsham {day.kollavarsham}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close date details"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-200 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
          >
            ✕
          </button>
        </div>

        {/* Panchangam / Nakshatram */}
        <div className="mt-3.5 rounded-xl border border-zinc-200/70 bg-[#fcfbfa] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
              Thrissur Panchangam
            </span>
            <span className="text-[11px] text-zinc-400">
              Sunrise {day.sunriseIST} · Sunset {day.sunsetIST}
            </span>
          </div>
          <p
            className="mt-1 text-sm font-semibold text-zinc-900"
            style={{
              fontFamily: "var(--font-noto-malayalam), 'Noto Sans Malayalam', sans-serif",
            }}
          >
            നക്ഷത്രം: {day.nakshatram} ({day.nakshatramEn})
          </p>
          {day.nakshatramEndTimeIST && day.nextNakshatramMl && (
            <p
              className="mt-0.5 text-xs text-zinc-600"
              style={{
                fontFamily: "var(--font-noto-malayalam), 'Noto Sans Malayalam', sans-serif",
              }}
            >
              {day.nakshatramEndTimeIST} വരെ, തുടർന്ന് {day.nextNakshatramMl}
            </p>
          )}
        </div>

        {/* Bank Holidays (Red is reserved exclusively for bank holidays) */}
        {day.isBankHoliday && (
          <div className="mt-3.5 space-y-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-wide text-red-600">
              Bank Holiday
            </h4>
            {day.bankHolidayNames.map((name, idx) => (
              <div
                key={`bank-${idx}`}
                className="rounded-xl border border-red-200/70 bg-red-50/70 px-3 py-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-red-800">{name}</span>
                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                    Bank Closed
                  </span>
                </div>
                {day.isMoonSightingBankHoliday && (
                  <p className="mt-1 text-[11px] font-medium text-red-700/85">
                    Provisional · Subject to moon sighting confirmation
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Non-bank-holiday Government / Restricted Observances (non-red) */}
        {!day.isBankHoliday && govHolidays.length > 0 && (
          <div className="mt-3.5 space-y-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-600">
              Public Observances
            </h4>
            {govHolidays.map((h) => (
              <div
                key={h.id}
                className="rounded-xl border border-zinc-200/80 bg-zinc-50 px-3 py-2"
              >
                <span className="text-xs font-semibold text-zinc-900">{h.title}</span>
                {h.malayalamTitle && (
                  <p
                    className="mt-0.5 text-xs text-zinc-700"
                    style={{
                      fontFamily: "var(--font-noto-malayalam), 'Noto Sans Malayalam', sans-serif",
                    }}
                  >
                    {h.malayalamTitle}
                  </p>
                )}
                {h.description && (
                  <p className="mt-1 text-[11px] text-zinc-600">{h.description}</p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Kerala Public Festivals */}
        {festivals.length > 0 && (
          <div className="mt-3.5 space-y-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
              Kerala Festivals ({festivals.length})
            </h4>
            {festivals.map((f) => {
              const isBankMatch = Boolean(f.bankHolidayMatch?.isBankHoliday);
              const statusBadge = getFestivalStatusBadge(
                f.dateStatus,
                f.isMoonSightingDependent
              );

              const cardStyle = isBankMatch
                ? 'border-red-200/80 bg-red-50/60'
                : 'border-amber-200/80 bg-amber-50/60';
              const titleColor = isBankMatch ? 'text-red-950' : 'text-amber-950';
              const mlColor = isBankMatch ? 'text-red-800' : 'text-amber-800';
              const metaColor = isBankMatch ? 'text-red-900/80' : 'text-amber-900/80';
              const subColor = isBankMatch ? 'text-red-700/85' : 'text-amber-800/85';
              const tagStyle = isBankMatch
                ? 'bg-red-100/70 text-red-800'
                : 'bg-amber-100/70 text-amber-900';

              return (
                <div
                  key={`fest-${f.id}`}
                  className={`rounded-xl border px-3 py-2.5 ${cardStyle}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <span className={`text-xs font-semibold ${titleColor}`}>{f.title}</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isBankMatch && (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                          Bank Holiday
                        </span>
                      )}
                      {f.category && (
                        <span className="rounded-full border border-zinc-200/80 bg-white/80 px-2 py-0.5 text-[10px] font-medium text-zinc-700">
                          {f.category}
                        </span>
                      )}
                      {statusBadge && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusBadge.className}`}
                        >
                          {statusBadge.label}
                        </span>
                      )}
                    </div>
                  </div>
                  {f.malayalamTitle && (
                    <p
                      className={`mt-0.5 text-xs font-medium ${mlColor}`}
                      style={{
                        fontFamily: "var(--font-noto-malayalam), 'Noto Sans Malayalam', sans-serif",
                      }}
                    >
                      {f.malayalamTitle}
                    </p>
                  )}
                  {(f.district || f.venue) && (
                    <p className={`mt-1 text-[11px] ${metaColor}`}>
                      {[f.venue, f.district].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  {f.dateLabel && (
                    <p className={`mt-0.5 text-[11px] font-medium ${subColor}`}>
                      Schedule: {f.dateLabel}
                    </p>
                  )}
                  {isBankMatch && f.bankHolidayMatch?.holidayNames?.length ? (
                    <p className="mt-0.5 text-[11px] font-medium text-red-700">
                      Bank Closure: {f.bankHolidayMatch.holidayNames.join(', ')}
                    </p>
                  ) : null}
                  {f.description && (
                    <p className={`mt-1 text-[11px] leading-relaxed ${metaColor}`}>
                      {f.description}
                    </p>
                  )}
                  {f.tags && f.tags.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {f.tags.map((tag) => (
                        <span
                          key={tag}
                          className={`rounded px-1.5 py-0.5 text-[10px] ${tagStyle}`}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Admin-Created Events (all events on this date) */}
        <div className="mt-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-[11px] font-semibold uppercase tracking-wide text-[#c0185a]">
              Family Events ({events.length})
            </h4>
          </div>

          {events.length === 0 ? (
            <p className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-3 text-center text-xs text-zinc-500">
              No family events scheduled for this date.
            </p>
          ) : (
            events.map((ev) => (
              <article
                key={ev.id}
                className="overflow-hidden rounded-xl border border-[#e91e8c]/20 bg-[#fff5fa]/50 p-3"
              >
                {ev.imageUrl && (
                  <div className="relative mb-2.5 h-36 w-full overflow-hidden rounded-lg bg-zinc-100">
                    <Image
                      src={ev.imageUrl}
                      alt={ev.title}
                      fill
                      sizes="380px"
                      className="object-cover"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex rounded-full bg-[#fff0f7] px-2.5 py-0.5 text-[10px] font-semibold text-[#c0185a]">
                    {ev.categoryName}
                  </span>
                  {(ev.startTime || ev.endTime) && (
                    <span className="text-[11px] font-medium text-zinc-600">
                      {ev.startTime}
                      {ev.endTime ? ` – ${ev.endTime}` : ''}
                    </span>
                  )}
                </div>

                <h5 className="mt-1.5 text-sm font-semibold text-zinc-950">{ev.title}</h5>
                {ev.malayalamTitle && (
                  <p
                    className="text-xs font-medium text-[#c0185a]"
                    style={{
                      fontFamily: "var(--font-noto-malayalam), 'Noto Sans Malayalam', sans-serif",
                    }}
                  >
                    {ev.malayalamTitle}
                  </p>
                )}

                {ev.description && (
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600">{ev.description}</p>
                )}

                {/* Category-specific metadata */}
                {ev.details && (
                  <div className="mt-2 space-y-0.5 border-t border-[#e91e8c]/10 pt-2 text-[11px] text-zinc-600">
                    {ev.details.personName && (
                      <p>
                        <strong>Person:</strong> {ev.details.personName}
                      </p>
                    )}
                    {ev.details.coupleNames && (
                      <p>
                        <strong>Couple:</strong> {ev.details.coupleNames}
                      </p>
                    )}
                    {ev.details.destination && (
                      <p>
                        <strong>Destination:</strong> {ev.details.destination}
                        {ev.details.departureDate && ev.details.returnDate
                          ? ` (${ev.details.departureDate} to ${ev.details.returnDate})`
                          : ''}
                      </p>
                    )}
                    {ev.details.movieName && (
                      <p>
                        <strong>Movie:</strong> {ev.details.movieName}
                        {ev.details.platformOrTheatre ? ` · ${ev.details.platformOrTheatre}` : ''}
                      </p>
                    )}
                    {ev.details.programmeName && (
                      <p>
                        <strong>Programme:</strong> {ev.details.programmeName}
                        {ev.details.location ? ` · ${ev.details.location}` : ''}
                      </p>
                    )}
                    {ev.details.festivalName && (
                      <p>
                        <strong>Festival:</strong> {ev.details.festivalName}
                      </p>
                    )}
                    {ev.details.venue && (
                      <p>
                        <strong>Venue:</strong> {ev.details.venue}
                        {ev.details.participants ? ` · ${ev.details.participants}` : ''}
                      </p>
                    )}
                    {ev.details.occasionName && (
                      <p>
                        <strong>Occasion:</strong> {ev.details.occasionName}
                      </p>
                    )}
                  </div>
                )}

                {ev.recurrence?.type === 'yearly' && (
                  <span className="mt-2 inline-block text-[10px] font-medium text-zinc-500">
                    Repeats yearly
                  </span>
                )}
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

