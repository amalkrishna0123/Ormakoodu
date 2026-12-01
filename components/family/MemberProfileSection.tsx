'use client';

import React from 'react';
import {
  HiOutlinePhone,
  HiOutlineEnvelope,
  HiOutlineMapPin,
  HiOutlineUser,
  HiOutlineHeart,
  HiOutlineSparkles,
  HiOutlineCalendar,
  HiOutlineShieldExclamation,
  HiOutlinePencilSquare,
  HiOutlineDocumentText,
  HiOutlineInformationCircle,
} from 'react-icons/hi2';
import type { FamilyMemberDoc } from '@/lib/types';

interface MemberProfileSectionProps {
  member: FamilyMemberDoc;
  isAdmin: boolean;
  documentCount?: number;
  onEdit: () => void;
  onOpenDocuments: () => void;
}

function formatDateDisplay(iso?: string): string {
  if (!iso) return '—';
  const dt = new Date(iso + 'T00:00:00');
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function InfoRow({
  label,
  value,
  href,
}: {
  label: string;
  value?: string;
  href?: string;
}) {
  const display = value?.trim();
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span className="text-xs font-medium text-zinc-500">{label}</span>
      {display ? (
        href ? (
          <a
            href={href}
            className="text-sm font-medium text-[#e91e8c] underline-offset-2 hover:underline break-all sm:text-right"
          >
            {display}
          </a>
        ) : (
          <span className="text-sm font-medium text-zinc-900 sm:text-right">{display}</span>
        )
      ) : (
        <span className="text-xs text-zinc-400 sm:text-right">Not provided</span>
      )}
    </div>
  );
}

export default function MemberProfileSection({
  member,
  isAdmin,
  documentCount,
  onEdit,
  onOpenDocuments,
}: MemberProfileSectionProps) {
  const dob = member.dateOfBirth || member.birthDate;
  const relation = member.relationship || member.role;
  const notes = member.otherInfo || member.notes;

  const addressParts = [
    member.houseName,
    member.fullAddress,
    member.city,
    member.district,
    member.state,
    member.pinCode ? `PIN: ${member.pinCode}` : '',
  ].filter((p) => p && p.trim().length > 0);

  return (
    <div className="space-y-5">
      {/* Profile Hero Card */}
      <div className="rounded-2xl border border-zinc-200/80 bg-[#fcfbfa] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-zinc-950 text-xl font-semibold text-white shadow-sm">
              {member.photoUrl ? (
                <img
                  src={member.photoUrl}
                  alt={member.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                member.initials
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl">
                  {member.name}
                </h2>
                {member.bloodGroup && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                    <HiOutlineHeart className="h-3 w-3" />
                    {member.bloodGroup}
                  </span>
                )}
                {!member.isPublic && (
                  <span className="rounded-full border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                    Private
                  </span>
                )}
              </div>
              {member.malayalamName && (
                <p className="mt-0.5 text-sm text-zinc-600">{member.malayalamName}</p>
              )}
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
                <span className="font-medium text-zinc-700">{relation}</span>
                {member.birthStar && (
                  <span className="inline-flex items-center gap-1">
                    <HiOutlineSparkles className="h-3.5 w-3.5 text-amber-500" />
                    {member.birthStar}
                  </span>
                )}
                {dob && (
                  <span className="inline-flex items-center gap-1">
                    <HiOutlineCalendar className="h-3.5 w-3.5 text-zinc-400" />
                    {formatDateDisplay(dob)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenDocuments}
              className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-800"
            >
              <HiOutlineDocumentText className="h-4 w-4" />
              Documents
              {typeof documentCount === 'number' && (
                <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[11px]">
                  {documentCount}
                </span>
              )}
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50"
              >
                <HiOutlinePencilSquare className="h-4 w-4" />
                Edit Profile
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Personal Information */}
        <section className="rounded-2xl border border-zinc-200/80 bg-[#fcfbfa] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wider text-zinc-500 uppercase">
            <HiOutlineUser className="h-4 w-4 text-zinc-700" />
            Personal Information
          </div>
          <div className="divide-y divide-zinc-100">
            <InfoRow label="Full Name" value={member.name} />
            <InfoRow label="Relationship" value={relation} />
            <InfoRow label="Date of Birth" value={dob ? formatDateDisplay(dob) : undefined} />
            <InfoRow label="Gender" value={member.gender} />
            <InfoRow label="Blood Group" value={member.bloodGroup} />
            <InfoRow label="Birth Star (Nakshatram)" value={member.birthStar} />
          </div>
        </section>

        {/* Contact Information */}
        <section className="rounded-2xl border border-zinc-200/80 bg-[#fcfbfa] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wider text-zinc-500 uppercase">
            <HiOutlinePhone className="h-4 w-4 text-zinc-700" />
            Contact Details
          </div>
          <div className="divide-y divide-zinc-100">
            <InfoRow
              label="Mobile Number"
              value={member.mobileNumber}
              href={member.mobileNumber ? `tel:${member.mobileNumber.replace(/\s+/g, '')}` : undefined}
            />
            <InfoRow
              label="Alternative Number"
              value={member.alternativeContactNumber}
              href={
                member.alternativeContactNumber
                  ? `tel:${member.alternativeContactNumber.replace(/\s+/g, '')}`
                  : undefined
              }
            />
            <InfoRow
              label="Email Address"
              value={member.email}
              href={member.email ? `mailto:${member.email}` : undefined}
            />
          </div>
          {(member.mobileNumber || member.email) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {member.mobileNumber && (
                <a
                  href={`tel:${member.mobileNumber.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition hover:border-[#e91e8c] hover:text-[#e91e8c]"
                >
                  <HiOutlinePhone className="h-3.5 w-3.5" />
                  Call Mobile
                </a>
              )}
              {member.email && (
                <a
                  href={`mailto:${member.email}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition hover:border-[#e91e8c] hover:text-[#e91e8c]"
                >
                  <HiOutlineEnvelope className="h-3.5 w-3.5" />
                  Send Email
                </a>
              )}
            </div>
          )}
        </section>

        {/* Address Details */}
        <section className="rounded-2xl border border-zinc-200/80 bg-[#fcfbfa] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wider text-zinc-500 uppercase">
            <HiOutlineMapPin className="h-4 w-4 text-zinc-700" />
            Address Details
          </div>
          <div className="divide-y divide-zinc-100">
            <InfoRow label="House Name" value={member.houseName} />
            <InfoRow label="Full Address" value={member.fullAddress} />
            <InfoRow label="City" value={member.city} />
            <InfoRow label="District" value={member.district} />
            <InfoRow label="State" value={member.state} />
            <InfoRow label="PIN Code" value={member.pinCode} />
          </div>
          {addressParts.length > 0 && (
            <p className="mt-3 rounded-xl border border-zinc-200/70 bg-white p-3 text-xs leading-relaxed text-zinc-600">
              {addressParts.join(', ')}
            </p>
          )}
        </section>

        {/* Emergency Contact & Other Info */}
        <section className="rounded-2xl border border-zinc-200/80 bg-[#fcfbfa] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wider text-zinc-500 uppercase">
            <HiOutlineShieldExclamation className="h-4 w-4 text-zinc-700" />
            Emergency Contact & Notes
          </div>
          <div className="divide-y divide-zinc-100">
            <InfoRow label="Emergency Contact" value={member.emergencyContactName} />
            <InfoRow label="Relation" value={member.emergencyContactRelation} />
            <InfoRow
              label="Emergency Phone"
              value={member.emergencyContactNumber}
              href={
                member.emergencyContactNumber
                  ? `tel:${member.emergencyContactNumber.replace(/\s+/g, '')}`
                  : undefined
              }
            />
          </div>
          {notes && (
            <div className="mt-3 rounded-xl border border-zinc-200/70 bg-white p-3">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 uppercase">
                <HiOutlineInformationCircle className="h-3.5 w-3.5" />
                Other Information
              </div>
              <p className="text-xs leading-relaxed text-zinc-700 whitespace-pre-line">{notes}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

