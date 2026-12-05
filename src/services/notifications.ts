import { apiFetch } from '@/services/apiClient';
import type { Notification } from '@/types/api';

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
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiFetch('/api/notifications/inbox/read-all', { method: 'PUT' });
}
