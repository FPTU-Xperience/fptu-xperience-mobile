// providers/AuthProvider.tsx
//
// Phiên đăng nhập Google hoặc email, lưu bằng SecureStore.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { loginWithEmail, loginWithGoogle, logout, refreshAccessToken } from '@/services/auth';
import { getApiErrorMessage, setAuthFailureHandler, setRefreshHandler } from '@/services/apiClient';
import type { AuthStatus, AuthUser, Session } from '@/types/auth';
import type { UserSummary } from '@/types/api';

type AuthContextValue = {
  status: AuthStatus;
  session: Session | null;
  user: AuthUser | null;
  /** true khi phiên hết hạn và cần đăng nhập lại. */
  sessionExpired: boolean;
  restoreError: string | null;
  retryRestore: () => void;
  signIn: () => Promise<void>;
  /** Đăng nhập bằng email + mật khẩu (POST /api/auth/email-login). */
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Gọi khi API trả 401 (Phase 7: refresh; đợt này chỉ đánh dấu hết hạn). */
  expireSession: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const retryRestore = useCallback(() => {
    setRestoreError(null);
    setRestoreAttempt((value) => value + 1);
  }, []);

  // apiClient gọi 2 handler này:
  // - refreshHandler: nhận 401 → refresh access token rồi thử lại request.
  // - authFailureHandler: refresh hỏng → phiên hết hạn, đưa user về login.
  useEffect(() => {
    setRefreshHandler(refreshAccessToken);
    setAuthFailureHandler(() => {
      // Phiên hết hạn thật (refresh token chết) → đăng xuất khỏi app để
      // guard của Stack.Protected đưa user về màn login, kèm cảnh báo.
      setSessionExpired(true);
      setUser(null);
      setSession(null);
      setStatus('unauthenticated');
    });
    return () => {
      setRefreshHandler(null);
      setAuthFailureHandler(null);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // restoreSession() (load SecureStore + setRuntimeToken) chạy ở đây
      const { restoreSession } = await import('@/services/auth');
      const restored = await restoreSession();
      if (cancelled) return;
      if (restored) {
        setUser(toAuthUser(restored.user));
        setSession(
          {
            accessToken: restored.accessToken,
            user: restored.user,
            expiresAt: Date.parse(restored.expiresAtUtc),
            // Giữ nguồn đăng nhập đã lưu; session cũ (trước khi có `source`) coi là google.
            source: restored.source ?? 'google',
          } as unknown as Session,
        );
        setStatus('authenticated');
      } else {
        setStatus('unauthenticated');
      }
    })().catch((issue: unknown) => {
      if (!cancelled) setRestoreError(getApiErrorMessage(issue));
    });
    return () => {
      cancelled = true;
    };
  }, [restoreAttempt]);

  const signIn = useCallback(async () => {
    // Không chuyển status toàn app sang `loading` trong lúc submit.
    // RootNavigator sẽ unmount màn login khi status là loading, làm mất form
    // nếu Google login thất bại hoặc người dùng hủy thao tác.
    setSessionExpired(false);
    const s = await loginWithGoogle();
    setUser(toAuthUser(s.user));
    setSession({
      accessToken: s.accessToken,
      user: s.user,
      expiresAt: Date.parse(s.expiresAtUtc),
      source: 'google',
    });
    setStatus('authenticated');
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    // Giữ nguyên status `unauthenticated` trong lúc gọi API để login screen
    // không bị RootNavigator unmount khi credentials sai.
    setSessionExpired(false);
    const s = await loginWithEmail(email, password);
    setUser(toAuthUser(s.user));
    setSession({
      accessToken: s.accessToken,
      user: s.user,
      expiresAt: Date.parse(s.expiresAtUtc),
      source: 'email',
    });
    setStatus('authenticated');
  }, []);

  const signOut = useCallback(async () => {
    const pendingLogout = logout();
    setUser(null);
    setSession(null);
    setStatus('unauthenticated');
    await pendingLogout;
  }, []);

  /** Đánh dấu phiên hết hạn và đưa user về màn login. */
  const expireSession = useCallback(async () => {
    setSessionExpired(true);
    setUser(null);
    setSession(null);
    setStatus('unauthenticated');
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, session, user, sessionExpired, restoreError, retryRestore, signIn, signInWithEmail, signOut, expireSession }),
    [status, session, user, sessionExpired, restoreError, retryRestore, signIn, signInWithEmail, signOut, expireSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function campusLabel(code?: string | null): string {
  const normalized = code?.trim().toUpperCase();
  if (!normalized) return '';
  const labels: Record<string, string> = {
    HAN: 'HAN',
    HCM: 'Hồ Chí Minh',
    DAN: 'Đà Nẵng',
    QNH: 'Quy Nhơn',
    CTO: 'Cần Thơ',
  };
  return labels[normalized] ?? normalized;
}

function toAuthUser(u: Pick<UserSummary, 'fullName' | 'email' | 'id' | 'campusCode'>): AuthUser {
  const initials = u.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('');
  return {
    id: String(u.id),
    name: u.fullName,
    initials,
    email: u.email,
    campus: campusLabel(u.campusCode),
  };
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được dùng bên trong <AuthProvider>');
  return ctx;
}
