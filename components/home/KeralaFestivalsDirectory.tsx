'use client';

import React, { useMemo, useState } from 'react';
import {
  getAllFestivalRecords,
  getFestivalDatasetStats,
  type FestivalDirectoryItem,
  type NormalizedFestivalStatus,
} from '@/lib/keralaFestivals';

type StatusFilter = 'all' | 'dated' | 'bank_holiday' | NormalizedFestivalStatus;

const PAGE_SIZE = 24;

function getStatusBadge(
  status: NormalizedFestivalStatus,
  isMoonSighting?: boolean
): {
  label: string;
  className: string;
} {
  if (isMoonSighting && status !== 'verified' && status !== 'confirmed') {
    return { label: 'Provisional (Moon Sighting)', className: 'bg-amber-100 text-amber-800' };
  }
  switch (status) {
    case 'verified':
      return { label: 'Verified', className: 'bg-emerald-100 text-emerald-800' };
    case 'confirmed':
      return { label: 'Confirmed', className: 'bg-amber-100 text-amber-800' };
    case 'estimated':
      return { label: 'Estimated', className: 'bg-amber-100 text-amber-800' };
    case 'source_provided_unverified':
      return { label: 'Unverified', className: 'bg-zinc-100 text-zinc-700' };
    case 'pending':
      return { label: 'Date Pending', className: 'bg-zinc-100 text-zinc-500' };
    case 'invalid':
      return { label: 'Invalid Date', className: 'bg-zinc-100 text-zinc-500' };
  }
}

export default function KeralaFestivalsDirectory() {
  const allFestivals = useMemo(() => getAllFestivalRecords(), []);
  const stats = useMemo(() => getFestivalDatasetStats(), []);

  const districts = useMemo(() => {
    const set = new Set<string>();
    for (const f of allFestivals) {
      if (f.district) set.add(f.district);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allFestivals]);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('dated');
  const [districtFilter, setDistrictFilter] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allFestivals.filter((f: FestivalDirectoryItem) => {
      if (statusFilter === 'dated') {
        if (f.dateStatus === 'pending' || f.dateStatus === 'invalid') return false;
      } else if (statusFilter === 'bank_holiday') {
        if (!f.bankHolidayMatch.isBankHoliday) return false;
      } else if (statusFilter !== 'all' && f.dateStatus !== statusFilter) {
        return false;
      }

      if (districtFilter !== 'all' && f.district !== districtFilter) {
        return false;
      }

      if (q) {
        const haystack = [
          f.name,
          f.malayalamName,
          f.district,
          f.venueOrLocation,
          f.category,
          ...(f.tags || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [allFestivals, query, statusFilter, districtFilter]);

  const visibleItems = filtered.slice(0, visibleCount);

  return (
    <section
      id="kerala-festivals"
      className="mt-6 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.04)]"
      aria-labelledby="kerala-festivals-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3.5">
        <div>
          <h2
            id="kerala-festivals-heading"
            className="text-base font-semibold tracking-tight text-zinc-950"
          >
            Kerala Festivals Directory
          </h2>
          <p
            className="text-xs text-zinc-500"
            style={{
              fontFamily: "var(--font-noto-malayalam), 'Noto Sans Malayalam', sans-serif",
            }}
          >
            കേരളത്തിലെ ഉത്സവങ്ങളും ആഘോഷങ്ങളും ({stats.totalRecords} records · {stats.datedFestivals} dated)
          </p>
        </div>
        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
          {filtered.length} shown
        </span>
      </div>

      {/* Filters */}
      <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          placeholder="Search festival, temple, or district..."
          aria-label="Search Kerala festivals"
          className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-red-400 focus:outline-none"
        />

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as StatusFilter);
            setVisibleCount(PAGE_SIZE);
          }}
          aria-label="Filter by date status"
          className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-800 focus:border-red-400 focus:outline-none"
        >
          <option value="dated">Dated Festivals ({stats.datedFestivals})</option>
          <option value="bank_holiday">
            On Bank Holidays ({stats.festivalsMatchingBankHolidays})
          </option>
          <option value="all">All Festivals ({stats.totalRecords})</option>
          <option value="verified">Verified</option>
          <option value="confirmed">Confirmed</option>
          <option value="estimated">Estimated / Provisional</option>
          <option value="source_provided_unverified">Unverified</option>
          <option value="pending">Date Pending ({stats.pendingFestivals})</option>
        </select>

        <select
          value={districtFilter}
          onChange={(e) => {
            setDistrictFilter(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          aria-label="Filter by district"
          className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-800 focus:border-red-400 focus:outline-none"
        >
          <option value="all">All Districts</option>
          {districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {/* Listing */}
      {visibleItems.length === 0 ? (
        <p className="py-8 text-center text-xs text-zinc-500">
          No festivals match your current filter.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-zinc-100">
          {visibleItems.map((fest) => {
            const badge = getStatusBadge(fest.dateStatus, fest.isMoonSightingDependent);
            const isBankMatch = fest.bankHolidayMatch.isBankHoliday;
            return (
              <li key={fest.id} className="py-3 first:pt-1 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-zinc-950">
                        {fest.name}
                      </span>
                      {isBankMatch && (
                        <span className="inline-flex rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                          Bank Holiday
                        </span>
                      )}
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      {fest.isMajor && (
                        <span className="inline-flex rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                          Major
                        </span>
                      )}
                    </div>

                    {fest.malayalamName && (
                      <p
                        className={`mt-0.5 text-xs font-medium ${
                          isBankMatch ? 'text-red-700' : 'text-amber-800'
                        }`}
                        style={{
                          fontFamily:
                            "var(--font-noto-malayalam), 'Noto Sans Malayalam', sans-serif",
                        }}
                      >
                        {fest.malayalamName}
                      </p>
                    )}

                    <p className="mt-0.5 text-xs text-zinc-500">
                      {[fest.venueOrLocation, fest.district].filter(Boolean).join(' · ') || 'Kerala'}
                      {fest.rawDate ? ` · ${fest.rawDate}` : ''}
                    </p>

                    {fest.description && (
                      <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                        {fest.description}
                      </p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {visibleCount < filtered.length && (
        <div className="mt-4 flex justify-center border-t border-zinc-100 pt-3">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
            className="rounded-full border border-zinc-200 bg-white px-4 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-red-300 hover:text-red-700"
          >
            Load more ({filtered.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </section>
  );
}

