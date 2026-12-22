// services/auth.ts
//
// Đăng nhập Google: promptGoogleSignIn() → POST /api/auth/google { credential }
// → access/refresh token + user → lưu SecureStore (session.ts) + gắn token runtime.

import { ApiError, apiFetch, beginSessionChange, currentSessionGeneration, getApiErrorMessage, setRuntimeToken } from '@/services/apiClient';
import { promptGoogleSignIn } from '@/services/googleAuth';
import { revokePushRegistration } from '@/services/pushNotifications';
import { clearSession, loadSession, saveSession, type MobileSession } from '@/services/session';

import type { AuthResponse } from '@/types/api';

export class AuthError extends Error {
  readonly code: string | null;
  constructor(message: string, code: string | null = null) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
  }
}

let loginAttempt = 0;
let storageWrite: Promise<unknown> = Promise.resolve();
let pendingLogout: Promise<void> | null = null;

function writeForSession(generation: number, value: MobileSession | null) {
  const write = storageWrite.catch(() => {}).then(async () => {
    if (generation !== currentSessionGeneration()) return false;
    if (value) await saveSession(value);
    else await clearSession();
    if (generation !== currentSessionGeneration()) return false;
    setRuntimeToken(value?.accessToken ?? null);
    return true;
  });
  storageWrite = write;
  return write;
}

async function completeLogin(auth: AuthResponse, source: 'google' | 'email', attempt: number) {
  if (attempt !== loginAttempt) throw new AuthError('Thao tác đăng nhập đã thay đổi.', 'SESSION_CHANGED');
  const session: MobileSession = {
    accessToken: auth.accessToken,
    expiresAtUtc: auth.expiresAtUtc,
    refreshToken: auth.refreshToken ?? null,
    refreshTokenExpiresAtUtc: auth.refreshTokenExpiresAtUtc ?? null,
    user: auth.user,
    source,
  };
  if (!await writeForSession(beginSessionChange(), session)) {
    throw new AuthError('Phiên đăng nhập đã thay đổi.', 'SESSION_CHANGED');
  }
  return session;
}

export async function loginWithGoogle(): Promise<MobileSession> {
  const attempt = ++loginAttempt;
  try {
    const credential = await promptGoogleSignIn();
    await pendingLogout;
    const auth = await apiFetch<AuthResponse>('/api/auth/google', {
      method: 'POST', body: { credential }, auth: false,
    });
    return await completeLogin(auth, 'google', attempt);
  } catch (e) {
    if (e instanceof AuthError) throw e;
    throw new AuthError(getApiErrorMessage(e));
  }
}

export async function loginWithEmail(email: string, password: string): Promise<MobileSession> {
  const attempt = ++loginAttempt;
  try {
    await pendingLogout;
    const auth = await apiFetch<AuthResponse>('/api/auth/email-login', {
      method: 'POST', body: { email: email.trim(), password }, auth: false,
    });
    return await completeLogin(auth, 'email', attempt);
  } catch (e) {
    if (e instanceof AuthError) throw e;
    throw new AuthError(getApiErrorMessage(e));
  }
}

// The backend rotates refresh tokens. Share refreshes within one session generation.
let pendingRefresh: { generation: number; result: Promise<string | null>; exchange?: Promise<AuthResponse> } | null = null;

function exchangeToken(refreshToken: string) {
  return apiFetch<AuthResponse>('/api/auth/refresh', {
    method: 'POST', body: { refreshToken }, auth: false,
  });
}

export function refreshAccessToken(): Promise<string | null> {
  const generation = currentSessionGeneration();
  if (pendingRefresh?.generation === generation) return pendingRefresh.result;
  const result = (async () => {
    await storageWrite.catch(() => {});
    const session = await loadSession();
    if (generation !== currentSessionGeneration()) return null;
    if (!session?.refreshToken) {
      await writeForSession(generation, null);
      return null;
    }
    try {
      const exchange = exchangeToken(session.refreshToken);
      if (pendingRefresh?.generation === generation) pendingRefresh.exchange = exchange;
      const auth = await exchange;
      const updated: MobileSession = {
        ...session,
        accessToken: auth.accessToken,
        expiresAtUtc: auth.expiresAtUtc,
        refreshToken: auth.refreshToken ?? session.refreshToken,
        refreshTokenExpiresAtUtc: auth.refreshTokenExpiresAtUtc ?? session.refreshTokenExpiresAtUtc,
        user: auth.user,
      };
      return await writeForSession(generation, updated) ? updated.accessToken : null;
    } catch (e) {
      if (generation !== currentSessionGeneration()) return null;
      if (!(e instanceof ApiError) || (e.status !== 401 && e.status !== 403)) throw e;
      await writeForSession(generation, null);
      return null;
    }
  })().finally(() => {
    if (pendingRefresh?.result === result) pendingRefresh = null;
  });
  pendingRefresh = { generation, result };
  return result;
}

export async function restoreSession(): Promise<MobileSession | null> {
  const generation = currentSessionGeneration();
  await storageWrite.catch(() => {});
  const session = await loadSession();
  if (!session || generation !== currentSessionGeneration()) return null;
  setRuntimeToken(session.accessToken);
  if (Date.parse(session.expiresAtUtc) > Date.now() + 30_000) return session;
  try {
    const refreshed = await refreshAccessToken();
    if (!refreshed || generation !== currentSessionGeneration()) return null;
    return loadSession();
  } catch {
    return generation === currentSessionGeneration() ? session : null;
  }
}

export function logout(): Promise<void> {
  if (pendingLogout) return pendingLogout;
  ++loginAttempt;
  const exchange = pendingRefresh?.generation === currentSessionGeneration() ? pendingRefresh.exchange : undefined;
  const generation = beginSessionChange();
  const result = (async () => {
    await storageWrite.catch(() => {});
    const previous = await loadSession();
    if (!await writeForSession(generation, null) || !previous?.accessToken) return;
    const revoke = (accessToken: string, refreshToken?: string | null) => apiFetch('/api/auth/logout', {
      method: 'POST', auth: false, timeoutMs: 5000,
      headers: { Authorization: `Bearer ${accessToken}` }, body: { refreshToken: refreshToken ?? '' },
    });
    try {
        await revokePushRegistration(previous.accessToken).catch(() => {});
      await revoke(previous.accessToken, previous.refreshToken);
    } catch (issue) {
      // Only use a rotated token for the remote revocation. Never persist it.
      if (!(issue instanceof ApiError) || issue.status !== 401 || !previous.refreshToken) return;
      try {
        const fresh = await (exchange ?? exchangeToken(previous.refreshToken));
          await revokePushRegistration(fresh.accessToken).catch(() => {});
        await revoke(fresh.accessToken, fresh.refreshToken);
      } catch { /* The device is signed out even if server revocation is unavailable. */ }
    }
  })().finally(() => { if (pendingLogout === result) pendingLogout = null; });
  pendingLogout = result;
  return result;
}
