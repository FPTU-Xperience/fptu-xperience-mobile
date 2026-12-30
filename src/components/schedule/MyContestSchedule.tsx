import { useRouter } from 'expo-router';
import { ArrowUpRight, Trophy } from 'lucide-react-native';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import Card from '@/components/common/Card';
import ErrorState from '@/components/common/ErrorState';
import { useApiState } from '@/hooks/useApiState';
import { fetchMyContestStandings } from '@/services/contests';

export default function MyContestSchedule({ userId }: { userId: string }) {
  const router = useRouter();
  const { data, error, loading, retry } = useApiState(() => fetchMyContestStandings(userId), [userId]);
  return <ScrollView contentContainerStyle={styles.scroll}>
    <Card>
      <View style={styles.row}><Trophy size={18} color="#B43813" /><Text style={styles.heading}>Cuộc thi đã tham gia</Text></View>
      {loading ? <ActivityIndicator color="#B43813" style={styles.loader} />
        : error || data?.failed ? <ErrorState title="Chưa tải được thứ hạng cuộc thi" message={error ?? 'Một số cuộc thi chưa tải được kết quả.'} onRetry={retry} />
        : !data?.contests.length ? <Text style={styles.copy}>Bạn chưa tham gia cuộc thi nào có bảng xếp hạng.</Text>
        : <Pressable accessibilityRole="button" onPress={retry} style={styles.refresh}><Text style={styles.link}>Cập nhật thứ hạng</Text></Pressable>}
    </Card>
    {data?.contests.map((item) => <Card key={item.id}>
      <Text style={styles.heading}>{item.title}</Text>
      <Text style={styles.copy}>{[item.clubName, item.finalized ? 'Đã chốt kết quả' : 'Kết quả tạm thời'].filter(Boolean).join(' · ')}</Text>
      <Text style={styles.rank}>{item.rank ? `Hạng ${item.rank}` : item.finalized ? 'Không có thứ hạng' : 'Chưa xếp hạng'}
        {item.score !== null ? ` · ${item.score.toLocaleString('vi-VN')} điểm` : ''}</Text>
      <Pressable accessibilityRole="link" accessibilityLabel={`Xem bảng xếp hạng ${item.title}`} style={styles.refresh}
        onPress={() => router.push({ pathname: '/event/[id]', params: { id: item.id, tab: 'contest' } })}>
        <Text style={styles.link}>Bảng xếp hạng</Text><ArrowUpRight size={16} color="#B43813" />
      </Pressable>
    </Card>)}
  </ScrollView>;
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 48 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heading: { flexShrink: 1, fontSize: 17, fontWeight: '800', color: '#13233B' },
  copy: { color: '#465B74', fontSize: 14, marginTop: 8 },
  rank: { fontSize: 16, fontWeight: '800', color: '#13233B', marginTop: 12 },
  refresh: { minHeight: 44, flexDirection: 'row', gap: 5, alignItems: 'center' },
  link: { color: '#B43813', fontWeight: '700' },
  loader: { marginTop: 14 },
});
