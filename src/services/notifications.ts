import type { router } from 'expo-router';
import { apiFetch } from '@/services/apiClient';
import { openClubHub } from '@/services/clubHubLinks';
import type { Notification } from '@/types/api';

const inboxListeners = new Set<() => void>();

export function subscribeInbox(listener: () => void) {
  inboxListeners.add(listener);
  return () => { inboxListeners.delete(listener); };
}

export function updateInbox() {
  for (const listener of inboxListeners) listener();
}

export function getNotification(id: number) {
  return apiFetch<Notification>(`/api/notifications/${id}`);
}

export function notificationTarget(path?: string | null) {
  if (!path) return null;
  const activity = /^\/(?:activity|activities|event)\/([1-9]\d*)(?:\?tab=(overview|rewards|documents|media|assignments|recruitment|contest|attendance))?$/.exec(path);
  if (activity) return { kind: 'activity' as const, id: activity[1], tab: activity[2] };
  const club = /^\/club\/([1-9]\d*)$/.exec(path);
  if (club) return { kind: 'club' as const, id: club[1] };
  if (/^\/my-clubs(?:\?section=applications)?$/.test(path)) return { kind: 'applications' as const };
  if (path === '/personal-experience') return { kind: 'experience' as const };
  if (/^\/(?:reports\/[1-9]\d*|my-clubs\?section=nominations)$/.test(path)) return { kind: 'web' as const, path };
  return null;
}

export function openNotification(navigation: typeof router, path?: string | null, allowWeb = true) {
  const target = notificationTarget(path);
  if (target?.kind === 'activity') navigation.push({ pathname: '/event/[id]', params: { id: target.id, ...(target.tab ? { tab: target.tab } : {}) } });
  else if (target?.kind === 'club') navigation.push({ pathname: '/club/[id]', params: { id: target.id } });
  else if (target?.kind === 'applications') navigation.navigate('/my-clubs');
  else if (target?.kind === 'experience') navigation.navigate('/experience');
  else if (allowWeb && target?.kind === 'web') return openClubHub(target.path);
  else navigation.navigate('/notifications');
}

export async function fetchNotificationInbox() {
  const data = await apiFetch<{ items: Notification[]; unreadCount: number }>('/api/notifications/inbox');
  if (!Array.isArray(data?.items) || !Number.isSafeInteger(data.unreadCount) || data.unreadCount < 0)
    throw new Error('Không tải được hộp thông báo.');
  return data;
}

/** Số thông báo chưa đọc — dùng cho badge trên AppTopBar. */
export async function fetchUnreadCount(): Promise<number> {
  return (await fetchNotificationInbox()).unreadCount;
}

export async function markNotificationRead(id: number): Promise<void> {
  await apiFetch(`/api/notifications/inbox/${id}/read`, { method: 'PUT' });
  updateInbox();
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiFetch('/api/notifications/inbox/read-all', { method: 'PUT' });
  updateInbox();
}
