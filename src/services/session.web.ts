import type { MobileSession } from './session';

const key = 'clubhub.mobile.dev-session';
let current: MobileSession | null = null;

export async function saveSession(session: MobileSession) {
  current = session;
  if (__DEV__) {
    try { window.sessionStorage.setItem(key, JSON.stringify(session)); }
    catch { /* The active browser session still works without storage. */ }
  }
}

export async function loadSession(): Promise<MobileSession | null> {
  if (current || !__DEV__) return current;
  try {
    const stored = window.sessionStorage.getItem(key);
    if (stored) current = JSON.parse(stored) as MobileSession;
  } catch { /* Ignore empty or inaccessible browser storage. */ }
  return current;
}

export async function clearSession() {
  current = null;
  if (__DEV__) {
    try { window.sessionStorage.removeItem(key); }
    catch { /* The active session has already been cleared. */ }
  }
}
