import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import MissionCard from '@/components/activity/AchievementMissionCard';
import SchoolQuestPanel from '@/components/activity/SchoolQuestPanel';
import ErrorState from '@/components/common/ErrorState';
import EmptyState from '@/components/common/EmptyState';
import SegmentedControl from '@/components/common/SegmentedControl';
import { useApiState } from '@/hooks/useApiState';
import { achievementActivities, fetchAchievementMissions, fetchRegistrableMissionActivities, type MissionScope } from '@/services/quests';

const filters: { key: MissionScope; label: string }[] = [
  { key: 'SCHOOL', label: 'Cấp trường' },
  { key: 'CLUB', label: 'Cấp CLB' },
];

function ClubMissionList() {
  const [page, setPage] = useState(1);
  const { data, error, loading, retry } = useApiState(() => fetchAchievementMissions('CLUB', page), [page]);

  const activityFeed = useApiState(fetchRegistrableMissionActivities);
  const refresh = () => { retry(); activityFeed.retry(); };
  const failure = error || activityFeed.error;
  const items = (data?.items ?? []).map((item) => ({ item, activities: achievementActivities(item, activityFeed.data) }))
    .filter(({ item, activities }) => item.kind !== 'ATTENDANCE' || activities.length);
  return <FlatList data={items} renderItem={({ item }) => <MissionCard item={item.item} activities={item.activities} />}
    keyExtractor={({ item }) => item.id} contentContainerStyle={styles.content} refreshing={loading || activityFeed.loading} onRefresh={refresh}
    ListHeaderComponent={items.length > 0 && failure ? <ErrorState compact title="Một số nhiệm vụ chưa tải được" message={failure} onRetry={refresh} /> : undefined}
    ListEmptyComponent={loading || activityFeed.loading ? <ActivityIndicator style={styles.indicator} />
      : failure ? <ErrorState title="Chưa tải được nhiệm vụ" message={failure} onRetry={refresh} />
      : <EmptyState title="Chưa có nhiệm vụ khả dụng." />}
    ListFooterComponent={data && (page > 1 || data.hasMore) ? <View style={styles.pager}>
      <Pressable accessibilityRole="button" disabled={page === 1} onPress={() => setPage(page - 1)}>
        <Text style={[styles.link, page === 1 && styles.disabled]}>Trang trước</Text>
      </Pressable>
      <Text style={styles.secondary}>Trang {page}</Text>
      <Pressable accessibilityRole="button" disabled={!data?.hasMore} onPress={() => setPage(page + 1)}>
        <Text style={[styles.link, !data?.hasMore && styles.disabled]}>Trang sau</Text>
      </Pressable>
    </View> : undefined} />;
}

export default function AchievementMissionPanel({ questId, clearQuest }: { questId?: string; clearQuest: () => void }) {
  const [scope, setScope] = useState<MissionScope>('SCHOOL');
  const activeScope = questId ? 'SCHOOL' : scope;
  return <View style={styles.screen}>
    <SegmentedControl options={filters} selected={activeScope} onSelect={(value) => {
      setScope(value);
      if (questId) clearQuest();
    }} />
    {activeScope === 'SCHOOL' ? <SchoolQuestPanel questId={questId} onClear={() => {
      setScope('SCHOOL');
      clearQuest();
    }} /> : <ClubMissionList />}
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  indicator: { marginTop: 20 },
  content: { padding: 16, paddingTop: 6, paddingBottom: 24, gap: 12 },
  secondary: { color: '#4E6173', fontSize: 13, lineHeight: 19 },
  pager: { flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  link: { color: '#9A3412', fontWeight: '600', paddingVertical: 12 },
  disabled: { color: '#64748B' },
});
