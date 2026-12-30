import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { CalendarDays, Gift } from 'lucide-react-native';
import { useApiState } from '@/hooks/useApiState';
import { ApiError, getApiErrorMessage } from '@/services/apiClient';
import { useInfiniteList } from '@/hooks/useInfiniteList';
import AchievementMissionCard from '@/components/activity/AchievementMissionCard';
import MissionActivityLinks from '@/components/activity/MissionActivityLinks';
import { achievementActivities, actOnSchoolQuest, fetchAchievementMissions, fetchRegistrableMissionActivities,
  fetchSchoolQuests, linkedMissionActivities, type Mission, type SchoolQuest, type QuestParticipation } from '@/services/quests';
import ErrorState from '@/components/common/ErrorState';
import EmptyState from '@/components/common/EmptyState';
import RewardPreview from '@/components/common/RewardPreview';
import { fetchQuestRewards } from '@/services/campusRewards';

const labels: Record<string, string> = { JOINED: 'Đang tham gia', READY_TO_COMPLETE: 'Có thể nhận', COMPLETED: 'Đã hoàn thành',
  REQUIRES_REVALIDATION: 'Cần xác minh lại', UNAVAILABLE: 'Chưa tải được tiến độ xác minh' };
const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' });

export default function SchoolQuestPanel({ questId, onClear }: { questId?: string; onClear: () => void }) {
  const { data, loading, error, retry } = useApiState(fetchSchoolQuests);
  const activityFeed = useApiState(fetchRegistrableMissionActivities);
  const rewards = useApiState(fetchQuestRewards);
  const quests = (data?.catalog ?? []).filter((quest) => !questId || quest.id === questId)
    .map((quest) => ({ ...quest, activities: linkedMissionActivities(quest.eligibleActivityIds, activityFeed.data) }))
    .filter((quest) => questId || quest.activities.length);
  const missions = useInfiniteList<Mission>(async (cursor) => {
    if (questId) return { items: [], nextCursor: null };
    const page = Number(cursor ?? 1);
    const result = await fetchAchievementMissions('SCHOOL', page);
    return { items: result.items, nextCursor: result.hasMore ? page + 1 : null };
  }, [questId], { keyOf: (mission) => mission.id, getErrorMessage: getApiErrorMessage });
  const achievements = questId ? [] : missions.items.map((mission) => ({
    mission, activities: achievementActivities(mission, activityFeed.data),
  })).filter(({ mission, activities }) => mission.kind !== 'ATTENDANCE' || activities.length);
  const hasItems = Boolean(achievements.length || quests.length);
  const isLoading = activityFeed.loading || loading || (!questId && missions.loading);
  const loadError = error || activityFeed.error || (!questId && missions.error) || null;
  const refresh = () => {
    retry();
    activityFeed.retry();
    if (!questId) void missions.retry();
  };
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{ questId: string; message: string } | null>(null);
  const lock = useRef(false), pending = useRef<{ fingerprint: string; key: string } | null>(null);
  const act = async (quest: SchoolQuest, participation?: QuestParticipation) => {
    if (lock.current) return;
    lock.current = true; setBusy(quest.id); setActionError(null);
    const fingerprint = `${quest.id}:${participation?.version || 'join'}`;
    if (pending.current?.fingerprint !== fingerprint) pending.current = { fingerprint, key: randomUUID() };
    try { await actOnSchoolQuest(quest, participation, pending.current.key); pending.current = null; retry(); rewards.retry(); }
    catch (issue) {
      setActionError({ questId: quest.id, message: getApiErrorMessage(issue) });
      if (issue instanceof ApiError && issue.status === 409) retry();
    }
    finally { lock.current = false; setBusy(null); }
  };
  return <ScrollView style={styles.scroll} contentContainerStyle={styles.page}>
    {questId ? <View style={styles.toolbar}>
      <Pressable style={styles.refresh} accessibilityRole="button" onPress={onClear}>
        <Text style={styles.link}>Xem tất cả nhiệm vụ</Text>
      </Pressable>
    </View> : null}
    {!hasItems && (isLoading ? <ActivityIndicator /> : loadError ?
      <ErrorState title="Chưa tải được nhiệm vụ" message={loadError} onRetry={refresh} />
      : <EmptyState title={questId ? 'Không tìm thấy nhiệm vụ' : 'Chưa có nhiệm vụ khả dụng.'} />)}
    {hasItems && loadError && <ErrorState compact title="Một số nhiệm vụ chưa tải được" message={loadError} onRetry={refresh} />}
    {achievements.map(({ mission, activities }) => (
      <AchievementMissionCard key={'achievement:' + mission.id} item={mission} activities={activities} />
    ))}
    {data && quests.map((quest) => {
        const participation = data.mine.find((row) => row.questId === quest.id);
        const state = participation?.effectiveStatus || '';
        const deadline = quest.deadline ? Date.parse(`${quest.deadline}T00:00:00+07:00`) : NaN;
        const expired = Number.isFinite(deadline) && data.asOf >= deadline + 86_400_000;
        const actionable = participation ? state === 'READY_TO_COMPLETE' : quest.status === 'published' && !expired && quest.activities.length > 0;
        const closed = !participation && !actionable;
        const badge = expired && state !== 'COMPLETED' && state !== 'READY_TO_COMPLETE' ? 'EXPIRED' : state || (closed ? 'CLOSED' : 'AVAILABLE');
        const status = badge === 'EXPIRED' ? 'Đã hết hạn' : badge === 'CLOSED' ? 'Chưa mở tham gia' : labels[badge] || 'Có thể nhận';
        return <View key={'quest:' + quest.id} style={[styles.card, closed && styles.closedCard]}>
          <View style={styles.meta}>
            {Number.isFinite(deadline) && <View style={styles.date}>
              <CalendarDays size={14} color="#526173" />
              <Text style={styles.secondary}>Hạn {dateFormat.format(deadline)}</Text>
            </View>}
            <Text style={[styles.status, badgeStyles[badge]]}>{status}</Text>
          </View>
          <Text accessibilityRole="header" style={styles.title}>{quest.title}</Text>
          {!!quest.description && <Text style={styles.secondary}>{quest.description}</Text>}
          <View style={styles.rewardPanel}>
            <View style={styles.date}><Gift size={16} color="#B43813" /><Text style={styles.rewardLabel}>Phần thưởng</Text></View>
            {rewards.loading ? <ActivityIndicator color="#B43813" /> : rewards.error
              ? <ErrorState compact title="Chưa tải được phần thưởng" message={rewards.error} onRetry={rewards.retry} />
              : (rewards.data?.get(quest.id.toLowerCase()) ?? []).map((reward) => <View key={reward.id}>
                <Text style={styles.rewardLabel}>{reward.label}</Text>
                <RewardPreview label={reward.label} grants={reward.grants} />
                {reward.owned && <Text style={styles.secondary}>Đã nhận</Text>}
              </View>)}
            {rewards.data && !(rewards.data.get(quest.id.toLowerCase())?.length) && <Text style={styles.secondary}>Chưa công bố phần thưởng.</Text>}
          </View>
          <MissionActivityLinks activities={quest.activities} />
          {actionError?.questId === quest.id && <ErrorState compact title="Chưa thể cập nhật nhiệm vụ" message={actionError.message} />}
          {actionable ? <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => void act(quest, participation)} style={[styles.button, !!busy && styles.disabled]}>
            <Text style={styles.buttonText}>{busy === quest.id ? 'Đang xử lý…' : participation ? 'Xác nhận hoàn thành' : 'Tham gia nhiệm vụ'}</Text>
          </Pressable> : null}
        </View>;
      })}
    {!questId && missions.moreError && <ErrorState compact title="Chưa tải thêm được nhiệm vụ"
      message={missions.moreError} onRetry={missions.retryMore} loading={missions.loadingMore} />}
    {!questId && missions.hasMore && !missions.moreError && (
      <Pressable accessibilityRole="button" style={styles.refresh} disabled={missions.loadingMore}
        onPress={() => void missions.loadMore()}>
        <Text style={styles.link}>{missions.loadingMore ? 'Đang tải…' : 'Tải thêm nhiệm vụ'}</Text>
      </Pressable>
    )}
  </ScrollView>;
}
const badgeStyles = StyleSheet.create({
  JOINED: { color: '#174CAA', backgroundColor: '#E3EFFF' },
  READY_TO_COMPLETE: { color: '#166534', backgroundColor: '#E4F6E9' },
  AVAILABLE: { color: '#166534', backgroundColor: '#E4F6E9' },
  COMPLETED: { color: '#6334A2', backgroundColor: '#EEE5FB' },
  EXPIRED: { color: '#A32424', backgroundColor: '#FDE8E8' },
}) as Record<string, import('react-native').TextStyle>;

const styles = StyleSheet.create({
  rewardPanel: { padding: 12, gap: 7, backgroundColor: '#FFF3E9', borderRadius: 12 },
  rewardLabel: { fontWeight: '800', color: '#13233B' },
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
  link: { color: '#9A3412', flexShrink: 1, fontWeight: '600' },
  button: { padding: 10, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#B64117', borderRadius: 10 },
  buttonText: { color: '#fff', fontWeight: '700' },
  disabled: { backgroundColor: '#64748B' },
});
