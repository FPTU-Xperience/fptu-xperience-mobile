import { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { useApiState } from '@/hooks/useApiState';
import { getApiErrorMessage } from '@/services/apiClient';
import { actOnSchoolQuest, fetchSchoolQuests, type SchoolQuest, type QuestParticipation } from '@/services/quests';
import ErrorState from '@/components/common/ErrorState';

const labels: Record<string, string> = { JOINED: 'Đang tham gia', READY_TO_COMPLETE: 'Đủ điều kiện xác nhận', COMPLETED: 'Đã hoàn thành',
  REQUIRES_REVALIDATION: 'Cần xác minh lại', UNAVAILABLE: 'Chưa tải được tiến độ xác minh' };
export default function SchoolQuestPanel({ questId, onClear }: { questId?: string; onClear: () => void }) {
  const router = useRouter();
  const { data, loading, error, retry } = useApiState(fetchSchoolQuests);
  const quests = data?.catalog.filter((quest) => !questId || quest.id === questId) ?? [];
  const [busy, setBusy] = useState<string | null>(null);
  const lock = useRef(false), pending = useRef<{ fingerprint: string; key: string } | null>(null);
  const act = async (quest: SchoolQuest, participation?: QuestParticipation) => {
    if (lock.current) return;
    lock.current = true; setBusy(quest.id);
    const fingerprint = `${quest.id}:${participation?.version || 'join'}`;
    if (pending.current?.fingerprint !== fingerprint) pending.current = { fingerprint, key: randomUUID() };
    try { await actOnSchoolQuest(quest, participation, pending.current.key); pending.current = null; retry(); }
    catch (issue) { Alert.alert('Chưa thể thực hiện', getApiErrorMessage(issue)); retry(); }
    finally { lock.current = false; setBusy(null); }
  };
  return <ScrollView contentContainerStyle={styles.page}>
    {questId && <Pressable accessibilityRole="button" onPress={onClear}><Text style={styles.link}>Xem tất cả nhiệm vụ</Text></Pressable>}
    <Pressable accessibilityRole="button" onPress={retry} disabled={!!busy}><Text style={styles.link}>Tải lại tiến độ</Text></Pressable>
    {loading ? <ActivityIndicator /> : error ? <ErrorState message={error} onRetry={retry} /> : !data || !quests.length ? <Text>Chưa có nhiệm vụ khả dụng.</Text> :
      quests.map((quest) => {
        const participation = data.mine.find((row) => row.questId === quest.id);
        const state = participation?.effectiveStatus || '';
        const actionable = participation ? state === 'READY_TO_COMPLETE' : quest.status === 'published' && (!quest.deadline || Date.parse(`${quest.deadline}T23:59:59+07:00`) > data.asOf);
        return <View key={quest.id} style={styles.card}>
          <Text style={styles.title}>{quest.title}</Text><Text>{quest.description}</Text>
          <Text>{quest.semesterCode} · {quest.campusCode}</Text>
          {quest.criteria && <Text>Tối thiểu {quest.criteria.minimumVerifiedContributions} đóng góp và {quest.criteria.minimumAllocatedPoints} điểm · {quest.criteria.targetPillar}</Text>}
          {participation && <Text>{labels[state] || state} · {participation.verifiedContributionCount} đóng góp đã xác minh</Text>}
          {quest.eligibleActivityIds.map((id) => <Pressable key={id} onPress={() => router.push({ pathname: '/event/[id]', params: { id: String(id) } })}><Text style={styles.link}>Hoạt động #{id} →</Text></Pressable>)}
          <Pressable disabled={!!busy || !actionable} onPress={() => void act(quest, participation)} style={[styles.button, (!actionable || !!busy) && styles.disabled]}>
            <Text style={styles.buttonText}>{busy === quest.id ? 'Đang xử lý…' : participation ? state === 'READY_TO_COMPLETE' ? 'Xác nhận hoàn thành' : labels[state] || 'Đang tham gia' : 'Tham gia nhiệm vụ'}</Text>
          </Pressable>
        </View>;
      })}
  </ScrollView>;
}
const styles = StyleSheet.create({ page: { padding: 16, paddingBottom: 32, gap: 16 },
  title: { fontSize: 18, lineHeight: 26, fontWeight: '700' },
  card: { padding: 20, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', gap: 12 },
  link: { color: '#C2410C', paddingVertical: 12, minHeight: 44 }, button: { padding: 14, minHeight: 48, justifyContent: 'center', backgroundColor: '#C2410C', borderRadius: 10 },
  buttonText: { color: '#fff', fontWeight: '700' }, disabled: { backgroundColor: '#64748B' } });
