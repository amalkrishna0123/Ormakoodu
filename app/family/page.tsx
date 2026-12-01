'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import Navbar from '@/components/home/Navbar';
import HomeFooter from '@/components/home/HomeFooter';
import PageHeaderBanner from '@/components/common/PageHeaderBanner';
import MemberProfileSection from '@/components/family/MemberProfileSection';
import MemberEditModal from '@/components/family/MemberEditModal';
import MemberDocumentsSection from '@/components/family/MemberDocumentsSection';
import DocumentUploadModal from '@/components/family/DocumentUploadModal';
import DocumentViewerModal from '@/components/family/DocumentViewerModal';
import { getFirebaseAuth } from '@/lib/firebase';
import {
  isAuthorizedAdmin,
  subscribeAllFamilyMembers,
  subscribeMemberDocuments,
  subscribePublicFamilyMembers,
} from '@/lib/firestoreService';
import type { FamilyMemberDoc, MemberDocumentDoc } from '@/lib/types';
import {
  HiOutlineUsers,
  HiOutlineArrowLeft,
  HiOutlineUser,
  HiOutlineDocumentText,
  HiOutlinePhone,
  HiOutlineChevronRight,
} from 'react-icons/hi2';

export default function FamilyPage() {
  const [members, setMembers] = useState<FamilyMemberDoc[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'profile' | 'documents'>('profile');

  // Documents for the currently selected member only
  const [memberDocs, setMemberDocs] = useState<MemberDocumentDoc[]>([]);
  const [docsLoaded, setDocsLoaded] = useState(false);

  // Modals
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<FamilyMemberDoc | null>(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [addPagesTargetDoc, setAddPagesTargetDoc] = useState<MemberDocumentDoc | null>(null);
  const [viewerDocId, setViewerDocId] = useState<string | null>(null);

  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const ok = await isAuthorizedAdmin(user.uid, user.email);
        setIsAdmin(ok);
      } else {
        setIsAdmin(false);
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    const unsub = isAdmin
      ? subscribeAllFamilyMembers(
          (list) => {
            setMembers(list);
            setLoaded(true);
          },
          () => setLoaded(true)
        )
      : subscribePublicFamilyMembers(
          (list) => {
            setMembers(list);
            setLoaded(true);
          },
          () => setLoaded(true)
        );
    return () => unsub();
  }, [isAdmin]);

  const selectedMember = useMemo(
    () => members.find((m) => m.id === selectedMemberId) || null,
    [members, selectedMemberId]
  );

  // Strictly subscribe to documents of the selected member only
  useEffect(() => {
    if (!selectedMemberId) return;
    const unsub = subscribeMemberDocuments(
      selectedMemberId,
      (docs) => {
        setMemberDocs(docs);
        setDocsLoaded(true);
      },
      () => setDocsLoaded(true)
    );
    return () => unsub();
  }, [selectedMemberId]);

  const viewerDocument = useMemo(
    () => memberDocs.find((d) => d.documentId === viewerDocId) || null,
    [memberDocs, viewerDocId]
  );

  const handleSelectMember = (memberId: string, tab: 'profile' | 'documents' = 'profile') => {
    if (memberId !== selectedMemberId) {
      setMemberDocs([]);
      setDocsLoaded(false);
    }
    setSelectedMemberId(memberId);
    setActiveTab(tab);
    setViewerDocId(null);
  };

  const handleBackToList = () => {
    setSelectedMemberId(null);
    setMemberDocs([]);
    setDocsLoaded(false);
    setViewerDocId(null);
  };

  return (
    <div
      className="flex min-h-screen flex-1 flex-col bg-white text-zinc-950"
      style={{ fontFamily: 'var(--font-geist-sans), sans-serif' }}
    >
      <Navbar />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-6 pb-10 sm:px-6 lg:px-8">
        <PageHeaderBanner
          category="Family Circle"
          title="Tharavadu Family Members"
          malayalamSubtitle="കുടുംബാംഗങ്ങളും ജന്മനക്ഷത്ര വിവരങ്ങളും"
          imageSrc="/images/headers/family-banner.jpg"
          imageAlt="Multi-generational Kerala family smiling together on the wooden veranda of a traditional tharavadu"
          imagePosition="center 25%"
          countLabel={`${members.length} Members`}
          icon={<HiOutlineUsers className="h-3.5 w-3.5" aria-hidden="true" />}
        />

        {/* Member List View */}
        {!selectedMember && (
          <div className="space-y-4">
            {!loaded ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-32 animate-pulse rounded-2xl border border-zinc-200/80 bg-[#fcfbfa] p-4"
                  />
                ))}
              </div>
            ) : members.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200/80 bg-[#fcfbfa] p-8 text-center shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
                <p className="text-sm font-medium text-zinc-800">
                  No public family member profiles added yet.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {members.map((member) => (
                  <div
                    key={member.id}
                    onClick={() => handleSelectMember(member.id, 'profile')}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectMember(member.id, 'profile');
                      }
                    }}
                    className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-zinc-200/80 bg-[#fcfbfa] p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-md"
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-950 text-xs font-semibold text-white">
                        {member.photoUrl ? (
                          <img
                            src={member.photoUrl}
                            alt={member.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          member.initials
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <h2 className="truncate text-sm font-semibold text-zinc-950">
                            {member.name}
                          </h2>
                          <HiOutlineChevronRight className="h-4 w-4 shrink-0 text-zinc-400 transition group-hover:translate-x-0.5 group-hover:text-zinc-700" />
                        </div>
                        <p className="truncate text-xs text-zinc-500">
                          {member.relationship || member.role}
                          {member.birthStar ? ` · ${member.birthStar}` : ''}
                        </p>
                        {member.mobileNumber && (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-zinc-500">
                            <HiOutlinePhone className="h-3 w-3" />
                            {member.mobileNumber}
                          </p>
                        )}
                      </div>
                    </div>

                    <div
                      className="mt-3.5 flex items-center gap-2 border-t border-zinc-100 pt-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectMember(member.id, 'profile')}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
                      >
                        <HiOutlineUser className="h-3.5 w-3.5" />
                        Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectMember(member.id, 'documents')}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-800"
                      >
                        <HiOutlineDocumentText className="h-3.5 w-3.5" />
                        Documents
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Selected Member Detail & Documents View */}
        {selectedMember && (
          <div className="space-y-5">
            {/* Top Navigation & Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleBackToList}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50"
              >
                <HiOutlineArrowLeft className="h-4 w-4" />
                Back to Family
              </button>

              <div className="inline-flex rounded-xl border border-zinc-200 bg-[#fcfbfa] p-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    activeTab === 'profile'
                      ? 'bg-zinc-950 text-white shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  <HiOutlineUser className="h-3.5 w-3.5" />
                  Profile Details
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('documents')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    activeTab === 'documents'
                      ? 'bg-zinc-950 text-white shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  <HiOutlineDocumentText className="h-3.5 w-3.5" />
                  Documents
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      activeTab === 'documents'
                        ? 'bg-white/20 text-white'
                        : 'bg-zinc-200 text-zinc-700'
                    }`}
                  >
                    {memberDocs.length}
                  </span>
                </button>
              </div>
            </div>

            {activeTab === 'profile' ? (
              <MemberProfileSection
                member={selectedMember}
                isAdmin={isAdmin}
                documentCount={memberDocs.length}
                onEdit={() => {
                  setEditingMember(selectedMember);
                  setEditModalOpen(true);
                }}
                onOpenDocuments={() => setActiveTab('documents')}
              />
            ) : (
              <MemberDocumentsSection
                member={selectedMember}
                documents={memberDocs}
                loaded={docsLoaded}
                isAdmin={isAdmin}
                onOpenUpload={() => {
                  setAddPagesTargetDoc(null);
                  setUploadModalOpen(true);
                }}
                onAddPages={(docItem) => {
                  setAddPagesTargetDoc(docItem);
                  setUploadModalOpen(true);
                }}
                onOpenViewer={(docItem) => setViewerDocId(docItem.documentId)}
              />
            )}
          </div>
        )}
      </main>

      <HomeFooter />

      {/* Modals */}
      {isAdmin && editModalOpen && editingMember && (
        <MemberEditModal
          key={editingMember.id}
          open={editModalOpen}
          member={editingMember}
          onClose={() => setEditModalOpen(false)}
          onSaved={(id) => {
            if (!selectedMemberId) setSelectedMemberId(id);
          }}
        />
      )}

      {uploadModalOpen && selectedMember && (
        <DocumentUploadModal
          key={addPagesTargetDoc?.documentId || 'new-upload'}
          open={uploadModalOpen}
          memberId={selectedMember.id}
          memberName={selectedMember.name}
          targetDocument={addPagesTargetDoc}
          onClose={() => {
            setUploadModalOpen(false);
            setAddPagesTargetDoc(null);
          }}
        />
      )}

      {viewerDocument && selectedMember && (
        <DocumentViewerModal
          key={viewerDocument.documentId}
          document={viewerDocument}
          memberId={selectedMember.id}
          isAdmin={isAdmin}
          onClose={() => setViewerDocId(null)}
          onAddPages={(docItem) => {
            setAddPagesTargetDoc(docItem);
            setUploadModalOpen(true);
          }}
        />
      )}
    </div>
  );
}
