'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { useDeleteProfilePhotoMutation, useUploadProfilePhotoMutation } from '@/store/api/profilesApi';
import { toast } from 'sonner';
import { ProfileAvatarPlaceholder } from './profile-avatar-placeholder';
import { getApiErrorMessage } from '@/lib/api-client';

const MAX_PROFILE_PHOTO_BYTES = 10 * 1024 * 1024;

type Props = {
  profileId: string;
  fullName: string;
  currentPhotoUrl: string | null;
  variant?: 'default' | 'theme';
};

export function ProfilePhotoUploader({ profileId, fullName, currentPhotoUrl, variant = 'default' }: Props) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(currentPhotoUrl);
  const [uploadPhoto, uploadState] = useUploadProfilePhotoMutation();
  const [deletePhoto, deleteState] = useDeleteProfilePhotoMutation();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPhotoUrl(currentPhotoUrl);
  }, [currentPhotoUrl]);

  const busy = uploadState.isLoading || deleteState.isLoading;

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > MAX_PROFILE_PHOTO_BYTES) {
      toast.error('Profile photo must be under 10MB.');
      return;
    }

    try {
      const result = await uploadPhoto({ profileId, photo: file }).unwrap();
      setPhotoUrl(result.photoUrl ?? null);
      toast.success('Profile photo updated.');
    } catch (error) {
      const message = getApiErrorMessage(error, 'Could not upload photo.');
      toast.error(message);
    }
  }

  async function handleDelete() {
    if (!window.confirm('Remove this profile photo?')) return;

    try {
      const result = await deletePhoto(profileId).unwrap();
      setPhotoUrl(result.photoUrl ?? null);
      toast.success('Profile photo removed.');
    } catch (error) {
      const message = getApiErrorMessage(error, 'Could not remove photo.');
      toast.error(message);
    }
  }

  return (
    <div className={`flex flex-col gap-4 p-4 sm:flex-row sm:items-center ${variant === 'theme' ? 'rounded-lg border border-[#DCE8E0] bg-[#F7FAF8]' : 'rounded-[1.35rem] border border-[#DDE7E1] bg-[#FBFDFC]'}`}>
      <div className={`relative h-24 w-24 shrink-0 overflow-hidden bg-white ${variant === 'theme' ? 'rounded-lg border border-[#DCE8E0]' : 'rounded-[1.35rem] border border-[#DDE7E1]'}`}>
        {photoUrl ? (
          <Image
            src={photoUrl}
            alt={`${fullName} profile photo`}
            fill
            className="object-cover"
            unoptimized
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#ebf4ee] font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl text-[#315C42]">
            <ProfileAvatarPlaceholder />
          </div>
        )}
        {busy ? (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          </div>
        ) : null}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="rounded-lg bg-[#0B8738] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25 disabled:opacity-60"
          >
            {photoUrl ? 'Change photo' : 'Upload photo'}
          </button>
          {photoUrl ? (
            <button
              type="button"
              onClick={handleDelete}
              disabled={busy}
              className={`rounded-lg border bg-white px-4 py-2.5 text-sm font-semibold transition disabled:opacity-60 ${variant === 'theme' ? 'border-[#DCE8E0] text-[#20362C] hover:bg-[#F3F8F4]' : 'border-[#DDE7E1] text-[#5c6d5f] hover:bg-[#faf7f3]'}`}
            >
              Remove photo
            </button>
          ) : null}
        </div>
        <p className="text-xs text-[#8A9A8D]">JPEG, PNG, or WebP. Maximum 10MB.</p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}
