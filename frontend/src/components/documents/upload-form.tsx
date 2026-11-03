'use client';

import type { DragEvent, FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { trackEvent } from '@/lib/analytics';
import { useUploadDocumentMutation } from '@/store/api/documentsApi';
import type { DocumentCategory } from '@/types/documents';

const MAX_BYTES = 10 * 1024 * 1024;

const CATEGORIES: { value: DocumentCategory; label: string }[] = [
  { value: 'general', label: 'General' },
  { value: 'insurance', label: 'Insurance' },
  { value: 'prescription', label: 'Prescription' },
  { value: 'legal', label: 'Legal' },
  { value: 'advanced-directive', label: 'Advanced Directive' },
  { value: 'dnr', label: 'Do-Not-Resuscitate (DNR)' },
  { value: 'healthcare-poa', label: 'Healthcare Power of Attorney (POA)' },
  { value: 'polst-molst', label: 'Orders for Life-Sustaining Treatment (POLST/MOLST)' },
  { value: 'medical-record', label: 'Medical record' },
  { value: 'glasses-rx', label: 'Glasses Rx' },
  { value: 'other', label: 'Other' },
];

type Props = {
  profileId: string;
  idPrefix?: string;
  /** Called after a successful upload, so the page can close the panel it opened. */
  onUploaded?: (fileName: string) => void;
};

export function UploadForm({ profileId, idPrefix = 'doc', onUploaded }: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('general');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadDocument, { isLoading }] = useUploadDocumentMutation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const progressTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fieldClass =
    'w-full rounded-lg border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#3B6B4E]/30 placeholder:text-[#8a9a8d] focus:border-[#3B6B4E] focus:ring-2';
  const labelClass = 'mb-1 block text-sm font-medium text-[#2d4a38]';
  const fieldIds = {
    name: `${idPrefix}-name`,
    description: `${idPrefix}-desc`,
    category: `${idPrefix}-category`,
    file: `${idPrefix}-file`,
  };

  const clearProgressTimer = () => {
    if (progressTimer.current) {
      clearInterval(progressTimer.current);
      progressTimer.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearProgressTimer();
      if (successTimer.current) {
        clearTimeout(successTimer.current);
      }
    };
  }, []);

  const selectFile = (nextFile: File | null) => {
    setFile(nextFile);
    if (!nextFile) {
      setError(null);
      return;
    }

    if (nextFile.size > MAX_BYTES) {
      setError('This file is too large. Maximum size is 10 MB.');
      return;
    }

    setError(null);
    if (!name.trim()) {
      setName(nextFile.name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
    selectFile(event.dataTransfer.files?.[0] ?? null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!file) {
      setError('Please choose a file to upload.');
      return;
    }

    if (file.size > MAX_BYTES) {
      setError('This file is too large. Maximum size is 10 MB.');
      return;
    }

    setProgress(8);
    clearProgressTimer();
    progressTimer.current = setInterval(() => {
      setProgress((current) => (current >= 88 ? 88 : current + 6));
    }, 160);

    try {
      await uploadDocument({
        profileId,
        name,
        description,
        category,
        file,
      }).unwrap();

      clearProgressTimer();
      trackEvent('document_uploaded');
      setProgress(100);
      setError(null);
      setSuccessMessage(`Document uploaded successfully. “${file.name}” is in your vault.`);
      toast.success('Document uploaded successfully.');
      setName('');
      setDescription('');
      setCategory('general');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setTimeout(() => setProgress(0), 400);
      if (successTimer.current) {
        clearTimeout(successTimer.current);
      }
      successTimer.current = setTimeout(() => setSuccessMessage(null), 3000);
      // After the fields are cleared, so a page that unmounts this form on the callback
      // does not leave a half-reset one behind if it is reopened.
      onUploaded?.(file.name);
    } catch (uploadError) {
      clearProgressTimer();
      setProgress(0);
      const message = uploadError && typeof uploadError === 'object' && 'message' in uploadError
        ? String(uploadError.message)
        : 'We could not upload this file. Please try again.';
      setError(message);
      setSuccessMessage(null);
      toast.error(message);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <div className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]" role="alert">
          {error}
        </div>
      ) : null}

      <div>
        <label className={labelClass} htmlFor={fieldIds.name}>
          Document name <span className="text-[#b85a2c]">*</span>
        </label>
        <input
          id={fieldIds.name}
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={fieldClass}
          placeholder="e.g. Insurance card — front"
        />
      </div>

      <div>
        <label className={labelClass} htmlFor={fieldIds.description}>
          Description
        </label>
        <input
          id={fieldIds.description}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className={fieldClass}
          placeholder="Optional short description"
        />
      </div>

      <div>
        <label className={labelClass} htmlFor={fieldIds.category}>
          Category <span className="text-[#b85a2c]">*</span>
        </label>
        <select
          id={fieldIds.category}
          value={category}
          onChange={(event) => setCategory(event.target.value as DocumentCategory)}
          className={fieldClass}
        >
          {CATEGORIES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className={labelClass} htmlFor={fieldIds.file}>
          File <span className="text-[#b85a2c]">*</span>
        </label>
        <label
          htmlFor={fieldIds.file}
          onDragEnter={(event) => { event.preventDefault(); setIsDragging(true); }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
          }}
          onDrop={handleDrop}
          className={`flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border-2 px-5 py-6 text-center transition ${
            isDragging
              ? 'border-dashed border-[#315C42] bg-[#D7EBDD]'
              : file
                ? 'border-solid border-[#0B8738] bg-[#EBF4EE]'
                : 'border-dashed border-[#3B6B4E]/45 bg-[#EBF4EE] hover:border-[#315C42] hover:bg-[#D7EBDD]'
          }`}
        >
          {/* Choosing a file is confirmed here, not only by the name appearing in small
              grey text — picking a document and seeing almost nothing change reads as the
              selection not having registered. */}
          {file ? (
            <>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0B8738] text-white" aria-hidden>
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
                  <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span className="mt-2 text-sm font-semibold text-[#2D5C3D]">File selected</span>
              <span className="mt-1 max-w-full truncate text-sm text-[#1A2E22]">{file.name}</span>
              <span className="mt-1 text-xs text-[#5C6D5F]">
                {(file.size / 1024 / 1024).toFixed(2)} MB · Choose another to replace it
              </span>
            </>
          ) : (
            <>
              <span className="text-sm font-semibold text-[#2D5C3D]">Drop a document here or choose a file</span>
              <span className="mt-2 text-xs text-[#5C6D5F]">No file selected</span>
            </>
          )}
        </label>
        <input
          ref={fileInputRef}
          id={fieldIds.file}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.txt,.csv,.doc,.docx"
          onChange={(event) => selectFile(event.target.files?.[0] ?? null)}
          className="sr-only"
        />
        <p className="mt-1 text-xs text-[#5c6d5f]">PDF, JPG, PNG, TXT, CSV, DOC, or DOCX. Max 10 MB.</p>
      </div>

      {(isLoading || progress > 0) ? (
        <div>
          <div className="mb-1 flex justify-between text-xs font-medium text-[#315C42]">
            <span>Upload progress</span>
            <span>{isLoading ? `${Math.min(progress, 99)}%` : '100%'}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[#DCE8E0]">
            <div
              className="h-full rounded-full bg-[#0B8738] transition-[width] duration-200 ease-out"
              style={{ width: `${isLoading ? Math.min(progress, 99) : 100}%` }}
            />
          </div>
        </div>
      ) : null}

      {successMessage ? (
        <p role="status" className="mt-2 flex items-center gap-2 rounded-lg border border-[#B8D9C2] bg-[#EBF4EE] px-3 py-2 text-sm text-[#315C42]">
          {successMessage}
        </p>
      ) : null}

      <div className="flex border-t border-[#DCE8E0] pt-6 sm:justify-end">
        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#0B8738] px-6 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {isLoading ? (
            <span className="inline-flex items-center gap-2">
              <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
              Uploading…
            </span>
          ) : (
            'Upload document'
          )}
        </button>
      </div>
    </form>
  );
}
