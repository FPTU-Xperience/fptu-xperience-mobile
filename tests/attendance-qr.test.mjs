import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAttendanceQr, parseClubHubQr } from '../src/services/attendanceQr.ts';

test('mobile accepts the exact ClubHub payload and preserves the server signature', () => {
  const now = Date.parse('2026-12-02T03:00:00Z');
  const payload = { type: 'clubhub-attendance', version: 1, activityId: 1199, sessionId: 3, challenge: 'signed-server-value', expiresAt: new Date(now + 30000).toISOString() };
  assert.deepEqual(parseAttendanceQr(JSON.stringify(payload), now), { activityId: 1199, sessionId: 3, challenge: 'signed-server-value' });
  assert.throws(() => parseAttendanceQr(JSON.stringify(payload), now + 30000), /hết hạn/);
  for (const change of [{ version: 2 }, { activityId: -1 }, { sessionId: 1.2 }, { challenge: '' }, { expiresAt: null }]) {
    assert.throws(() => parseAttendanceQr(JSON.stringify({ ...payload, ...change }), now), /hợp lệ/);
  }
  assert.throws(() => parseAttendanceQr('https://example.invalid'), /không phải/);
  assert.throws(() => parseAttendanceQr('x'.repeat(8193)), /không phải/);
});

const origin = 'https://fptux-clubhub-ui.pages.dev';

test('a personal web QR reaches the mobile preview with its opaque code intact', () => {
  const code = 's'.repeat(41) + '-_';
  assert.deepEqual(parseClubHubQr(`${origin}/checkin/1215?code=${code}`),
    { kind: 'personal-attendance', activityId: 1215, code });
});

test('public QR links resolve to the intended Mobile detail or directory', () => {
  assert.deepEqual(parseClubHubQr(`${origin}/club/20`), { kind: 'club', id: '20' });
  assert.deepEqual(parseClubHubQr(`${origin}/activity/101`), { kind: 'activity', id: '101' });
  assert.equal(parseClubHubQr(`${origin}/club/`).kind, 'club');
  assert.equal(parseClubHubQr(`${origin}/activity`).kind, 'activity');
  assert.equal(parseClubHubQr(`${origin}/checkin`).kind, 'checkin');
  assert.deepEqual(parseClubHubQr(`${origin}/checkin?activityId=101`), { kind: 'checkin', activityId: '101' });
  assert.deepEqual(parseClubHubQr('https://club.example.org/club/20', 0, 'https://club.example.org/'), { kind: 'club', id: '20' });
  const sharedCode = 'a'.repeat(43);
  assert.deepEqual(parseClubHubQr(`${origin}/checkin/1208?code=${sharedCode}&flow=online`), { kind: 'shared-attendance', activityId: 1208, code: sharedCode });
  for (const url of ['https://example.org/club/20', `${origin}/club/0`, `${origin}/activity/9007199254740992`,
    `${origin}/checkin?activityId=abc`, `${origin}/checkin/101`, `${origin}/checkin/101?code=short`, `${origin}/checkin/101?code=${sharedCode}&code=${sharedCode}`, `${origin}/checkin#other=123`]) {
    assert.throws(() => parseClubHubQr(url), /hợp lệ/);
  }
});

test('linked check-in and the original attendance QR carry the same signed challenge', () => {
  const now = Date.parse('2026-12-02T03:00:00Z');
  const payload = JSON.stringify({ type: 'clubhub-attendance', version: 1, activityId: 101, sessionId: 3,
    challenge: 'signed+/=?', expiresAt: new Date(now + 30000).toISOString() });
  const link = `${origin}/checkin?activityId=101#qr=${encodeURIComponent(payload)}`;
  assert.deepEqual(parseClubHubQr(link, now), parseClubHubQr(payload, now));
  assert.throws(() => parseClubHubQr(link, now + 30000), /hết hạn/);
  assert.throws(() => parseClubHubQr(link.replace('activityId=101', 'activityId=103'), now), /hợp lệ/);
});
