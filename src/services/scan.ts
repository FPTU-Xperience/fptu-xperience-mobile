// services/scan.ts
//
// Nguồn dữ liệu thật cho luồng quét mã QR / điểm danh.
//
// Used by the scan screen; server validation determines attendance success.
//
// Luồng điểm danh thật (BE):
//   1. QR chứa sessionId + challenge (challenge xoay mỗi 30s).
//   2. POST /api/activities/{activityId}/check-in
//      body: { sessionId, challenge, location?: { latitude, longitude, accuracyMeters } }
//      → 200 { attendanceId, activityId, sessionId, status, ... }
//
// Endpoint GET /api/activities/{id}/sessions/{sessionId}/attendance-challenge yêu cầu
// quyền quản lý CLB (CanManageClubOrReviewAllAsync) → STUDENT KHÔNG gọi được.
// Vì vậy `fetchCheckInChallenge` chỉ dùng cho luồng quản trị, còn luồng của
// sinh viên lấy challenge từ nội dung QR.

import { randomUUID } from 'expo-crypto';

import { apiFetch } from '@/services/apiClient';
import type { CheckInResult, Coordinates, PlaceInfo } from '@/types/scan';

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

/**
 * Tên địa điểm + hoạt động gần nhất.
 *
 * BE chưa có endpoint reverse-geocode → trả placeholder rỗng, KHÔNG bịa tên địa
 * điểm. UI hiển thị tọa độ thô nếu cần.
 */
export async function fetchPlaceInfo(coords: Coordinates): Promise<PlaceInfo> {
  void coords;
  return { placeName: '', nearestActivity: '' };
}

/**
 * Gửi yêu cầu điểm danh.
 *
 * @param activityId id hoạt động
 * @param sessionId id phiên (từ QR)
 * @param challenge chuỗi challenge trong QR (xoay 30s)
 * @param code mã người dùng nhập tay (nếu có) — dùng làm fallback khi QR không đọc được
 * @param coords tọa độ GPS để kiểm tra geofence
 */
export async function submitCheckIn(
  activityId: number,
  sessionId: number,
  challenge: string,
  coords: Coordinates | null,
  idempotencyKey: string,
): Promise<CheckInResult> {
  if (!Number.isSafeInteger(activityId) || activityId <= 0 || !Number.isSafeInteger(sessionId) || sessionId <= 0) {
    return { success: false, message: 'Hoạt động không hợp lệ.' };
  }

  if (!challenge || challenge.trim().length === 0) {
    return { success: false, message: 'Mã điểm danh không hợp lệ. Vui lòng quét lại mã QR.' };
  }

  const body = {
    sessionId,
    challenge: challenge.trim(),
    location: coords && coords.accuracy !== null && Number.isFinite(coords.accuracy) && coords.accuracy >= 0
      ? {
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracyMeters: coords.accuracy,
        }
      : null,
  };

  // Không catch: apiFetch ném ApiError với message tiếng Việt đã chuẩn hóa
  // (vd "Chưa đăng ký hoạt động", "Mã QR đã hết hạn") → UI hiển thị qua
  // getApiErrorMessage.
  const result = await apiFetch<CheckInResponse>(
    `/api/activities/${activityId}/check-in`,
    { method: 'POST', body, headers: { 'Idempotency-Key': idempotencyKey } },
  );

  return {
    success: result.status === 'VERIFIED',
    message:
      result.status === 'VERIFIED'
        ? 'Đã ghi nhận điểm danh thành công.'
        : 'Đã gửi yêu cầu điểm danh, đang chờ xác nhận.',
  };
}
