// components/event-detail/AssignmentTab.tsx
import { QrCode } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { toQR } from 'toqr';
import Svg, { Path, Rect } from 'react-native-svg';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { attendanceError, issueAttendanceQr, type OpenSession } from '@/services/scan';

import Card from '@/components/common/Card';
import CardTitle from '@/components/common/CardTitle';
import ErrorState from '@/components/common/ErrorState';
import { useErrorNotice } from '@/providers/ErrorNoticeProvider';
import type { ApiState } from '@/hooks/useApiState';
import type { AttendanceInfo } from '@/types/activityDetail';

type Props = {
  activityId: string;
  onReloadSession: () => void;
  sessions: OpenSession[];
  loadingSessions: boolean;
  loadError?: string;
  history?: Pick<ApiState<AttendanceInfo>, 'data' | 'loading' | 'error'>;
};

function formatAttendanceTime(checkedInAtUtc: string | null, date: string): string {
  if (checkedInAtUtc) {
    const value = new Date(checkedInAtUtc);
    if (!Number.isNaN(value.getTime())) {
      return value.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
    }
  }
  return date;
}

function formatAttendanceStatus(status: string): string {
  const normalized = status.trim().toUpperCase();
  if (normalized === 'PRESENT') return 'Đã có mặt';
  if (normalized === 'LATE') return 'Đến muộn';
  if (normalized === 'ABSENT') return 'Vắng mặt';
  return status || 'Đã ghi nhận';
}

export default function AssignmentTab({ activityId, onReloadSession, sessions, loadingSessions, loadError, history }: Props) {
  const showError = useErrorNotice();
  const lock = useRef(false);
  const [busy, setBusy] = useState<number>();
  const router = useRouter();
  const [card, setCard] = useState<Awaited<ReturnType<typeof issueAttendanceQr>>>();
  const qr = useMemo(() => {
    if (!card) return null;
    const cells = toQR(card.link), size = Math.sqrt(cells.length);
    let path = '';
    cells.forEach((dark, i) => { if (dark) path += `M${i % size + 4} ${Math.floor(i / size) + 4}h1v1h-1z`; });
    return { size: size + 8, path };
  }, [card]);
  useEffect(() => {
    if (!card) return;
    const timer = setTimeout(() => setCard(undefined), Math.max(0, card.expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [card]);
  const checkIn = async (session: OpenSession) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(session.id);
    try {
      setCard(await issueAttendanceQr(activityId, session));
    } catch (err) { showError('Chưa tạo được mã điểm danh', attendanceError(err)); }
    finally { lock.current = false; setBusy(undefined); }
  };
  const available = sessions;
  return (
      <Card>
        <CardTitle icon={QrCode} title="Điểm danh" />
        {loadError && <ErrorState compact title="Chưa tải được lịch điểm danh" message={loadError} />}
        {loadingSessions && <Text style={styles.sub}>Đang tải lịch điểm danh…</Text>}
        {!loadingSessions && !loadError && !available.length && <Text style={styles.sub}>Hiện chưa có phiên mở điểm danh cho bạn.</Text>}
        {available.map(session => <View style={styles.attendBox} key={session.id}>
          <Text style={styles.attendCount}>Phiên #{session.id} · {session.mode === 'ONSITE' ? 'Trực tiếp' : 'Trực tuyến'}</Text>
          <Text style={styles.sub}>{session.mode === 'ONSITE' ? 'Ban tổ chức quét QR cá nhân và xác nhận người có mặt.' : 'Người đã đăng ký quét QR do ban tổ chức cung cấp.'}</Text>
          {(session.mode === 'ONSITE' ? session.participant : session.operator) && <Pressable accessibilityRole="button" disabled={busy !== undefined} style={styles.reload} onPress={() => void checkIn(session)}>
            <Text style={styles.reloadText}>{busy === session.id ? 'Đang tạo mã…' : session.mode === 'ONSITE' ? 'Tạo QR cá nhân' : 'Tạo QR cho người tham gia'}</Text>
          </Pressable>}
          {(session.mode === 'ONSITE' ? session.operator : session.participant) && <Pressable accessibilityRole="button" style={styles.reload} onPress={() => router.push('/scan')}><Text style={styles.reloadText}>Quét QR</Text></Pressable>}
          {card?.sessionId === session.id && qr && <View style={{ alignItems: 'center', marginTop: 12 }}>
            <Svg width={224} height={224} viewBox={`0 0 ${qr.size} ${qr.size}`} accessibilityLabel="Mã QR điểm danh"><Rect width={qr.size} height={qr.size} fill="white"/><Path d={qr.path} fill="black"/></Svg>
            <Text style={styles.sub}>Hết hạn lúc {new Date(card.expiresAt).toLocaleTimeString('vi-VN')}</Text>
          </View>}
        </View>)}

        {history && (
          <View style={styles.attendBox}>
            <Text style={styles.attendCount}>Lịch sử điểm danh</Text>
            {history.loading && <Text style={styles.attendText}>Đang tải lịch sử điểm danh…</Text>}
            {history.error && <ErrorState compact title="Chưa tải được lịch sử điểm danh" message={history.error} />}
            {history.data && (
              <Text style={styles.attendText}>{history.data.count > 0
                ? `${history.data.count} lượt điểm danh`
                : 'Bạn chưa có lượt điểm danh trong hoạt động này.'}</Text>
            )}
            {history.data?.items.map((item) => (
              <View key={item.id} style={styles.attendanceRow}>
                <View style={styles.attendanceRowBody}>
                  <Text style={styles.attendanceSession}>
                    {item.sessionId ? `Phiên ${item.sessionId}` : 'Phiên tham gia'}
                  </Text>
                  <Text style={styles.attendanceMeta}>
                    {formatAttendanceTime(item.checkedInAtUtc, item.attendanceDate)}
                  </Text>
                </View>
                <Text style={styles.attendanceStatus}>{formatAttendanceStatus(item.status)}</Text>
              </View>
            ))}
          </View>
        )}
        <Pressable accessibilityRole="button" style={styles.reload} onPress={onReloadSession}>
          <Text style={styles.reloadText}>Tải lại điểm danh</Text>
        </Pressable>
      </Card>
  );
}

const styles = StyleSheet.create({
  inactiveCode: { backgroundColor: '#EDF0F3' },
  inactiveText: { color: '#526171' },
  heading: { fontSize: 18, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 13, lineHeight: 19, color: '#6B7280', marginTop: 6 },
  note: { fontSize: 12, fontStyle: 'italic', color: '#9CA3AF', marginTop: 8, lineHeight: 17 },

  list: { gap: 10, marginTop: 16 },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EEF0F5',
    backgroundColor: '#fff',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 12, fontWeight: '800' },
  personBody: { flex: 1 },
  personName: { fontSize: 14, fontWeight: '800', color: '#111827' },
  personDuty: { fontSize: 12, color: '#6B7280', marginTop: 2, lineHeight: 17 },
  role: { fontWeight: '800', color: '#4B5563' },
  roleHost: { color: '#C2410C' },

  attendBox: {
    marginTop: 14,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EEF0F5',
    backgroundColor: '#FAFAFC',
  },
  attendCount: { fontSize: 12, fontWeight: '800', color: '#111827' },
  attendText: { fontSize: 12, color: '#6B7280', marginTop: 6 },
  attendanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#F9FAFB',
  },
  attendanceRowBody: { flex: 1 },
  attendanceSession: { fontSize: 12, fontWeight: '800', color: '#111827' },
  attendanceMeta: { fontSize: 11, color: '#6B7280', marginTop: 2 },
  attendanceStatus: { fontSize: 11, fontWeight: '700', color: '#15803D' },
  reload: {
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  reloadText: { fontSize: 12, fontWeight: '700', color: '#374151' },

  twoUp: { flexDirection: 'row', gap: 12, marginHorizontal: 16, marginTop: 16 },
  half: { flex: 1, paddingVertical: 22 },
});
