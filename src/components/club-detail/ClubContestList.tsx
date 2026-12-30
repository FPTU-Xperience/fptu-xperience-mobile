import { useRouter } from 'expo-router';
import { ArrowUpRight, Trophy } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import Card from '@/components/common/Card';
import CardTitle from '@/components/common/CardTitle';
import ErrorState from '@/components/common/ErrorState';
import { useApiState } from '@/hooks/useApiState';
import { apiFetch, toQuery } from '@/services/apiClient';
import type { StudentActivityItem, StudentActivityPage } from '@/types/api';

export default function ClubContestList({ clubId }: { clubId: string }) {
  const router = useRouter();
  const result = useApiState(async () => {
    const rows: StudentActivityItem[] = [];
    for (let page = 1; ; page++) {
      const response = await apiFetch<StudentActivityPage>(`/api/v2/activities/contests${toQuery({ clubId, page, pageSize: 100 })}`);
      if (!Array.isArray(response.items) || response.page !== page || !Number.isSafeInteger(response.totalPages)
        || response.totalPages < 0 || response.totalPages > 1000) throw new Error('Không tải được danh sách cuộc thi.');
      rows.push(...response.items.filter((row) => String(row.clubId) === clubId && !row.isInternal));
      if (page >= response.totalPages) return rows;
    }
  }, [clubId]);
  if (result.error) return <ErrorState message={result.error} onRetry={result.retry} />;
  if (!result.loading && !result.data?.length) return null;
  return <Card>
    <CardTitle icon={Trophy} title="Cuộc thi" />
    {result.loading && <ActivityIndicator color="#B43813" />}
    {result.data?.map((item) => <Pressable key={item.id} accessibilityRole="link"
      onPress={() => router.push({ pathname: '/event/[id]', params: { id: String(item.id), tab: 'contest' } })}
      style={styles.row}>
      <Text style={styles.label}>{item.title}</Text><ArrowUpRight size={16} color="#B43813" />
    </Pressable>)}
  </Card>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 10, marginTop: 8,
    gap: 8, backgroundColor: '#EEF3F8', borderRadius: 10 },
  label: { flex: 1, color: '#13233B', fontWeight: '700' },
});
