import { useRouter } from 'expo-router';
import { ArrowUpRight, Trophy } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import Card from '@/components/common/Card';
import CardTitle from '@/components/common/CardTitle';
import ErrorState from '@/components/common/ErrorState';
import { useApiState } from '@/hooks/useApiState';
import { ApiError, getApiErrorMessage } from '@/services/apiClient';
import { fetchClubContests } from '@/services/contests';

export default function ClubContestList({ clubId }: { clubId: string }) {
  const router = useRouter();
  const result = useApiState(async () => {
    try {
      return await fetchClubContests(clubId);
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) throw new Error('Tài khoản của bạn hiện không có quyền xem các cuộc thi này.');
      if (error instanceof ApiError && error.status === 401) throw new Error('Hãy đăng nhập lại để xem các cuộc thi của CLB.');
      if (error instanceof ApiError && error.status === 404) throw new Error('Danh sách hoạt động công khai của CLB hiện không khả dụng.');
      throw new Error(getApiErrorMessage(error));
    }
  }, [clubId]);
  return <Card>
    <CardTitle icon={Trophy} title="Cuộc thi" />
    {result.loading && <ActivityIndicator color="#B43813" />}
    {result.error && <ErrorState title="Chưa tải được cuộc thi của CLB" message={result.error} onRetry={result.retry} />}
    {result.data?.length === 0 && <Text style={styles.empty}>CLB chưa có cuộc thi công khai.</Text>}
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
  empty: { color: '#526178', fontSize: 13, marginTop: 8 },
});
