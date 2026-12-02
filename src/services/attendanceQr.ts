export interface AttendanceQr {
  activityId: number;
  sessionId: number;
  challenge: string;
}

/** The versioned payload produced by ClubHub's organizer QR display. */
export function parseAttendanceQr(text: string, now = Date.now()): AttendanceQr {
  let value;
  try {
    if (typeof text !== 'string' || text.length > 8192) throw new Error();
    value = JSON.parse(text);
  } catch {
    throw new Error('Đây không phải mã QR điểm danh ClubHub.');
  }
  if (value?.type !== 'clubhub-attendance' || value.version !== 1
      || !Number.isSafeInteger(value.activityId) || value.activityId <= 0
      || !Number.isSafeInteger(value.sessionId) || value.sessionId <= 0
      || typeof value.challenge !== 'string' || !value.challenge.trim() || value.challenge.length > 4096
      || typeof value.expiresAt !== 'string' || !Number.isFinite(Date.parse(value.expiresAt))) {
    throw new Error('Mã QR chưa có thông tin phiên hợp lệ. Vui lòng quét lại.');
  }
  if (Date.parse(value.expiresAt) <= now) throw new Error('Mã QR đã hết hạn. Đề nghị người tổ chức cấp mã mới.');
  return { activityId: value.activityId, sessionId: value.sessionId, challenge: value.challenge };
}
