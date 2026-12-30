import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import MissionCard from '@/components/activity/AchievementMissionCard';
import ErrorState from '@/components/common/ErrorState';
import EmptyState from '@/components/common/EmptyState';
import Pagination from '@/components/discover/Pagination';
import { useApiState } from '@/hooks/useApiState';
import { achievementActivities, fetchAchievementMissions, fetchRegistrableMissionActivities } from '@/services/quests';

export default function ClubMissions({ clubId }: { clubId: number }) {
  const [page, setPage] = useState(1);
  const missions = useApiState(() => fetchAchievementMissions('CLUB', page, clubId), [clubId, page]);
  const activities = useApiState(fetchRegistrableMissionActivities);
  const error = missions.error ?? activities.error;
  if (error) return <View style={styles.content}><ErrorState
    title={missions.error ? 'Chưa tải được nhiệm vụ của CLB' : 'Chưa tải được hoạt động liên quan đến nhiệm vụ'}
    message={error} onRetry={() => { missions.retry(); activities.retry(); }} /></View>;
  if (missions.loading || activities.loading) return <ActivityIndicator color="#B43813" style={styles.content} />;
  const rows = (missions.data?.items ?? []).map((mission) => ({
    mission, links: achievementActivities(mission, activities.data),
  })).filter(({ mission, links }) => mission.kind !== 'ATTENDANCE' || links.length > 0);
  return <View style={styles.content}>
    {rows.map(({ mission, links }) => <MissionCard key={mission.id} item={mission} activities={links} />)}
    {!rows.length && <EmptyState title="Chưa có nhiệm vụ khả dụng." />}
    <Pagination page={page} pageCount={page + Number(missions.data?.hasMore === true)} onChange={setPage} />
  </View>;
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
});
