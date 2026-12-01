'use client';

import React, { useMemo, useState } from 'react';
import {
  HiOutlineMagnifyingGlass,
  HiOutlinePlus,
  HiOutlinePhoto,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineDocumentDuplicate,
  HiOutlineCheck,
  HiOutlineXMark,
  HiOutlineFolderOpen,
} from 'react-icons/hi2';
import {
  DOCUMENT_CATEGORIES,
  type FamilyMemberDoc,
  type MemberDocumentDoc,
} from '@/lib/types';
import { deleteMemberDocument, updateMemberDocument } from '@/lib/firestoreService';
import { deleteImageFromCloudinary } from '@/lib/cloudinaryUpload';
import { formatFileSize } from '@/lib/mediaMetadata';

interface MemberDocumentsSectionProps {
  member: FamilyMemberDoc;
  documents: MemberDocumentDoc[];
  loaded: boolean;
  isAdmin: boolean;
  onOpenUpload: () => void;
  onAddPages: (doc: MemberDocumentDoc) => void;
  onOpenViewer: (doc: MemberDocumentDoc) => void;
}

function formatUploadedAt(uploadedAt: unknown): string {
  const ts = uploadedAt as { seconds?: number } | string | undefined;
  if (!ts) return 'Just now';
  if (typeof ts === 'string') {
    const dt = new Date(ts);
    return Number.isNaN(dt.getTime())
      ? ts
      : dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  if (typeof ts === 'object' && typeof ts.seconds === 'number') {
    const dt = new Date(ts.seconds * 1000);
    return dt.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  return 'Recently';
}

export default function MemberDocumentsSection({
  member,
  documents,
  loaded,
  isAdmin,
  onOpenUpload,
  onAddPages,
  onOpenViewer,
}: MemberDocumentsSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((d) => {
      if (selectedCategory !== 'All' && d.category !== selectedCategory) return false;
      if (q) {
        const matchName = d.documentName.toLowerCase().includes(q);
        const matchCat = (d.category || '').toLowerCase().includes(q);
        const matchFmt = (d.fileFormat || '').toLowerCase().includes(q);
        if (!matchName && !matchCat && !matchFmt) return false;
      }
      return true;
    });
  }, [documents, searchQuery, selectedCategory]);

  const handleStartRename = (e: React.MouseEvent, docItem: MemberDocumentDoc) => {
    e.stopPropagation();
    setRenamingId(docItem.documentId);
    setRenameValue(docItem.documentName);
  };

  const handleSaveRename = async (e: React.FormEvent, docItem: MemberDocumentDoc) => {
    e.preventDefault();
    e.stopPropagation();
    const nextName = renameValue.trim();
    if (!nextName) return;
    setBusyId(docItem.documentId);
    try {
      await updateMemberDocument(member.id, docItem.documentId, {
        documentName: nextName,
      });
      setRenamingId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (e: React.MouseEvent, docItem: MemberDocumentDoc) => {
    e.stopPropagation();
    if (
      !window.confirm(
        `Delete "${docItem.documentName}"? This will permanently remove the document and all its pages.`
      )
    ) {
      return;
    }
    setBusyId(docItem.documentId);
    try {
      const resourceType =
        docItem.resourceType || (docItem.fileType === 'image' ? 'image' : 'raw');
      if (docItem.pages && docItem.pages.length > 0) {
        await Promise.all(
          docItem.pages.map((p) =>
            deleteImageFromCloudinary(p.publicId, 'image').catch(() => {})
          )
        );
      } else if (docItem.publicId) {
        await deleteImageFromCloudinary(docItem.publicId, resourceType).catch(() => {});
      }
      await deleteMemberDocument(member.id, docItem.documentId);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="relative space-y-4 pb-16">
      {/* Search & Filter Bar */}
      <div className="rounded-2xl border border-zinc-200/80 bg-[#fcfbfa] p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <HiOutlineMagnifyingGlass className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${member.name}'s documents…`}
              className="w-full rounded-xl border border-zinc-200 bg-white py-2 pr-3 pl-9 text-xs text-zinc-900 focus:border-[#e91e8c] focus:outline-none sm:text-sm"
            />
          </div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Filter by document category"
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-800 focus:border-[#e91e8c] focus:outline-none sm:w-52 sm:text-sm"
          >
            <option value="All">All Categories ({documents.length})</option>
            {DOCUMENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Loading Skeleton */}
      {!loaded && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="animate-pulse rounded-2xl border border-zinc-200/80 bg-[#fcfbfa] p-4"
            >
              <div className="h-36 w-full rounded-xl bg-zinc-200/70" />
              <div className="mt-3 h-4 w-2/3 rounded bg-zinc-200/70" />
              <div className="mt-2 h-3 w-1/2 rounded bg-zinc-200/60" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {loaded && filteredDocuments.length === 0 && (
        <div className="rounded-2xl border border-zinc-200/80 bg-[#fcfbfa] p-10 text-center shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
          <HiOutlineFolderOpen className="mx-auto h-10 w-10 text-zinc-300" />
          <h3 className="mt-3 text-sm font-semibold text-zinc-900">
            {documents.length === 0
              ? `No documents uploaded for ${member.name} yet`
              : 'No matching documents found'}
          </h3>
          <p className="mt-1 text-xs text-zinc-500">
            {documents.length === 0
              ? isAdmin
                ? 'Click the + button to upload Aadhaar, PAN, Passport, Medical Reports, or other files.'
                : 'Documents added by the admin will appear here.'
              : 'Try clearing your search or selecting another category.'}
          </p>
        </div>
      )}

      {/* Documents Grid */}
      {loaded && filteredDocuments.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredDocuments.map((docItem) => {
            const isImage = docItem.fileType === 'image';
            const previewSrc =
              docItem.pages && docItem.pages.length > 0
                ? docItem.pages[0].cloudinaryUrl
                : docItem.cloudinaryUrl;
            const pageCount = docItem.pageCount || docItem.pages?.length || 1;
            const isRenaming = renamingId === docItem.documentId;
            const isBusy = busyId === docItem.documentId;

            return (
              <div
                key={docItem.documentId}
                onClick={() => {
                  if (!isRenaming) onOpenViewer(docItem);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isRenaming) {
                    e.preventDefault();
                    onOpenViewer(docItem);
                  }
                }}
                className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-zinc-200/80 bg-[#fcfbfa] shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-md"
              >
                {/* Preview Area */}
                <div className="relative flex h-40 w-full items-center justify-center overflow-hidden bg-zinc-100">
                  {isImage && previewSrc ? (
                    <img
                      src={previewSrc}
                      alt={docItem.documentName}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-zinc-500">
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl font-bold text-xs ${
                          docItem.fileType === 'pdf'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {docItem.fileFormat || docItem.fileType.toUpperCase()}
                      </div>
                      <span className="text-[11px] font-medium text-zinc-500">
                        {docItem.fileType === 'pdf' ? 'PDF Document' : 'Word Document'}
                      </span>
                    </div>
                  )}

                  {/* Top-left format badge */}
                  <span className="absolute top-2.5 left-2.5 rounded-lg bg-zinc-950/75 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white backdrop-blur-xs">
                    {docItem.fileFormat || docItem.fileType.toUpperCase()}
                  </span>

                  {/* Top-right multi-page badge */}
                  {isImage && pageCount > 1 && (
                    <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-zinc-950/75 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
                      <HiOutlineDocumentDuplicate className="h-3 w-3" />
                      {pageCount} pages
                    </span>
                  )}
                </div>

                {/* Metadata */}
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <span className="inline-block rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-zinc-600">
                      {docItem.category}
                    </span>

                    {isRenaming ? (
                      <form
                        onSubmit={(e) => handleSaveRename(e, docItem)}
                        onClick={(e) => e.stopPropagation()}
                        className="mt-2 flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          autoFocus
                          className="min-w-0 flex-1 rounded-lg border border-[#e91e8c] bg-white px-2 py-1 text-xs font-medium text-zinc-900 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={isBusy}
                          className="rounded-lg bg-emerald-600 p-1 text-white hover:bg-emerald-700"
                          title="Save name"
                        >
                          <HiOutlineCheck className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRenamingId(null);
                          }}
                          className="rounded-lg bg-zinc-200 p-1 text-zinc-700 hover:bg-zinc-300"
                          title="Cancel"
                        >
                          <HiOutlineXMark className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    ) : (
                      <h3 className="mt-2 line-clamp-1 text-sm font-semibold text-zinc-950">
                        {docItem.documentName}
                      </h3>
                    )}

                    <div className="mt-1 flex items-center gap-2 text-[11px] text-zinc-500">
                      <span>{formatUploadedAt(docItem.uploadedAt)}</span>
                      <span>·</span>
                      <span>{formatFileSize(docItem.fileSize)}</span>
                    </div>
                  </div>

                  {/* Admin Actions */}
                  {isAdmin && (
                    <div
                      className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-zinc-100 pt-2.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={(e) => handleStartRename(e, docItem)}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 transition hover:bg-zinc-50"
                      >
                        <HiOutlinePencilSquare className="h-3 w-3" />
                        Rename
                      </button>
                      {isImage && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddPages(docItem);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 transition hover:border-[#e91e8c] hover:text-[#e91e8c]"
                        >
                          <HiOutlinePhoto className="h-3 w-3" />
                          + Pages
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={(e) => handleDelete(e, docItem)}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                      >
                        <HiOutlineTrash className="h-3 w-3" />
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating + Button (Admin Only) */}
      {isAdmin && (
        <button
          type="button"
          onClick={onOpenUpload}
          aria-label="Upload new document"
          title="Upload document"
          className="fixed right-5 bottom-20 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#e91e8c] text-white shadow-lg shadow-pink-500/30 transition hover:scale-105 hover:bg-[#d1177c] active:scale-95 sm:right-8 sm:bottom-8"
        >
          <HiOutlinePlus className="h-7 w-7" />
        </button>
      )}
    </div>
  );
}
