import { randomUUID } from 'expo-crypto';
import { Briefcase, Users } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import Card from '@/components/common/Card';
import CardTitle from '@/components/common/CardTitle';
import ErrorState from '@/components/common/ErrorState';
import { useApiState } from '@/hooks/useApiState';
import { apiFetch } from '@/services/apiClient';
import { useErrorNotice } from '@/providers/ErrorNoticeProvider';

interface Assignment {
  id: string; displayName: string; actionName: string; assignmentKind: string; actionRuleId: number;
}
interface Staffing {
  version: number;
  recruitment: null | {
    title: string; description: string; status: string;
    positions: { id: string; assignmentKind: string; actionName: string; capacity: number; filledCount: number; canJoin: boolean; myAssignmentId?: string; myApplication?: { status: string; reason?: string } }[];
  };
  publicAssignments: Assignment[];
  assignments: (Assignment & { canSubmit: boolean; status: string; completions: { id: string; occurrenceLabel: string; status: string }[] })[];
  actions: { id: number; verificationMethod: string }[];
  availableEvidenceResources: { id: string; title: string }[];
}

const statusLabel: Record<string, string> = { OPEN: 'Đang tuyển', CLOSED: 'Đã đóng', PENDING: 'Đang chờ duyệt', APPROVED: 'Đã duyệt', REJECTED: 'Từ chối', VERIFIED: 'Đã xác minh' };
const labels = { occurrenceKey: 'Mã lượt (ví dụ buoi-1)', occurrenceLabel: 'Tên lượt thực hiện', evidence: 'Mô tả công việc và minh chứng' };
const blank = { occurrenceKey: '', occurrenceLabel: '', evidence: '', resourceIds: [] as string[] };
const role = (kind: string) => kind === 'HOST' ? 'Host' : 'Staff';

export default function StaffingTab({ activityId, mode }: { activityId: string; mode: 'recruitment' | 'assignments' }) {
  const showError = useErrorNotice();
  const base = `/api/activities/${encodeURIComponent(activityId)}`;
  const { data, loading, error, retry } = useApiState(() => apiFetch<Staffing>(`${base}/staffing`), [activityId]);
  const [selected, setSelected] = useState<string | null>(null);
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const key = useRef<{ fingerprint: string; value: string } | null>(null);
  const send = async (path: string, payload = {}) => {
    if (lock.current || !data) return;
    const body = { ...payload, expectedVersion: data.version };
    const fingerprint = JSON.stringify([base, path, body]);
    if (key.current?.fingerprint !== fingerprint) key.current = { fingerprint, value: randomUUID() };
    lock.current = true;
    setBusy(true);
    try {
      await apiFetch(`${base}/${path}`, { method: 'POST', body, headers: { 'Idempotency-Key': key.current.value } });
      setSelected(null);
      retry();
      Alert.alert('Đã gửi', 'Yêu cầu đang chờ người có quyền duyệt.');
    } catch (issue) {
      showError('Chưa gửi được đơn ứng tuyển', issue);
      retry();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  if (loading) return <ActivityIndicator color="#F97316" />;
  if (error) return <ErrorState title={mode === 'assignments' ? 'Chưa tải được phân công' : 'Chưa tải được thông tin tuyển nhân sự'}
    message={error} onRetry={retry} />;
  const recruitment = data?.recruitment;
  const assignments = data?.assignments.filter((row) => row.status !== 'REMOVED') ?? [];
  const others = data?.publicAssignments.filter((item) => !assignments.some((row) => row.id === item.id)) ?? [];
  return <Card>
    <CardTitle icon={mode === 'recruitment' ? Users : Briefcase} title={mode === 'recruitment' ? 'Tuyển dụng nhân sự' : 'Phân công hoạt động'} />
    {mode === 'recruitment' ? recruitment ? <>
      <Text style={styles.text}>{recruitment.title} · {statusLabel[recruitment.status] || recruitment.status}</Text>
      {recruitment.description ? <Text style={styles.text}>{recruitment.description}</Text> : null}
      {recruitment.positions.map((item) => <View style={styles.row} key={item.id}>
        <Text style={styles.title}>{item.actionName}</Text>
        <Text style={styles.text}>{role(item.assignmentKind)} · {item.filledCount}/{item.capacity} vị trí</Text>
        {item.myAssignmentId ? <Text style={styles.text}>Bạn đã được phân công</Text> : item.myApplication && <Text style={styles.text}>{statusLabel[item.myApplication.status] || item.myApplication.status}{item.myApplication.reason ? ` · ${item.myApplication.reason}` : ''}</Text>}
        {item.canJoin && <Action title="Gửi đơn ứng tuyển" disabled={busy} onPress={() => void send(`recruitment/positions/${encodeURIComponent(item.id)}/join`)} />}
      </View>)}
    </> : <Text style={styles.text}>Chưa có vị trí tuyển dụng dành cho bạn.</Text> : <>
      {!assignments.length && !others.length && <Text style={styles.text}>Chưa có phân công hiển thị.</Text>}
      {assignments.map((item) => {
        const method = data?.actions.find((action) => action.id === item.actionRuleId)?.verificationMethod;
        return <View style={styles.row} key={item.id}>
          <Text style={styles.title}>{item.actionName}</Text>
          <Text style={styles.text}>{role(item.assignmentKind)} · {item.displayName}</Text>
          {item.completions.map((entry) => <Text style={styles.text} key={entry.id}>{entry.occurrenceLabel} · {statusLabel[entry.status] || entry.status}</Text>)}
          {item.canSubmit && (method === 'ATTENDANCE' || method === 'WORK_REVIEW') && (selected === item.id ? <>
            {(Object.keys(labels) as (keyof typeof labels)[]).map((field) => <TextInput key={field} style={styles.input} accessibilityLabel={labels[field]} placeholder={labels[field]} value={form[field]} onChangeText={(value) => setForm({ ...form, [field]: value })} multiline={field === 'evidence'} maxLength={{ occurrenceKey: 80, occurrenceLabel: 200, evidence: 4000 }[field]} />)}
            {data?.availableEvidenceResources.map((res) => {
              const checked = form.resourceIds.includes(res.id);
              return <Pressable key={res.id} accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={() => setForm({ ...form, resourceIds: checked ? form.resourceIds.filter((id) => id !== res.id) : [...form.resourceIds, res.id].slice(0, 10) })}><Text style={styles.text}>{checked ? '✓' : '○'} {res.title}</Text></Pressable>;
            })}
            <Action title="Gửi minh chứng" disabled={busy || Object.keys(labels).some((field) => !form[field as keyof typeof labels].trim())} onPress={() => void send(`assignments/${encodeURIComponent(item.id)}/${method === 'ATTENDANCE' ? 'attendance-claims' : 'completions'}`, form)} />
          </> : <Action title={method === 'ATTENDANCE' ? 'Đề nghị xác nhận điểm danh' : 'Nộp kết quả'} disabled={busy} onPress={() => { setSelected(item.id); setForm(blank); }} />)}
        </View>;
      })}
      {others.map((item) => <View style={styles.row} key={item.id}><Text style={styles.title}>{item.actionName}</Text><Text style={styles.text}>{role(item.assignmentKind)} · {item.displayName}</Text></View>)}
    </>}
  </Card>;
}

function Action({ title, disabled, onPress }: { title: string; disabled: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" disabled={disabled} style={[styles.button, disabled && styles.disabled]} onPress={onPress}><Text style={styles.buttonText}>{title}</Text></Pressable>;
}

const styles = StyleSheet.create({
  text: { color: '#4B5563', fontSize: 13, lineHeight: 19, marginTop: 6 },
  row: { borderTopWidth: 1, borderTopColor: '#EEF0F5', marginTop: 12, paddingTop: 12, gap: 6 },
  title: { color: '#111827', fontSize: 15, fontWeight: '700' },
  input: { borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, padding: 10, color: '#111827' },
  button: { minHeight: 44, marginTop: 6, borderRadius: 10, backgroundColor: '#C2410C', alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.5 },
  buttonText: { fontWeight: '700', color: '#FFFFFF' },
});
