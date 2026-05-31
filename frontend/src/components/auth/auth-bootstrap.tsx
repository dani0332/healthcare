'use client';

import { useMeQuery } from '@/store/api/authApi';

export function AuthBootstrap() {
  useMeQuery();

  return null;
}
