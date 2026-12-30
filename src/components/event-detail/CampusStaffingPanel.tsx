import { randomUUID } from 'expo-crypto';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import Card from '@/components/common/Card';
import ErrorState from '@/components/common/ErrorState';
import { useApiState } from '@/hooks/useApiState';
import { apiFetch, getApiErrorMessage } from '@/services/apiClient';

type Role = 'HOST' | 'STAFF';
type ApplicationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
type CampusStaffing = {
  title: string | null;
  description: string | null;
  status: string;
  canApply: boolean;
  positions: { id: string; title: string; role: Role; responsibility: string; capacity: number; filled: number }[];
  applications: { positionId: string; status: ApplicationStatus; decisionNote?: string | null }[];
  duties: { id: string; role: Role; responsibility: string; confirmedAtUtc?: string | null }[];
};

const roles: Record<Role, string> = { HOST: 'Chủ trì', STAFF: 'Hỗ trợ' };
const statuses: Record<ApplicationStatus, string> = { PENDING: 'Đang chờ xét', APPROVED: 'Đã duyệt', REJECTED: 'Từ chối' };
const endpoint = (id: string) => `/api/activities/campus/${encodeURIComponent(id)}/recruitment`;

export function useCampusStaffing(activityId: string | undefined) {
  return useApiState(() => activityId ? apiFetch<CampusStaffing>(endpoint(activityId)) : Promise.resolve(null), [activityId]);
}

export default function CampusStaffingPanel({ activityId, mode, staffing }: {
  activityId: string;
  mode: 'recruitment' | 'assignments';
  staffing: ReturnType<typeof useCampusStaffing>;
}) {
  const { data, loading, error, retry } = staffing;
  const request = useRef<{ positionId: string; key: string } | null>(null);
  const inFlight = useRef(false);
  const [pending, setPending] = useState<string | null>(null);
  const [issue, setIssue] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<string[]>([]);
  const apply = async (positionId: string) => {
    if (inFlight.current) return;
    if (request.current?.positionId !== positionId) request.current = { positionId, key: randomUUID() };
    const key = request.current.key;
    inFlight.current = true;
    setIssue(null);
    setPending(positionId);
    try {
      await apiFetch(`${endpoint(activityId)}/positions/${encodeURIComponent(positionId)}/join`, {
        method: 'POST', body: {}, headers: { 'Idempotency-Key': key },
      });
      request.current = null;
      setSubmitted((rows) => [...rows, positionId]);
      retry();
    } catch (problem) {
      setIssue(getApiErrorMessage(problem));
      retry();
    } finally {
      inFlight.current = false;
      setPending(null);
    }
  };

  if (error) return <ErrorState title={mode === 'assignments' ? 'Chưa tải được phân công' : 'Chưa tải được thông tin tuyển nhân sự'}
    message={error} onRetry={retry} loading={loading} />;
  if (loading || !data) return <ActivityIndicator color="#C2410C" style={styles.loader} />;
  if (mode === 'assignments') return <Card>
    <Text style={styles.heading}>Phân công của tôi</Text>
    {data.duties.length ? data.duties.map((row) => <View key={row.id} style={styles.row}>
      <Text style={styles.title}>{roles[row.role]}</Text>
      <Text style={styles.copy}>{row.responsibility}</Text>
      <Text style={styles.status}>{row.confirmedAtUtc ? 'Đã xác nhận hoàn thành' : 'Đã phân công'}</Text>
    </View>) : <Text style={styles.copy}>Bạn chưa được phân công trong hoạt động này.</Text>}
  </Card>;

  return <Card>
    <Text style={styles.heading}>{data.title || 'Tuyển nhân sự'}</Text>
    {data.description ? <Text style={styles.copy}>{data.description}</Text> : null}
    {data.status === 'CLOSED' ? <Text style={styles.copy}>Đợt tuyển đã đóng.</Text> : null}
    {issue && <ErrorState compact title="Chưa gửi được đơn ứng tuyển" message={issue} />}
    {!data.positions.length && <Text style={styles.copy}>Chưa có vị trí đang tuyển.</Text>}
    {data.positions.map((position) => {
      const application = data.applications.find((row) => row.positionId === position.id);
      const status = application?.status ?? (submitted.includes(position.id) ? 'PENDING' : null);
      const remaining = Math.max(0, position.capacity - position.filled);
      return <View key={position.id} style={styles.row}>
        <Text style={styles.title}>{position.title}</Text>
        <Text style={styles.copy}>{roles[position.role]} · {remaining ? `Còn ${remaining} chỗ` : 'Đã tuyển đủ'}</Text>
        {position.responsibility ? <Text style={styles.copy}>{position.responsibility}</Text> : null}
        {status && <Text accessibilityLiveRegion="polite" style={[styles.status, status === 'REJECTED' && styles.error]}>{statuses[status]}</Text>}
        {application?.decisionNote ? <Text style={styles.copy}>{application.decisionNote}</Text> : null}
        {data.canApply && !status && remaining > 0 && <Pressable accessibilityRole="button"
          disabled={pending !== null} onPress={() => void apply(position.id)} style={styles.action}>
          <Text style={styles.actionText}>{pending === position.id ? 'Đang gửi…' : 'Ứng tuyển'}</Text>
        </Pressable>}
      </View>;
    })}
  </Card>;
}

const styles = StyleSheet.create({
  loader: { marginTop: 20 },
  heading: { fontSize: 18, fontWeight: '800', color: '#13233B' },
  row: { padding: 14, gap: 6, borderRadius: 12, marginTop: 12, backgroundColor: '#F3F6FA' },
  title: { fontSize: 15, fontWeight: '800', color: '#13233B' },
  copy: { fontSize: 14, lineHeight: 20, color: '#465B74', marginTop: 4 },
  status: { fontSize: 13, fontWeight: '700', color: '#166534', marginTop: 5 },
  error: { color: '#B91C1C', marginTop: 8 },
  action: { alignSelf: 'flex-start', backgroundColor: '#B43813', minHeight: 44, borderRadius: 11,
    justifyContent: 'center', paddingHorizontal: 16, marginTop: 6 },
  actionText: { color: '#fff', fontWeight: '800' },
});
