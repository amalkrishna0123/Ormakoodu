'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  HiOutlineXMark,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineMagnifyingGlassPlus,
  HiOutlineMagnifyingGlassMinus,
  HiOutlineArrowsPointingOut,
  HiOutlineArrowsPointingIn,
  HiOutlineArrowDownTray,
  HiOutlineArrowTopRightOnSquare,
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlineArrowLeft,
  HiOutlineArrowRight,
  HiOutlineSquares2X2,
  HiOutlineDocumentText,
} from 'react-icons/hi2';
import type { DocumentPage, MemberDocumentDoc } from '@/lib/types';
import { updateMemberDocument } from '@/lib/firestoreService';
import { deleteImageFromCloudinary } from '@/lib/cloudinaryUpload';
import { formatFileSize } from '@/lib/mediaMetadata';

interface DocumentViewerModalProps {
  document: MemberDocumentDoc | null;
  memberId: string;
  isAdmin: boolean;
  onClose: () => void;
  onAddPages?: (doc: MemberDocumentDoc) => void;
}

export default function DocumentViewerModal({
  document: docItem,
  memberId,
  isAdmin,
  onClose,
  onAddPages,
}: DocumentViewerModalProps) {
  const [pageIndex, setPageIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [fitMode, setFitMode] = useState<'fit' | 'full'>('fit');
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [managePagesOpen, setManagePagesOpen] = useState(false);
  const [busyPageAction, setBusyPageAction] = useState(false);

  // Touch & Pinch-to-Zoom state
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const pinchStartDist = useRef<number | null>(null);
  const pinchStartZoom = useRef<number>(1);
  const panStart = useRef<{ x: number; y: number; originX: number; originY: number } | null>(null);

  const pages: DocumentPage[] = useMemo(() => {
    if (!docItem) return [];
    if (docItem.fileType === 'image') {
      if (docItem.pages && docItem.pages.length > 0) {
        return docItem.pages;
      }
      return [
        {
          pageNumber: 1,
          label: 'Page 1',
          cloudinaryUrl: docItem.cloudinaryUrl,
          publicId: docItem.publicId,
          fileFormat: docItem.fileFormat,
          fileSize: docItem.fileSize,
        },
      ];
    }
    return [];
  }, [docItem]);

  const safePageIndex =
    pages.length > 0 ? Math.min(pageIndex, pages.length - 1) : 0;

  const goPrev = useCallback(() => {
    setPageIndex((prev) => {
      if (prev <= 0) return prev;
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return prev - 1;
    });
  }, []);

  const goNext = useCallback(() => {
    setPageIndex((prev) => {
      if (prev >= pages.length - 1) return prev;
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return prev + 1;
    });
  }, [pages.length]);

  const handleZoomIn = useCallback(() => {
    setFitMode('full');
    setZoom((z) => Math.min(4, Number((z + 0.5).toFixed(2))));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((z) => {
      const next = Math.max(1, Number((z - 0.5).toFixed(2)));
      if (next === 1) {
        setFitMode('fit');
        setPan({ x: 0, y: 0 });
      }
      return next;
    });
  }, []);

  const toggleFitFull = useCallback(() => {
    if (fitMode === 'fit' && zoom === 1) {
      setFitMode('full');
      setZoom(1.75);
    } else {
      setFitMode('fit');
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }
  }, [fitMode, zoom]);

  useEffect(() => {
    if (!docItem) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        goPrev();
      } else if (e.key === 'ArrowRight') {
        goNext();
      } else if (e.key === '+' || e.key === '=') {
        handleZoomIn();
      } else if (e.key === '-') {
        handleZoomOut();
      } else if (e.key === '0') {
        setFitMode('fit');
        setZoom(1);
        setPan({ x: 0, y: 0 });
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [docItem, onClose, goPrev, goNext, handleZoomIn, handleZoomOut]);

  if (!docItem) return null;

  const currentPage = pages[safePageIndex] || null;
  const proxyFileUrl = `/api/family/document-file?url=${encodeURIComponent(
    docItem.cloudinaryUrl
  )}&publicId=${encodeURIComponent(docItem.publicId)}&resourceType=${encodeURIComponent(
    docItem.resourceType || (docItem.fileType === 'image' ? 'image' : 'raw')
  )}&format=${encodeURIComponent(
    (docItem.fileFormat || (docItem.fileType === 'pdf' ? 'pdf' : 'docx')).toLowerCase()
  )}&name=${encodeURIComponent(docItem.documentName)}`;

  const activeUrl =
    docItem.fileType === 'image'
      ? currentPage?.cloudinaryUrl || docItem.cloudinaryUrl
      : proxyFileUrl;

  const handleDownload = async () => {
    if (!activeUrl) return;
    if (docItem.fileType !== 'image') {
      const a = window.document.createElement('a');
      a.href = `${proxyFileUrl}&download=1`;
      a.download = docItem.documentName;
      window.document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }

    const ext = (currentPage?.fileFormat || docItem.fileFormat || 'file').toLowerCase();
    const baseName = docItem.documentName.replace(/[^a-z0-9-_]+/gi, '_');
    const fileName =
      pages.length > 1
        ? `${baseName}_page_${safePageIndex + 1}.${ext}`
        : `${baseName}.${ext}`;

    try {
      const res = await fetch(activeUrl);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = window.document.createElement('a');
      a.href = blobUrl;
      a.download = fileName;
      window.document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(activeUrl, '_blank', 'noopener,noreferrer');
    }
  };

  // Touch handlers for swipe & pinch-to-zoom
  const getTouchDistance = (t1: React.Touch, t2: React.Touch) => {
    const dx = t1.clientX - t2.clientX;
    const dy = t1.clientY - t2.clientY;
    return Math.hypot(dx, dy);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      pinchStartDist.current = getTouchDistance(e.touches[0], e.touches[1]);
      pinchStartZoom.current = zoom;
      touchStart.current = null;
      panStart.current = null;
    } else if (e.touches.length === 1) {
      if (zoom > 1) {
        panStart.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
          originX: pan.x,
          originY: pan.y,
        };
        touchStart.current = null;
      } else {
        touchStart.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
        };
      }
    }
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartDist.current) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      const scale = dist / pinchStartDist.current;
      const nextZoom = Math.min(4, Math.max(1, Number((pinchStartZoom.current * scale).toFixed(2))));
      setZoom(nextZoom);
      setFitMode(nextZoom > 1 ? 'full' : 'fit');
      if (nextZoom === 1) setPan({ x: 0, y: 0 });
    } else if (e.touches.length === 1 && zoom > 1 && panStart.current) {
      const dx = e.touches[0].clientX - panStart.current.x;
      const dy = e.touches[0].clientY - panStart.current.y;
      setPan({
        x: panStart.current.originX + dx,
        y: panStart.current.originY + dy,
      });
    }
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (pinchStartDist.current && e.touches.length < 2) {
      pinchStartDist.current = null;
    }
    if (panStart.current && e.touches.length === 0) {
      panStart.current = null;
    }
    if (touchStart.current && e.changedTouches.length === 1 && zoom === 1) {
      const dx = e.changedTouches[0].clientX - touchStart.current.x;
      const dy = e.changedTouches[0].clientY - touchStart.current.y;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) goNext();
        else goPrev();
      }
      touchStart.current = null;
    }
  };

  // Page management (reorder / remove) for multi-page image documents
  const handleMovePage = async (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= pages.length) return;
    setBusyPageAction(true);
    try {
      const next = [...pages];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      const renumbered = next.map((p, i) => ({ ...p, pageNumber: i + 1 }));
      await updateMemberDocument(memberId, docItem.documentId, {
        pages: renumbered,
        pageCount: renumbered.length,
        cloudinaryUrl: renumbered[0].cloudinaryUrl,
        publicId: renumbered[0].publicId,
      });
      setPageIndex(target);
    } finally {
      setBusyPageAction(false);
    }
  };

  const handleRemovePage = async (idx: number) => {
    if (pages.length <= 1) {
      window.alert('A document must have at least 1 page. Delete the document instead.');
      return;
    }
    const targetPage = pages[idx];
    if (!window.confirm(`Remove Page ${idx + 1} from "${docItem.documentName}"?`)) return;
    setBusyPageAction(true);
    try {
      if (targetPage.publicId) {
        await deleteImageFromCloudinary(targetPage.publicId, 'image').catch(() => {});
      }
      const remaining = pages
        .filter((_, i) => i !== idx)
        .map((p, i) => ({ ...p, pageNumber: i + 1 }));
      const totalSize = remaining.reduce((sum, p) => sum + (p.fileSize || 0), 0);
      await updateMemberDocument(memberId, docItem.documentId, {
        pages: remaining,
        pageCount: remaining.length,
        fileSize: totalSize,
        cloudinaryUrl: remaining[0].cloudinaryUrl,
        publicId: remaining[0].publicId,
      });
      if (pageIndex >= remaining.length) {
        setPageIndex(remaining.length - 1);
      }
    } finally {
      setBusyPageAction(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-zinc-950/95 text-white backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Viewing ${docItem.documentName}`}
    >
      {/* Top Toolbar */}
      <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-sm font-semibold text-white sm:text-base">
              {docItem.documentName}
            </h2>
            <span className="hidden rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-zinc-300 sm:inline-block">
              {docItem.category}
            </span>
          </div>
          <p className="text-[11px] text-zinc-400">
            {docItem.fileFormat} · {formatFileSize(docItem.fileSize)}
            {docItem.fileType === 'image' && pages.length > 0
              ? ` · Page ${pageIndex + 1} / ${pages.length}${
                  currentPage?.label ? ` (${currentPage.label})` : ''
                }`
              : ''}
          </p>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {docItem.fileType === 'image' && (
            <>
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= 1}
                className="rounded-lg bg-white/10 p-2 text-white transition hover:bg-white/20 disabled:opacity-40"
                title="Zoom Out (-)"
              >
                <HiOutlineMagnifyingGlassMinus className="h-4 w-4" />
              </button>
              <span className="hidden min-w-[3rem] text-center text-xs font-medium text-zinc-300 sm:inline-block">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= 4}
                className="rounded-lg bg-white/10 p-2 text-white transition hover:bg-white/20 disabled:opacity-40"
                title="Zoom In (+)"
              >
                <HiOutlineMagnifyingGlassPlus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={toggleFitFull}
                className="rounded-lg bg-white/10 p-2 text-white transition hover:bg-white/20"
                title={fitMode === 'fit' ? 'Full Size' : 'Fit to Screen'}
              >
                {fitMode === 'fit' ? (
                  <HiOutlineArrowsPointingOut className="h-4 w-4" />
                ) : (
                  <HiOutlineArrowsPointingIn className="h-4 w-4" />
                )}
              </button>
            </>
          )}

          {isAdmin && docItem.fileType === 'image' && (
            <>
              <button
                type="button"
                onClick={() => setManagePagesOpen((v) => !v)}
                className={`hidden items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium transition sm:inline-flex ${
                  managePagesOpen
                    ? 'bg-[#e91e8c] text-white'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
                title="Manage Pages"
              >
                <HiOutlineSquares2X2 className="h-4 w-4" />
                Pages
              </button>
              {onAddPages && (
                <button
                  type="button"
                  onClick={() => onAddPages(docItem)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-2 text-xs font-medium text-white transition hover:bg-white/20"
                  title="Add more pages"
                >
                  <HiOutlinePlus className="h-4 w-4" />
                  <span className="hidden sm:inline">Add Page</span>
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={handleDownload}
            className="rounded-lg bg-white/10 p-2 text-white transition hover:bg-white/20"
            title="Download"
          >
            <HiOutlineArrowDownTray className="h-4 w-4" />
          </button>

          <a
            href={activeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-white/10 p-2 text-white transition hover:bg-white/20"
            title="Open in New Tab"
          >
            <HiOutlineArrowTopRightOnSquare className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={onClose}
            className="ml-1 rounded-lg bg-white/15 p-2 text-white transition hover:bg-white/25"
            aria-label="Close viewer"
            title="Close (Esc)"
          >
            <HiOutlineXMark className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main Content Stage */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden">
        {docItem.fileType === 'image' && currentPage && (
          <div
            className="relative flex h-full w-full items-center justify-center overflow-hidden select-none"
            style={{ touchAction: zoom > 1 ? 'none' : 'pan-y' }}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
          >
            <img
              src={currentPage.cloudinaryUrl}
              alt={`${docItem.documentName} - Page ${pageIndex + 1}`}
              draggable={false}
              className="max-h-full max-w-full object-contain transition-transform duration-150 ease-out"
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              }}
            />

            {/* Prev / Next Arrows */}
            {pages.length > 1 && pageIndex > 0 && (
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous page"
                className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2.5 text-white backdrop-blur-xs transition hover:bg-black/75 sm:left-5"
              >
                <HiOutlineChevronLeft className="h-6 w-6" />
              </button>
            )}
            {pages.length > 1 && pageIndex < pages.length - 1 && (
              <button
                type="button"
                onClick={goNext}
                aria-label="Next page"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2.5 text-white backdrop-blur-xs transition hover:bg-black/75 sm:right-5"
              >
                <HiOutlineChevronRight className="h-6 w-6" />
              </button>
            )}
          </div>
        )}

        {docItem.fileType === 'pdf' && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-2 sm:p-4">
            <iframe
              src={proxyFileUrl}
              title={docItem.documentName}
              className="h-full w-full max-w-5xl rounded-xl bg-white"
            />
          </div>
        )}

        {docItem.fileType === 'word' && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-4">
            <div className="h-full w-full max-w-5xl overflow-hidden rounded-xl bg-white">
              <iframe
                src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(
                  docItem.cloudinaryUrl
                )}`}
                title={docItem.documentName}
                className="h-full w-full border-0"
              />
            </div>
            <div className="flex items-center gap-3 text-xs text-zinc-300">
              <HiOutlineDocumentText className="h-4 w-4" />
              <span>If preview does not load on your network, download or open directly:</span>
              <button
                type="button"
                onClick={handleDownload}
                className="rounded-lg bg-[#e91e8c] px-3 py-1.5 font-semibold text-white hover:bg-[#d1177c]"
              >
                Download {docItem.fileFormat}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Page Strip / Page Management */}
      {docItem.fileType === 'image' && pages.length > 1 && (
        <footer className="border-t border-white/10 bg-zinc-950/90 px-4 py-2.5">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto py-1">
              {pages.map((p, idx) => (
                <div
                  key={`${p.publicId}-${idx}`}
                  className={`relative flex shrink-0 flex-col items-center rounded-lg border p-1 transition ${
                    idx === pageIndex
                      ? 'border-[#e91e8c] bg-white/10'
                      : 'border-white/10 bg-white/5 opacity-70 hover:opacity-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setPageIndex(idx);
                      setZoom(1);
                      setPan({ x: 0, y: 0 });
                    }}
                    className="h-12 w-12 overflow-hidden rounded"
                  >
                    <img
                      src={p.cloudinaryUrl}
                      alt={`Page ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                  <span className="mt-1 text-[10px] font-medium text-zinc-300">
                    {idx + 1} / {pages.length}
                  </span>

                  {isAdmin && managePagesOpen && (
                    <div className="mt-1 flex items-center gap-1">
                      <button
                        type="button"
                        disabled={busyPageAction || idx === 0}
                        onClick={() => handleMovePage(idx, -1)}
                        className="rounded bg-white/10 p-0.5 hover:bg-white/25 disabled:opacity-30"
                        title="Move left"
                      >
                        <HiOutlineArrowLeft className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={busyPageAction || idx === pages.length - 1}
                        onClick={() => handleMovePage(idx, 1)}
                        className="rounded bg-white/10 p-0.5 hover:bg-white/25 disabled:opacity-30"
                        title="Move right"
                      >
                        <HiOutlineArrowRight className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={busyPageAction}
                        onClick={() => handleRemovePage(idx)}
                        className="rounded bg-red-500/30 p-0.5 text-red-200 hover:bg-red-500/60"
                        title="Remove page"
                      >
                        <HiOutlineTrash className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="shrink-0 text-xs font-semibold text-zinc-300">
              {pageIndex + 1} / {pages.length}
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
