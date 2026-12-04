import { useRouter } from 'expo-router';
import { Gift } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Card from '@/components/common/Card';
import CardTitle from '@/components/common/CardTitle';
import ErrorState from '@/components/common/ErrorState';
import { useApiState } from '@/hooks/useApiState';
import { campusRewardCondition, fetchCampusRewards } from '@/services/campusRewards';

export default function CampusRewardsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(1);
  const { data, loading, error, retry } = useApiState(() => fetchCampusRewards(page), [page]);
  return (
    <ScrollView style={styles.page} contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }}>
      <View style={styles.header}>
        <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace('/explore')}><Text style={styles.link}>← Quay lại</Text></Pressable>
        <Text style={styles.heading}>Phần thưởng cấp trường</Text>
        <Text style={styles.copy}>Hệ thống tự trao quà khi điều kiện được xác minh và còn suất.</Text>
      </View>
      {loading && <ActivityIndicator color="#F97316" />}
      {error && <ErrorState message={error} onRetry={retry} />}
      {data?.items.length === 0 && <Card><Text>Chưa có phần thưởng cấp trường.</Text></Card>}
      {data?.items.map((reward) => (
        <Card key={reward.id}>
          <CardTitle icon={Gift} title={reward.label} />
          <Text style={styles.copy}>{reward.description}</Text>
          <Text style={styles.copy}>{campusRewardCondition(reward)}</Text>
          <Text style={styles.copy}>{reward.owned ? 'Đã được trao' : reward.remaining == null ? 'Tự trao khi đủ điều kiện' : `Còn ${reward.remaining} suất`}</Text>
          {reward.grants.length > 0 && <Text style={styles.copy}>{reward.grants.map((item) => item.label).join(' · ')}</Text>}
          {reward.activityId != null && <Pressable onPress={() => router.push({ pathname: '/event/[id]', params: { id: String(reward.activityId) } })}><Text style={styles.link}>Xem hoạt động →</Text></Pressable>}
          {reward.questId && <Pressable onPress={() => router.push({ pathname: '/quests', params: { questId: reward.questId! } })}><Text style={styles.link}>Xem nhiệm vụ →</Text></Pressable>}
        </Card>
      ))}
      {data && data.totalPages > 1 && <View style={styles.pagination}>
        <Pressable disabled={page <= 1} onPress={() => setPage(page - 1)}><Text style={styles.link}>Trước</Text></Pressable>
        <Text>Trang {page}/{data.totalPages}</Text>
        <Pressable disabled={page >= data.totalPages} onPress={() => setPage(page + 1)}><Text style={styles.link}>Sau</Text></Pressable>
      </View>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F4F5FA' },
  header: { marginHorizontal: 16, marginBottom: 8, gap: 6 },
  heading: { fontSize: 24, fontWeight: '800', color: '#111827' },
  copy: { color: '#4B5563', fontSize: 13, lineHeight: 19, marginTop: 8 },
  link: { color: '#C2410C', fontWeight: '700', paddingVertical: 10 },
  pagination: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 },
});
