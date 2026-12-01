'use client';

import React, { useEffect, useState } from 'react';
import {
  HiOutlineXMark,
  HiOutlineCamera,
  HiOutlineTrash,
  HiOutlineCheckCircle,
  HiOutlineExclamationCircle,
} from 'react-icons/hi2';
import type { FamilyMemberDoc } from '@/lib/types';
import { saveFamilyMember } from '@/lib/firestoreService';
import {
  uploadImageToCloudinary,
  deleteImageFromCloudinary,
  validateImageFile,
} from '@/lib/cloudinaryUpload';

interface MemberEditModalProps {
  open: boolean;
  member: FamilyMemberDoc | null;
  onClose: () => void;
  onSaved?: (memberId: string) => void;
}

const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const GENDERS = ['', 'Male', 'Female', 'Other'];

function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export default function MemberEditModal({
  open,
  member,
  onClose,
  onSaved,
}: MemberEditModalProps) {
  const [name, setName] = useState(member?.name || '');
  const [malayalamName, setMalayalamName] = useState(member?.malayalamName || '');
  const [relationship, setRelationship] = useState(
    member?.relationship || member?.role || ''
  );
  const [dateOfBirth, setDateOfBirth] = useState(
    member?.dateOfBirth || member?.birthDate || ''
  );
  const [gender, setGender] = useState(member?.gender || '');
  const [bloodGroup, setBloodGroup] = useState(member?.bloodGroup || '');
  const [birthStar, setBirthStar] = useState(member?.birthStar || '');
  const [mobileNumber, setMobileNumber] = useState(member?.mobileNumber || '');
  const [alternativeContactNumber, setAlternativeContactNumber] = useState(
    member?.alternativeContactNumber || ''
  );
  const [email, setEmail] = useState(member?.email || '');
  const [houseName, setHouseName] = useState(member?.houseName || '');
  const [fullAddress, setFullAddress] = useState(member?.fullAddress || '');
  const [city, setCity] = useState(member?.city || '');
  const [district, setDistrict] = useState(member?.district || '');
  const [stateName, setStateName] = useState(member?.state ?? (member ? '' : 'Kerala'));
  const [pinCode, setPinCode] = useState(member?.pinCode || '');
  const [emergencyContactName, setEmergencyContactName] = useState(
    member?.emergencyContactName || ''
  );
  const [emergencyContactRelation, setEmergencyContactRelation] = useState(
    member?.emergencyContactRelation || ''
  );
  const [emergencyContactNumber, setEmergencyContactNumber] = useState(
    member?.emergencyContactNumber || ''
  );
  const [otherInfo, setOtherInfo] = useState(member?.otherInfo || member?.notes || '');
  const [isPublic, setIsPublic] = useState(member ? member.isPublic !== false : true);

  const [photoUrl] = useState(member?.photoUrl || '');
  const [photoPublicId] = useState(member?.photoPublicId || '');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  if (!open) return null;

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setError(err);
      return;
    }
    setError('');
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    setRemoveExistingPhoto(false);
  };

  const handleClearPhoto = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(null);
    setPhotoPreview('');
    setRemoveExistingPhoto(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Full Name is required.');
      return;
    }
    if (!relationship.trim()) {
      setError('Relationship / Role is required.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      let nextPhotoUrl: string | undefined = photoUrl || undefined;
      let nextPhotoPublicId: string | undefined = photoPublicId || undefined;

      if (removeExistingPhoto && photoPublicId) {
        await deleteImageFromCloudinary(photoPublicId, 'image').catch(() => {});
        nextPhotoUrl = '';
        nextPhotoPublicId = '';
      }

      if (photoFile) {
        if (photoPublicId && !removeExistingPhoto) {
          await deleteImageFromCloudinary(photoPublicId, 'image').catch(() => {});
        }
        const uploaded = await uploadImageToCloudinary(photoFile, 'ormakoodu/family-photos');
        nextPhotoUrl = uploaded.secureUrl;
        nextPhotoPublicId = uploaded.publicId;
      }

      const rel = relationship.trim();
      const savedId = await saveFamilyMember(
        {
          name: name.trim(),
          malayalamName: malayalamName.trim() || undefined,
          role: rel,
          relationship: rel,
          initials: computeInitials(name),
          photoUrl: nextPhotoUrl,
          photoPublicId: nextPhotoPublicId,
          dateOfBirth: dateOfBirth || undefined,
          birthDate: dateOfBirth || undefined,
          gender: gender || undefined,
          bloodGroup: bloodGroup || undefined,
          birthStar: birthStar.trim() || undefined,
          mobileNumber: mobileNumber.trim() || undefined,
          alternativeContactNumber: alternativeContactNumber.trim() || undefined,
          email: email.trim() || undefined,
          houseName: houseName.trim() || undefined,
          fullAddress: fullAddress.trim() || undefined,
          city: city.trim() || undefined,
          district: district.trim() || undefined,
          state: stateName.trim() || undefined,
          pinCode: pinCode.trim() || undefined,
          emergencyContactName: emergencyContactName.trim() || undefined,
          emergencyContactRelation: emergencyContactRelation.trim() || undefined,
          emergencyContactNumber: emergencyContactNumber.trim() || undefined,
          otherInfo: otherInfo.trim() || undefined,
          notes: otherInfo.trim() || undefined,
          isPublic,
        },
        member?.id
      );

      setSuccess(member ? 'Member profile updated.' : 'Family member added.');
      onSaved?.(savedId);
      setTimeout(() => {
        onClose();
      }, 450);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save member profile.');
    } finally {
      setSaving(false);
    }
  };

  const displayPhoto = photoPreview || (removeExistingPhoto ? '' : photoUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={member ? 'Edit Family Member Profile' : 'Add Family Member'}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-zinc-950">
              {member ? 'Edit Member Profile' : 'Add Family Member'}
            </h2>
            <p className="text-xs text-zinc-500">
              Update personal, contact, address, and emergency details.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Close modal"
          >
            <HiOutlineXMark className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Profile Photo */}
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-zinc-200/80 bg-[#fcfbfa] p-4">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-950 text-sm font-semibold text-white">
              {displayPhoto ? (
                <img
                  src={displayPhoto}
                  alt={name || 'Member photo'}
                  className="h-full w-full object-cover"
                />
              ) : (
                computeInitials(name || member?.name || 'FM')
              )}
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold text-zinc-800">Profile Photo</p>
              <p className="mt-0.5 text-[11px] text-zinc-500">
                JPG, PNG, WebP, or AVIF up to 5 MB. Stored securely in Cloudinary.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50">
                  <HiOutlineCamera className="h-3.5 w-3.5" />
                  {displayPhoto ? 'Change Photo' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                </label>
                {displayPhoto && (
                  <button
                    type="button"
                    onClick={handleClearPhoto}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-100"
                  >
                    <HiOutlineTrash className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Basic & Personal Information */}
          <div>
            <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-zinc-500 uppercase">
              Personal Information
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rajan Menon"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Malayalam Name
                </label>
                <input
                  type="text"
                  value={malayalamName}
                  onChange={(e) => setMalayalamName(e.target.value)}
                  placeholder="Optional"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Relationship / Role *
                </label>
                <input
                  type="text"
                  required
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  placeholder="e.g. Father, Mother, Son"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Gender
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                >
                  <option value="">Select gender</option>
                  {GENDERS.filter(Boolean).map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Blood Group
                </label>
                <select
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                >
                  <option value="">Select blood group</option>
                  {BLOOD_GROUPS.filter(Boolean).map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Birth Star / Nakshatram
                </label>
                <input
                  type="text"
                  value={birthStar}
                  onChange={(e) => setBirthStar(e.target.value)}
                  placeholder="e.g. Rohini"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Contact Information */}
          <div>
            <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-zinc-500 uppercase">
              Contact Information
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Alternative Contact Number
                </label>
                <input
                  type="tel"
                  value={alternativeContactNumber}
                  onChange={(e) => setAlternativeContactNumber(e.target.value)}
                  placeholder="Optional secondary number"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Address Details */}
          <div>
            <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-zinc-500 uppercase">
              Address Details
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  House Name
                </label>
                <input
                  type="text"
                  value={houseName}
                  onChange={(e) => setHouseName(e.target.value)}
                  placeholder="e.g. Sreeragam House"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Full Address
                </label>
                <textarea
                  rows={2}
                  value={fullAddress}
                  onChange={(e) => setFullAddress(e.target.value)}
                  placeholder="Street, locality, landmark"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  City
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Thrissur"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  District
                </label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="e.g. Thrissur"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  State
                </label>
                <input
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="e.g. Kerala"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  PIN Code
                </label>
                <input
                  type="text"
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value)}
                  placeholder="e.g. 680001"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Emergency Contact & Other Info */}
          <div>
            <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-zinc-500 uppercase">
              Emergency Contact & Other Details
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Contact Name
                </label>
                <input
                  type="text"
                  value={emergencyContactName}
                  onChange={(e) => setEmergencyContactName(e.target.value)}
                  placeholder="Emergency contact"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Relation
                </label>
                <input
                  type="text"
                  value={emergencyContactRelation}
                  onChange={(e) => setEmergencyContactRelation(e.target.value)}
                  placeholder="e.g. Spouse"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={emergencyContactNumber}
                  onChange={(e) => setEmergencyContactNumber(e.target.value)}
                  placeholder="+91 ..."
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Other Personal Information / Notes
                </label>
                <textarea
                  rows={2}
                  value={otherInfo}
                  onChange={(e) => setOtherInfo(e.target.value)}
                  placeholder="Occupation, medical notes, allergies, or other relevant information"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="h-4 w-4 accent-[#e91e8c]"
            />
            Visible on public Family page
          </label>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              <HiOutlineExclamationCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
              <HiOutlineCheckCircle className="h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-zinc-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#e91e8c] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#d1177c] disabled:opacity-60"
            >
              {saving ? 'Saving…' : member ? 'Save Changes' : 'Add Member'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
