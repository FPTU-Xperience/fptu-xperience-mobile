import type { Coordinates, PlaceInfo } from '@/types/scan';

import { randomUUID } from 'expo-crypto';
import * as Location from 'expo-location';
import { apiFetch, ApiError, getApiErrorMessage } from '@/services/apiClient';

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

export interface OpenSession { id: number; mode: 'ONLINE' | 'ONSITE'; closesAt: string; participant?: boolean; operator?: boolean; requiresLocation?: boolean }

export function attendanceError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === 'REGISTRATION_REQUIRED') return 'Bạn chưa đăng ký tham gia hoạt động này.';
    if (error.code === 'ATTENDANCE_CODE_USED') return 'Mã đã được sử dụng hoặc sinh viên đã điểm danh.';
    if (error.code === 'INVALID_ATTENDANCE_CHALLENGE') return 'QR không hợp lệ hoặc đã hết hạn.';
    if (error.code === 'ATTENDANCE_CLOSED') return 'Phiên điểm danh chưa mở hoặc đã kết thúc.';
    if (error.status === 403) return 'Bạn không có quyền điểm danh cho hoạt động này.';
  }
  return getApiErrorMessage(error);
}

export function sessionListError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'NETWORK_ERROR' || error.code === 'REQUEST_TIMEOUT') return getApiErrorMessage(error);
    if (error.code === 'REGISTRATION_REQUIRED') return 'Bạn cần đăng ký hoạt động để xem lịch điểm danh.';
    if (error.code === 'SOURCE_AUTHORITY_UNAVAILABLE')
      return 'Hệ thống chưa kiểm tra được quyền xem lịch điểm danh. Vui lòng thử lại sau.';
    if (error.code === 'SOURCE_SNAPSHOT_UNAVAILABLE')
      return 'Dữ liệu điểm danh của phiên chưa sẵn sàng. Liên hệ ban tổ chức nếu tải lại vẫn gặp lỗi.';
    if (error.status === 401) return 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để xem lịch điểm danh.';
    if (error.status === 403)
      return 'Tài khoản của bạn hiện không có quyền xem lịch điểm danh của hoạt động này. Hãy liên hệ ban tổ chức nếu cần kiểm tra.';
    if (error.status === 404)
      return 'Lịch điểm danh của hoạt động này hiện không khả dụng. Hãy tải lại trang hoạt động để kiểm tra.';
  }
  return 'Chưa tải được lịch điểm danh. Hãy thử lại.';
}

export async function resolvePersonal(id: number, code: string) {
  const data = await apiFetch<{ activityId: number; sessionId: number; participantName: string; participantEmail?: string }>(
    `/api/activities/${id}/resolve-attendance-code`, { method: 'POST', body: { code } });
  if (data.activityId !== id || !Number.isSafeInteger(data.sessionId) || data.sessionId < 1 || !data.participantName?.trim())
    throw new Error('Không xác minh được thông tin sinh viên.');
  return data;
}

async function record(id: number, path: string, body: object, sessionId?: number) {
  const data = await apiFetch<CheckInResponse>(`/api/activities/${id}/${path}`, { method: 'POST', body, headers: { 'Idempotency-Key': randomUUID() } });
  if (data.status !== 'VERIFIED' || data.activityId !== id || (sessionId !== undefined && data.sessionId !== sessionId))
    throw new Error('Máy chủ chưa xác nhận điểm danh.');
}
export const confirmPersonal = (id: number, sessionId: number, challenge: string) => record(id, 'check-in', { sessionId, challenge }, sessionId);
export const redeemOnline = (id: number, code: string) => record(id, 'redeem-shared-attendance-code', { code });

export async function issueAttendanceQr(id: string, session: OpenSession) {
  const shared = session.mode === 'ONLINE';
  const location = session.requiresLocation && !shared ? await attendanceLocation(session.mode) : null;
  const start = Date.now();
  const data = await apiFetch<{ challenge?: string; code?: string; activityId?: number; sessionId: number; serverTime: string; expiresAt: string }>(
    `/api/activities/${encodeURIComponent(id)}/sessions/${session.id}/${shared ? 'shared' : 'personal'}-attendance-code`, { method: 'POST', body: shared ? {} : { location } });
  const code = shared ? data.code : data.challenge;
  const ttl = Date.parse(data.expiresAt) - Date.parse(data.serverTime);
  if (!code || !/^[A-Za-z0-9_-]{43}$/.test(code) || data.sessionId !== session.id || (shared && data.activityId !== Number(id)) || !(ttl > 0 && ttl <= 300000) || start + ttl <= Date.now())
    throw new Error('Mã không hợp lệ hoặc đã hết hạn.');
  return { link: `https://fptux-clubhub-ui.pages.dev/checkin/${id}?code=${code}${shared ? '&flow=online' : ''}`, expiresAt: start + ttl, sessionId: session.id };
}

// The API does not currently offer a reverse-geocoding endpoint.
export async function fetchPlaceInfo(coords: Coordinates): Promise<PlaceInfo> {
  void coords;
  return { placeName: '', nearestActivity: '' };
}
