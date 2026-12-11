export interface AttendanceQr {
  activityId: number;
  sessionId: number;
  challenge: string;
}

export type PublicClubHubQr =
  | { kind: 'club'; id: string }
  | { kind: 'activity'; id: string };

const clubHubOrigin = 'https://fptux-clubhub-ui.pages.dev';

function invalidPublicLink(): Error {
  return new Error('Mã QR không chứa liên kết ClubHub hợp lệ.');
}

/** Parse only the two clean public URLs used by ClubHub QR codes. */
export function parsePublicClubHubQr(text: string): PublicClubHubQr {
  const code = text.trim();
  if (code.length > 2048) throw invalidPublicLink();

  let url: URL;
  try {
    url = new URL(code);
  } catch {
    throw invalidPublicLink();
  }

  if (url.origin !== clubHubOrigin || url.protocol !== 'https:' || url.username || url.password
      || url.search || url.hash) {
    throw invalidPublicLink();
  }

  const match = /^\/(club|activity)\/([1-9]\d*)$/.exec(url.pathname);
  if (!match || !validId(match[2])) throw invalidPublicLink();
  return { kind: match[1] as 'club' | 'activity', id: match[2] };
}

export type ClubHubQr =
  | PublicClubHubQr
  | { kind: 'checkin'; activityId?: string }
  | { kind: 'personal-attendance'; activityId: number; code: string }
  | { kind: 'shared-attendance'; activityId: number; code: string }
  | { kind: 'attendance'; attendance: AttendanceQr };

function validId(id: string): boolean {
  return /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
}

export function parseClubHubQr(text: string, now = Date.now(), configuredOrigin?: string): ClubHubQr {
  const code = text.trim();
  if (code.startsWith('{')) return { kind: 'attendance', attendance: parseAttendanceQr(code, now) };

  const invalidLink = 'Mã QR không chứa liên kết ClubHub hợp lệ.';
  if (code.length > 24576) throw new Error(invalidLink);
  // Match the origin and route separately so the parser behaves the same on native and web.
  const link = /^(https:\/\/[^/?#]+)\/(club|activity|checkin)(?:\/([1-9]\d*))?\/?(?:\?([^#]*))?(?:#(.*))?$/.exec(code);
  if (!link) throw new Error(invalidLink);
  const [, origin, route, id, query, fragment] = link;
  const trustedOrigin = /^https:\/\/[\w.-]+(?::\d+)?\/?$/i.test(configuredOrigin || '')
    ? configuredOrigin?.replace(/\/$/, '').toLowerCase() : undefined;
  if (origin.toLowerCase() !== clubHubOrigin && origin.toLowerCase() !== trustedOrigin) throw new Error(invalidLink);
  if (id && !validId(id)) throw new Error(invalidLink);
  if (route === 'club' || route === 'activity') return { kind: route, id };
  if (id) {
    const codes = new URLSearchParams(query).getAll('code');
    if (fragment !== undefined || codes.length !== 1 || !/^[A-Za-z0-9_-]{43}$/.test(codes[0])) throw new Error(invalidLink);
    const flows = new URLSearchParams(query).getAll('flow');
    if (flows.length && (flows.length !== 1 || flows[0] !== 'online')) throw new Error(invalidLink);
    return { kind: flows.length ? 'shared-attendance' : 'personal-attendance', activityId: Number(id), code: codes[0] };
  }

  const activityId = new URLSearchParams(query).get('activityId');
  if (activityId !== null && !validId(activityId)) throw new Error(invalidLink);
  if (!fragment) return { kind: 'checkin', activityId: activityId ?? undefined };

  const payload = new URLSearchParams(fragment).get('qr');
  if (!payload) throw new Error(invalidLink);
  const attendance = parseAttendanceQr(payload, now);
  if (activityId !== null && activityId !== String(attendance.activityId)) throw new Error(invalidLink);
  return { kind: 'attendance', attendance };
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
