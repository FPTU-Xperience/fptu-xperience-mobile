import { Gift } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import Card from '@/components/common/Card';
import ErrorState from '@/components/common/ErrorState';
import RewardPreview, { type RewardGrant } from '@/components/common/RewardPreview';
import { useApiState } from '@/hooks/useApiState';
import { apiFetch } from '@/services/apiClient';

type Reward = {
  id: string; label: string; description: string;
  grants?: RewardGrant[];
};
type Tenure = { months: number; reward: Reward; eligible: boolean; eligibleAt?: string; receivedAt?: string };

export default function ClubRewardCards({ clubId, activityId }: { clubId: string; activityId?: string }) {
  const result = useApiState(async () => {
    const path = `/api/clubs/${encodeURIComponent(clubId)}/rewards`;
    if (activityId) {
      const { items } = await apiFetch<{ items: Reward[] }>(`${path}/activities/${encodeURIComponent(activityId)}`);
      return items.map((reward) => ({ reward, months: undefined }));
    }
    const { items } = await apiFetch<{ items: Tenure[] }>(`${path}/tenure`);
    return items;
  }, [clubId, activityId]);
  if (result.error) return <ErrorState
    title={activityId ? 'Chưa tải được quà của hoạt động' : 'Chưa tải được quà thâm niên'}
    message={result.error} onRetry={result.retry} />;
  if (activityId && result.data?.length === 0) return null;
  return <Card>
    <Text style={styles.heading}>{activityId ? 'Quà từ CLB' : 'Quà thâm niên'}</Text>
    {result.loading && <ActivityIndicator color="#B43813" />}
    {!result.loading && !result.data?.length && <Text style={styles.copy}>CLB chưa công bố quà thâm niên.</Text>}
    {result.data?.map((item) => {
      const { reward, months } = item;
      const tenure = 'eligible' in item ? item : null;
      return <View key={reward.id} style={styles.item}>
        <View style={styles.label}><Gift size={18} color="#B43813" /><Text style={styles.title}>{reward.label}</Text></View>
        <RewardPreview label={reward.label} grants={reward.grants} />
        {reward.description ? <Text style={styles.copy}>{reward.description}</Text> : null}
        {tenure && <Text style={styles.condition}>{months} tháng · {tenure.receivedAt
          ? 'Đã nhận' : tenure.eligible ? 'Đã đạt mốc, hệ thống tự trao' : 'Tự động nhận khi đủ thâm niên'}</Text>}
      </View>;
    })}
  </Card>;
}

const styles = StyleSheet.create({
  heading: { fontWeight: '800', fontSize: 18, color: '#13233B' },
  item: { marginTop: 12, padding: 14, borderRadius: 12, backgroundColor: '#FFF3E9', gap: 6 },
  label: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  title: { flex: 1, color: '#13233B', fontWeight: '800', fontSize: 15 },
  copy: { fontSize: 14, lineHeight: 20, color: '#465B74', marginTop: 4 },
  condition: { fontSize: 13, fontWeight: '700', color: '#9A3412' },
});
