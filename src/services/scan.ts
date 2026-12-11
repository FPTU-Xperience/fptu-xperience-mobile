import type { CheckInResult, Coordinates, PlaceInfo } from '@/types/scan';

import { randomUUID } from 'expo-crypto';
import * as Location from 'expo-location';
import { apiFetch } from '@/services/apiClient';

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

export async function attendanceLocation(mode: 'ONLINE' | 'ONSITE') {
  if (mode === 'ONLINE') return null;
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new Error('Hãy cho phép app dùng vị trí trong Cài đặt để điểm danh trực tiếp.');
  const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  if (coords.accuracy == null || coords.accuracy <= 0) throw new Error('Chưa lấy được vị trí chính xác. Hãy bật GPS và thử lại.');
  return { latitude: coords.latitude, longitude: coords.longitude, accuracyMeters: coords.accuracy };
}

export interface OpenSession { id: number; mode: 'ONLINE' | 'ONSITE'; closesAt: string }

export async function selfCheckIn(activityId: string, session: OpenSession) {
  const location = await attendanceLocation(session.mode);
  const result = await apiFetch<CheckInResponse>(`/api/activities/${encodeURIComponent(activityId)}/sessions/${session.id}/self-check-in`,
    { method: 'POST', body: { location }, headers: { 'Idempotency-Key': randomUUID() } });
  if (result.status !== 'VERIFIED' || result.activityId !== Number(activityId) || result.sessionId !== session.id)
    throw new Error('Máy chủ chưa xác nhận điểm danh. Hãy tải lại phiên.');
}

function validPreview(value: unknown, activityId: number): value is SharedAttendancePreview {
  if (typeof value !== 'object' || value === null) return false;
  const preview = value as Record<string, unknown>;
  return preview.activityId === activityId
    && Number.isSafeInteger(preview.sessionId) && (preview.sessionId as number) > 0
    && typeof preview.title === 'string' && preview.title.trim().length > 0
    && typeof preview.clubName === 'string'
    && typeof preview.location === 'string'
    && (preview.mode === 'ONLINE' || preview.mode === 'ONSITE')
    && preview.requiresLocation === (preview.mode === 'ONSITE')
    && typeof preview.startTime === 'string' && Number.isFinite(Date.parse(preview.startTime))
    && typeof preview.endTime === 'string' && Number.isFinite(Date.parse(preview.endTime))
    && typeof preview.expiresAt === 'string' && Number.isFinite(Date.parse(preview.expiresAt))
    && typeof preview.serverTime === 'string' && Number.isFinite(Date.parse(preview.serverTime));
}

/** Kiểm tra QR dùng chung trước khi hiện xác nhận cho sinh viên. */
export async function previewSharedAttendance(
  activityId: number,
  code: string,
): Promise<SharedAttendancePreview> {
  const preview = await apiFetch<unknown>(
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
  mode: 'ONLINE' | 'ONSITE',
): Promise<CheckInResult> {
  const location = await attendanceLocation(mode);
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
