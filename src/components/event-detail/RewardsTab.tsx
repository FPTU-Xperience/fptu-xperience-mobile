import { useRouter } from 'expo-router';
import { Gift } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import Card from '@/components/common/Card';
import CardTitle from '@/components/common/CardTitle';
import ErrorState from '@/components/common/ErrorState';
import ClubRewardCards from '@/components/common/ClubRewardCards';
import RewardPreview from '@/components/common/RewardPreview';
import { useApiState, type ApiState } from '@/hooks/useApiState';
import { campusRewardCondition, fetchActivityCampusRewards } from '@/services/campusRewards';
import type { ActivityDetail } from '@/types/activityDetail';
import type { ActivityContest } from './ContestTab';

export default function RewardsTab({ activity, contest }: { activity: ActivityDetail; contest: ApiState<ActivityContest | null> }) {
  const router = useRouter();
  const { data, loading, error, retry } = useApiState(
    () => fetchActivityCampusRewards(activity),
    [activity.id, activity.clubId, activity.semesterId, activity.sourceStatus, activity.organizerCampusCode, activity.discoveryTags],
  );
  const rewards = (data?.rewards ?? []).filter((reward) => reward.condition !== 'CONTEST_RANK' || contest.data?.enabled !== false);
  const prizes = activity.clubId > 0 && contest.data?.enabled ? contest.data.prizes ?? [] : [];
  return (
    <>
      <Card>
        <CardTitle icon={Gift} title="Phần thưởng của hoạt động" />
        {(rewards.length > 0 || prizes.length > 0) && <Text style={styles.copy}>Hệ thống tự trao quà khi bạn đạt điều kiện.</Text>}
        {loading && <ActivityIndicator color="#F97316" />}
        {error && <ErrorState compact title="Chưa tải được phần thưởng" message={error} onRetry={retry} />}
        {data?.questUnavailable && <ErrorState compact title="Chưa tải được phần thưởng nhiệm vụ" message="Hãy thử tải lại phần thưởng." onRetry={retry} />}
        {data?.tagUnavailable && <ErrorState compact title="Chưa tải được quà theo thẻ hoạt động" message="Hãy thử tải lại phần thưởng." onRetry={retry} />}
        {contest.error && <ErrorState compact title="Chưa tải được quà theo thứ hạng" message={contest.error} onRetry={contest.retry} />}
        {activity.clubId === 0 && data && !data.questUnavailable && !data.tagUnavailable && !contest.loading && !contest.error && !rewards.length && !prizes.length &&
          <Text style={styles.copy}>Hoạt động này chưa công bố phần thưởng.</Text>}
      </Card>
      {activity.clubId > 0 && <ClubRewardCards clubId={String(activity.clubId)} activityId={activity.id} />}
      {rewards.map((reward) => (
        <Card key={reward.id}>
          <CardTitle icon={Gift} title={reward.label} />
          <RewardPreview label={reward.label} grants={reward.grants} />
          {!!reward.description && <Text style={styles.copy}>{reward.description}</Text>}
          <Text style={styles.condition}>{campusRewardCondition(reward)}</Text>
          {reward.owned ? <Text style={styles.copy}>Đã nhận</Text> : reward.remaining != null &&
            <Text style={styles.copy}>{reward.remaining > 0 ? `Còn ${reward.remaining} suất` : 'Đã hết số lượng'}</Text>}
          {reward.grants.length > 0 && <Text style={styles.copy}>{reward.grants.map((item) => item.label).join(' · ')}</Text>}
          {reward.questId && <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/activity', params: { view: 'quests', questId: reward.questId ?? '' } })}>
            <Text style={styles.link}>Xem nhiệm vụ</Text>
          </Pressable>}
        </Card>
      ))}
      {prizes.map((prize) => (
        <Card key={`${prize.rewardId}:${prize.fromRank}:${prize.toRank}`}>
          <CardTitle icon={Gift} title={prize.label || 'Quà cuộc thi của CLB'} />
          <Text style={styles.condition}>Đạt hạng {prize.fromRank === prize.toRank ? prize.fromRank : `${prize.fromRank}–${prize.toRank}`}</Text>
          <Text style={styles.copy}>Trao sau khi cuộc thi chốt kết quả.</Text>
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  copy: { color: '#4B5563', fontSize: 14, lineHeight: 21, marginTop: 8 },
  condition: { color: '#9A3412', fontSize: 14, lineHeight: 21, fontWeight: '700', marginTop: 10 },
  link: { color: '#C2410C', fontWeight: '700', paddingVertical: 12 },
});
