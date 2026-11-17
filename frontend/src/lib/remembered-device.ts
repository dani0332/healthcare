/**
 * Whether this browser was told to stay signed in.
 *
 * The session itself lives in HTTP-only cookies the page cannot read, so this is only a
 * hint for the idle timer: it decides how long the tab may sit untouched before signing
 * out, not whether the session is valid. The server decides that, and refuses a stale
 * refresh token whatever this says.
 *
 * Wrapped in try/catch throughout: a private window or blocked site data makes every one of
 * these throw, and the honest answer there is "not remembered", which is the safe one.
 */
const KEY = 'welluna:remember-device';

/** How long a remembered device may sit idle before it is signed out anyway. */
export const REMEMBERED_IDLE_TIMEOUT_MS = 12 * 60 * 60 * 1000;

export function setRememberedDevice(remembered: boolean) {
  try {
    if (remembered) window.localStorage.setItem(KEY, '1');
    else window.localStorage.removeItem(KEY);
  } catch {
    // Nothing to do: the idle timer falls back to the short default.
  }
}

export function isRememberedDevice() {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function clearRememberedDevice() {
  setRememberedDevice(false);
}
