import type { Coordinates, PlaceInfo } from '@/types/scan';

import { randomUUID } from 'expo-crypto';
import { apiFetch } from '@/services/apiClient';
import type { CheckInResult } from '@/types/scan';

/** Response của POST /api/activities/{id}/check-in. */
interface CheckInResponse {
  attendanceId: number;
  activityId: number;
  sessionId: number;
  status: string;
  attendanceStatus: string;
  verificationMethod: string;
  verifiedAt: string | null;
  contributionId: string | null;
  recognitionStatus: string | null;
  version: string;
}

export interface SharedAttendancePreview {
  activityId: number;
  title: string;
  clubName: string;
  sessionId: number;
  startTime: string;
  endTime: string;
  location: string;
  mode: 'ONLINE' | 'ONSITE';
  requiresLocation: boolean;
  expiresAt: string;
  serverTime: string;
}

function validPreview(value: SharedAttendancePreview, activityId: number): boolean {
  return value.activityId === activityId
    && Number.isSafeInteger(value.sessionId) && value.sessionId > 0
    && typeof value.title === 'string' && value.title.trim().length > 0
    && typeof value.clubName === 'string'
    && typeof value.location === 'string'
    && ['ONLINE', 'ONSITE'].includes(value.mode)
    && value.requiresLocation === (value.mode === 'ONSITE')
    && Number.isFinite(Date.parse(value.startTime))
    && Number.isFinite(Date.parse(value.endTime))
    && Number.isFinite(Date.parse(value.expiresAt));
}

/** Kiểm tra QR dùng chung trước khi hiện xác nhận cho sinh viên. */
export async function previewSharedAttendance(
  activityId: number,
  code: string,
): Promise<SharedAttendancePreview> {
  const preview = await apiFetch<SharedAttendancePreview>(
    `/api/activities/${activityId}/preview-shared-attendance-code`,
    { method: 'POST', body: { code } },
  );
  if (!validPreview(preview, activityId)) throw new Error('Máy chủ chưa xác nhận thông tin điểm danh hợp lệ.');
  return preview;
}

/** Sinh viên xác nhận điểm danh bằng QR dùng chung của ban tổ chức. */
export async function redeemSharedAttendance(
  activityId: number,
  code: string,
  coords: Coordinates | null,
): Promise<CheckInResult> {
  const location = coords && coords.accuracy !== null && Number.isFinite(coords.accuracy) && coords.accuracy >= 0
    ? { latitude: coords.latitude, longitude: coords.longitude, accuracyMeters: coords.accuracy }
    : null;
  const result = await apiFetch<CheckInResponse>(
    `/api/activities/${activityId}/redeem-shared-attendance-code`,
    { method: 'POST', body: { code, location }, headers: { 'Idempotency-Key': randomUUID() } },
  );
  if (result.activityId !== activityId || result.status !== 'VERIFIED') {
    throw new Error('Máy chủ chưa xác nhận điểm danh. Vui lòng tải lại và thử lại.');
  }
  return { success: true, message: 'Đã ghi nhận điểm danh thành công.' };
}

// The API does not currently offer a reverse-geocoding endpoint.
export async function fetchPlaceInfo(coords: Coordinates): Promise<PlaceInfo> {
  void coords;
  return { placeName: '', nearestActivity: '' };
}
