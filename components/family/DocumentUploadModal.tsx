'use client';

import React, { useEffect, useState } from 'react';
import {
  HiOutlineXMark,
  HiOutlineCloudArrowUp,
  HiOutlineDocumentText,
  HiOutlinePhoto,
  HiOutlineCheckCircle,
  HiOutlineExclamationCircle,
  HiOutlineArrowUp,
  HiOutlineArrowDown,
  HiOutlineTrash,
} from 'react-icons/hi2';
import {
  DOCUMENT_CATEGORIES,
  type DocumentCategory,
  type DocumentPage,
  type MemberDocumentDoc,
} from '@/lib/types';
import {
  detectDocumentFileType,
  uploadDocumentToCloudinary,
  validateDocumentFile,
  type DetectedDocType,
} from '@/lib/cloudinaryUpload';
import { createMemberDocument, updateMemberDocument } from '@/lib/firestoreService';
import { formatFileSize } from '@/lib/mediaMetadata';

interface QueuedDocFile {
  id: string;
  file: File;
  previewUrl: string;
  docType: DetectedDocType | null;
  pageLabel: string;
  error?: string;
  progress: number;
  status: 'pending' | 'uploading' | 'done' | 'error';
}

interface DocumentUploadModalProps {
  open: boolean;
  memberId: string;
  memberName: string;
  /** When set, modal adds image pages to this existing document instead of creating a new one */
  targetDocument?: MemberDocumentDoc | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function DocumentUploadModal({
  open,
  memberId,
  memberName,
  targetDocument = null,
  onClose,
  onSuccess,
}: DocumentUploadModalProps) {
  const [documentName, setDocumentName] = useState(
    targetDocument?.documentName || ''
  );
  const [category, setCategory] = useState<DocumentCategory>(
    (targetDocument?.category as DocumentCategory) || 'Aadhaar Card'
  );
  const [combineAsMultiPage, setCombineAsMultiPage] = useState(true);
  const [queue, setQueue] = useState<QueuedDocFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [globalSuccess, setGlobalSuccess] = useState('');

  const isAddingPages = Boolean(targetDocument);

  useEffect(() => {
    return () => {
      queue.forEach((q) => {
        if (q.previewUrl) URL.revokeObjectURL(q.previewUrl);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!open) return null;

  const addFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const existingCount = targetDocument?.pages?.length || (targetDocument ? 1 : 0);

    const newItems: QueuedDocFile[] = incoming.map((file, idx) => {
      let err = validateDocumentFile(file);
      const docType = detectDocumentFileType(file);
      if (!err && isAddingPages && docType !== 'image') {
        err = 'Only image files (JPG, PNG, WEBP, GIF) can be added as pages.';
      }
      const isImage = docType === 'image';
      return {
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: isImage ? URL.createObjectURL(file) : '',
        docType,
        pageLabel: `Page ${existingCount + queue.length + idx + 1}`,
        error: err || undefined,
        progress: 0,
        status: err ? 'error' : 'pending',
      };
    });

    setQueue((prev) => [...prev, ...newItems]);
    setGlobalError('');
    setGlobalSuccess('');

    if (!documentName.trim() && !isAddingPages && incoming[0]) {
      const cleanName = incoming[0].name
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .trim();
      setDocumentName(cleanName);
    }
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= queue.length) return;
    setQueue((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeItem = (id: string) => {
    setQueue((prev) => {
      const item = prev.find((q) => q.id === id);
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      return prev.filter((q) => q.id !== id);
    });
  };

  const validItems = queue.filter((q) => q.status !== 'error');
  const allValidAreImages =
    validItems.length > 0 && validItems.every((q) => q.docType === 'image');
  const canCombine = !isAddingPages && validItems.length > 1 && allValidAreImages;

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validItems.length === 0) {
      setGlobalError('Please select at least one valid file to upload.');
      return;
    }

    setUploading(true);
    setGlobalError('');
    setGlobalSuccess('');

    try {
      if (isAddingPages && targetDocument) {
        const existingPages: DocumentPage[] =
          targetDocument.pages && targetDocument.pages.length > 0
            ? [...targetDocument.pages]
            : [
                {
                  pageNumber: 1,
                  label: 'Page 1',
                  cloudinaryUrl: targetDocument.cloudinaryUrl,
                  publicId: targetDocument.publicId,
                  fileFormat: targetDocument.fileFormat,
                  fileSize: targetDocument.fileSize,
                },
              ];

        const newlyUploaded: DocumentPage[] = [];
        for (let i = 0; i < validItems.length; i++) {
          const item = validItems[i];
          setQueue((prev) =>
            prev.map((q) => (q.id === item.id ? { ...q, status: 'uploading', progress: 0 } : q))
          );

          const res = await uploadDocumentToCloudinary(item.file, memberId, (pct) => {
            setQueue((prev) =>
              prev.map((q) => (q.id === item.id ? { ...q, progress: pct } : q))
            );
          });

          newlyUploaded.push({
            pageNumber: existingPages.length + newlyUploaded.length + 1,
            label: item.pageLabel.trim() || `Page ${existingPages.length + newlyUploaded.length + 1}`,
            cloudinaryUrl: res.secureUrl,
            publicId: res.publicId,
            fileFormat: res.fileFormat,
            fileSize: res.bytes,
            width: res.width,
            height: res.height,
          });

          setQueue((prev) =>
            prev.map((q) => (q.id === item.id ? { ...q, status: 'done', progress: 100 } : q))
          );
        }

        const mergedPages = [...existingPages, ...newlyUploaded].map((p, idx) => ({
          ...p,
          pageNumber: idx + 1,
        }));
        const totalSize = mergedPages.reduce((sum, p) => sum + (p.fileSize || 0), 0);

        await updateMemberDocument(memberId, targetDocument.documentId, {
          pages: mergedPages,
          pageCount: mergedPages.length,
          fileSize: totalSize,
        });

        setGlobalSuccess(
          `Added ${newlyUploaded.length} page${newlyUploaded.length > 1 ? 's' : ''} to "${targetDocument.documentName}".`
        );
      } else if (canCombine && combineAsMultiPage) {
        const uploadedPages: DocumentPage[] = [];
        for (let i = 0; i < validItems.length; i++) {
          const item = validItems[i];
          setQueue((prev) =>
            prev.map((q) => (q.id === item.id ? { ...q, status: 'uploading', progress: 0 } : q))
          );

          const res = await uploadDocumentToCloudinary(item.file, memberId, (pct) => {
            setQueue((prev) =>
              prev.map((q) => (q.id === item.id ? { ...q, progress: pct } : q))
            );
          });

          uploadedPages.push({
            pageNumber: i + 1,
            label: item.pageLabel.trim() || `Page ${i + 1}`,
            cloudinaryUrl: res.secureUrl,
            publicId: res.publicId,
            fileFormat: res.fileFormat,
            fileSize: res.bytes,
            width: res.width,
            height: res.height,
          });

          setQueue((prev) =>
            prev.map((q) => (q.id === item.id ? { ...q, status: 'done', progress: 100 } : q))
          );
        }

        const totalSize = uploadedPages.reduce((sum, p) => sum + p.fileSize, 0);
        const finalDocName = documentName.trim() || category;

        await createMemberDocument(memberId, {
          documentName: finalDocName,
          category,
          fileType: 'image',
          fileFormat: uploadedPages[0].fileFormat,
          cloudinaryUrl: uploadedPages[0].cloudinaryUrl,
          publicId: uploadedPages[0].publicId,
          resourceType: 'image',
          fileSize: totalSize,
          pageCount: uploadedPages.length,
          pages: uploadedPages,
        });

        setGlobalSuccess(
          `Uploaded "${finalDocName}" (${uploadedPages.length} pages) successfully.`
        );
      } else {
        for (let i = 0; i < validItems.length; i++) {
          const item = validItems[i];
          setQueue((prev) =>
            prev.map((q) => (q.id === item.id ? { ...q, status: 'uploading', progress: 0 } : q))
          );

          const res = await uploadDocumentToCloudinary(item.file, memberId, (pct) => {
            setQueue((prev) =>
              prev.map((q) => (q.id === item.id ? { ...q, progress: pct } : q))
            );
          });

          const fallbackName = item.file.name
            .replace(/\.[^.]+$/, '')
            .replace(/[_-]+/g, ' ')
            .trim();
          const finalDocName =
            validItems.length === 1 && documentName.trim()
              ? documentName.trim()
              : documentName.trim() && validItems.length > 1
                ? `${documentName.trim()} (${i + 1})`
                : fallbackName || category;

          const pages: DocumentPage[] | undefined =
            res.fileType === 'image'
              ? [
                  {
                    pageNumber: 1,
                    label: item.pageLabel.trim() || 'Page 1',
                    cloudinaryUrl: res.secureUrl,
                    publicId: res.publicId,
                    fileFormat: res.fileFormat,
                    fileSize: res.bytes,
                    width: res.width,
                    height: res.height,
                  },
                ]
              : undefined;

          await createMemberDocument(memberId, {
            documentName: finalDocName,
            category,
            fileType: res.fileType,
            fileFormat: res.fileFormat,
            cloudinaryUrl: res.secureUrl,
            publicId: res.publicId,
            resourceType: res.resourceType,
            fileSize: res.bytes,
            pageCount: 1,
            ...(pages ? { pages } : {}),
          });

          setQueue((prev) =>
            prev.map((q) => (q.id === item.id ? { ...q, status: 'done', progress: 100 } : q))
          );
        }

        setGlobalSuccess(
          `Uploaded ${validItems.length} document${validItems.length > 1 ? 's' : ''} successfully.`
        );
      }

      onSuccess?.();
      setTimeout(() => {
        onClose();
      }, 650);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isAddingPages ? 'Add Pages to Document' : 'Upload Documents'}
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-zinc-950">
              {isAddingPages
                ? `Add Pages to "${targetDocument?.documentName}"`
                : `Upload Documents for ${memberName}`}
            </h2>
            <p className="text-xs text-zinc-500">
              {isAddingPages
                ? 'Select images (JPG, PNG, WEBP, GIF) to append as pages.'
                : 'Supports Images (JPG, PNG, WEBP, GIF), PDF, and Word (DOC, DOCX).'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Close modal"
          >
            <HiOutlineXMark className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleUpload} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {!isAddingPages && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Document Name
                </label>
                <input
                  type="text"
                  value={documentName}
                  onChange={(e) => setDocumentName(e.target.value)}
                  placeholder="e.g. Aadhaar Card"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#e91e8c] focus:outline-none"
                >
                  {DOCUMENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files) addFiles(e.dataTransfer.files);
            }}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
              isDragging
                ? 'border-[#e91e8c] bg-pink-50/40'
                : 'border-zinc-200 bg-[#fcfbfa] hover:border-zinc-300'
            }`}
          >
            <HiOutlineCloudArrowUp className="h-8 w-8 text-zinc-400" />
            <p className="mt-2 text-xs font-medium text-zinc-700">
              Drag & drop files here, or{' '}
              <label className="cursor-pointer font-semibold text-[#e91e8c] hover:underline">
                browse
                <input
                  type="file"
                  multiple
                  accept={
                    isAddingPages
                      ? '.jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif'
                      : '.jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx,image/jpeg,image/png,image/webp,image/gif,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                  }
                  onChange={(e) => {
                    if (e.target.files) addFiles(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </p>
            <p className="mt-1 text-[11px] text-zinc-400">
              Images up to 10 MB · PDF & Word up to 20 MB
            </p>
          </div>

          {/* Multi-page toggle */}
          {canCombine && (
            <label className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200/80 bg-[#fcfbfa] px-3.5 py-2.5 text-xs">
              <div>
                <p className="font-semibold text-zinc-900">
                  Combine images as one multi-page document
                </p>
                <p className="text-[11px] text-zinc-500">
                  Ideal for front & back sides (e.g. Aadhaar Card, Driving Licence)
                </p>
              </div>
              <input
                type="checkbox"
                checked={combineAsMultiPage}
                onChange={(e) => setCombineAsMultiPage(e.target.checked)}
                className="h-4 w-4 accent-[#e91e8c]"
              />
            </label>
          )}

          {/* Queued Files */}
          {queue.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-zinc-700">
                Selected Files ({queue.length})
              </p>
              <ul className="space-y-2">
                {queue.map((item, idx) => (
                  <li
                    key={item.id}
                    className={`rounded-xl border p-2.5 ${
                      item.status === 'error'
                        ? 'border-red-200 bg-red-50/50'
                        : 'border-zinc-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {/* Thumb */}
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-zinc-100">
                        {item.previewUrl ? (
                          <img
                            src={item.previewUrl}
                            alt={item.file.name}
                            className="h-full w-full object-cover"
                          />
                        ) : item.docType === 'image' ? (
                          <HiOutlinePhoto className="h-5 w-5 text-zinc-400" />
                        ) : (
                          <HiOutlineDocumentText className="h-5 w-5 text-zinc-500" />
                        )}
                      </div>

                      {/* Info */}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-zinc-900">
                          {item.file.name}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          {formatFileSize(item.file.size)}
                          {item.docType ? ` · ${item.docType.toUpperCase()}` : ''}
                        </p>
                        {(combineAsMultiPage || isAddingPages) &&
                          item.docType === 'image' &&
                          item.status !== 'error' && (
                            <input
                              type="text"
                              value={item.pageLabel}
                              disabled={uploading}
                              onChange={(e) =>
                                setQueue((prev) =>
                                  prev.map((q) =>
                                    q.id === item.id ? { ...q, pageLabel: e.target.value } : q
                                  )
                                )
                              }
                              placeholder={`Page ${idx + 1} label (e.g. Front Side)`}
                              className="mt-1.5 w-full rounded-lg border border-zinc-200 px-2 py-1 text-[11px] text-zinc-800 focus:border-[#e91e8c] focus:outline-none"
                            />
                          )}
                        {item.error && (
                          <p className="mt-1 text-[11px] font-medium text-red-600">
                            {item.error}
                          </p>
                        )}
                        {item.status === 'uploading' && (
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                            <div
                              className="h-full bg-[#e91e8c] transition-all"
                              style={{ width: `${item.progress}%` }}
                            />
                          </div>
                        )}
                      </div>

                      {/* Controls */}
                      <div className="flex items-center gap-1">
                        {!uploading && queue.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() => moveItem(idx, -1)}
                              disabled={idx === 0}
                              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-30"
                              title="Move up"
                            >
                              <HiOutlineArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveItem(idx, 1)}
                              disabled={idx === queue.length - 1}
                              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-30"
                              title="Move down"
                            >
                              <HiOutlineArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        {item.status === 'done' ? (
                          <HiOutlineCheckCircle className="h-5 w-5 text-emerald-600" />
                        ) : (
                          !uploading && (
                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              className="rounded-lg p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                              title="Remove"
                            >
                              <HiOutlineTrash className="h-4 w-4" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {globalError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              <HiOutlineExclamationCircle className="h-4 w-4 shrink-0" />
              <span>{globalError}</span>
            </div>
          )}

          {globalSuccess && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
              <HiOutlineCheckCircle className="h-4 w-4 shrink-0" />
              <span>{globalSuccess}</span>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-zinc-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || validItems.length === 0}
              className="rounded-xl bg-[#e91e8c] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#d1177c] disabled:opacity-50"
            >
              {uploading
                ? 'Uploading…'
                : isAddingPages
                  ? `Add ${validItems.length} Page${validItems.length === 1 ? '' : 's'}`
                  : `Upload ${validItems.length || ''} File${validItems.length === 1 ? '' : 's'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
