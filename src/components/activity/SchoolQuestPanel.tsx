import { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { ArrowUpRight, CalendarDays, RefreshCw } from 'lucide-react-native';
import { useApiState } from '@/hooks/useApiState';
import { getApiErrorMessage } from '@/services/apiClient';
import { fetchActivityDetail } from '@/services/activities';
import { actOnSchoolQuest, fetchSchoolQuests, type SchoolQuest, type QuestParticipation } from '@/services/quests';
import ErrorState from '@/components/common/ErrorState';

const labels: Record<string, string> = { JOINED: 'Đang tham gia', READY_TO_COMPLETE: 'Đủ điều kiện xác nhận', COMPLETED: 'Đã hoàn thành',
  REQUIRES_REVALIDATION: 'Cần xác minh lại', UNAVAILABLE: 'Chưa tải được tiến độ xác minh' };
const pillars: Record<string, string> = { Academic: 'Học thuật', Research: 'Nghiên cứu', Global: 'Hội nhập quốc tế',
  CultureSports: 'Văn hóa & thể thao', Community: 'Cộng đồng', Entrepreneurship: 'Khởi nghiệp' };
const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' });

function QuestActivityLink({ id, index }: { id: number; index: number }) {
  const router = useRouter();
  const { data } = useApiState(() => fetchActivityDetail(String(id)), [id]);
  return <Pressable style={styles.activityLink} accessibilityRole="link" onPress={() => router.push({ pathname: '/event/[id]', params: { id: String(id) } })}>
    <Text style={styles.link}>{data?.title || `Xem hoạt động liên quan ${index + 1}`}</Text>
    <ArrowUpRight size={15} color="#9A3412" />
  </Pressable>;
}

export default function SchoolQuestPanel({ questId, onClear }: { questId?: string; onClear: () => void }) {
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
  return <ScrollView style={styles.scroll} contentContainerStyle={styles.page}>
    <View style={styles.toolbar}>
      {questId && <Pressable style={styles.refresh} accessibilityRole="button" onPress={onClear}><Text style={styles.link}>Xem tất cả nhiệm vụ</Text></Pressable>}
      <Pressable style={styles.refresh} accessibilityRole="button" onPress={retry} disabled={!!busy || loading}>
        <RefreshCw size={15} color="#9A3412" />
        <Text style={styles.link}>Tải lại tiến độ</Text>
      </Pressable>
    </View>
    {loading ? <ActivityIndicator /> : error ? <ErrorState message={error} onRetry={retry} /> : !data || !quests.length ? <Text>Chưa có nhiệm vụ khả dụng.</Text> :
      quests.map((quest) => {
        const participation = data.mine.find((row) => row.questId === quest.id);
        const state = participation?.effectiveStatus || '';
        const deadline = quest.deadline ? Date.parse(`${quest.deadline}T00:00:00+07:00`) : NaN;
        const expired = Number.isFinite(deadline) && data.asOf >= deadline + 86_400_000;
        const actionable = participation ? state === 'READY_TO_COMPLETE' : quest.status === 'published' && !expired;
        const closed = !participation && !actionable;
        const status = closed ? (expired ? 'Đã hết hạn tham gia' : 'Chưa mở tham gia') : participation && (labels[state] || 'Đang tham gia');
        const positive = state === 'COMPLETED' || state === 'READY_TO_COMPLETE';
        return <View key={quest.id} style={[styles.card, closed && styles.closedCard]}>
          {(Number.isFinite(deadline) || status) && <View style={styles.meta}>
            {Number.isFinite(deadline) && <View style={styles.date}>
              <CalendarDays size={14} color="#526173" />
              <Text style={styles.secondary}>Hạn {dateFormat.format(deadline)}</Text>
            </View>}
            {status && <Text style={[styles.status, positive && styles.positive]}>{status}</Text>}
          </View>}
          <Text accessibilityRole="header" style={styles.title}>{quest.title}</Text>
          {!!quest.description && <Text style={styles.secondary}>{quest.description}</Text>}
          {quest.criteria && <Text style={styles.criteria}>Tối thiểu {quest.criteria.minimumVerifiedContributions} đóng góp và {quest.criteria.minimumAllocatedPoints} điểm{pillars[quest.criteria.targetPillar] ? ` · ${pillars[quest.criteria.targetPillar]}` : ''}</Text>}
          {participation && <Text style={styles.secondary}>{participation.verifiedContributionCount} đóng góp đã xác minh</Text>}
          {quest.eligibleActivityIds.map((id, index) => <QuestActivityLink key={id} id={id} index={index} />)}
          {actionable ? <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => void act(quest, participation)} style={[styles.button, !!busy && styles.disabled]}>
            <Text style={styles.buttonText}>{busy === quest.id ? 'Đang xử lý…' : participation ? 'Xác nhận hoàn thành' : 'Tham gia nhiệm vụ'}</Text>
          </Pressable> : null}
        </View>;
      })}
  </ScrollView>;
}
const styles = StyleSheet.create({
  scroll: { flex: 1 },
  page: { padding: 16, paddingTop: 6, paddingBottom: 24, gap: 12, width: '100%', maxWidth: 760, alignSelf: 'center' },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  refresh: { minHeight: 44, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', gap: 7 },
  card: { padding: 15, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#DCE4EF', gap: 8 },
  closedCard: { backgroundColor: '#F7F9FC' },
  title: { color: '#152238', fontSize: 17, lineHeight: 23, fontWeight: '800' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  date: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  secondary: { color: '#526173', fontSize: 13, lineHeight: 19 },
  status: { borderRadius: 20, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: '#E8EEF6', color: '#364861', fontSize: 12, fontWeight: '700' },
  positive: { color: '#166534', backgroundColor: '#E4F6E9' },
  criteria: { color: '#37475D', fontSize: 13, lineHeight: 19, backgroundColor: '#EFF3F8', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 },
  activityLink: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' },
  link: { color: '#9A3412', flexShrink: 1, fontWeight: '600' },
  button: { padding: 10, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#B64117', borderRadius: 10 },
  buttonText: { color: '#fff', fontWeight: '700' },
  disabled: { backgroundColor: '#64748B' },
});
