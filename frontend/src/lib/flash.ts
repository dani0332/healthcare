const FLASH_PREFIX = 'kincare:flash:';

export const flashKeys = {
  login: 'login',
  verifyEmail: 'verify-email',
  verifyLogin: 'verify-login',
  verifyMfaLogin: 'verify-mfa-login',
  forgotPassword: 'forgot-password',
  resetPassword: 'reset-password',
  mfaSetup: 'mfa-setup',
} as const;

type FlashKey = (typeof flashKeys)[keyof typeof flashKeys];

export function setFlashMessage(key: FlashKey, message: string) {
  if (typeof window === 'undefined' || !message) {
    return;
  }

  window.sessionStorage.setItem(`${FLASH_PREFIX}${key}`, message);
}

export function consumeFlashMessage(key: FlashKey) {
  if (typeof window === 'undefined') {
    return undefined;
  }

  const storageKey = `${FLASH_PREFIX}${key}`;
  const message = window.sessionStorage.getItem(storageKey);

  if (!message) {
    return undefined;
  }

  window.sessionStorage.removeItem(storageKey);
  return message;
}
