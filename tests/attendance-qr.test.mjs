import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAttendanceQr } from '../src/services/attendanceQr.ts';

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
