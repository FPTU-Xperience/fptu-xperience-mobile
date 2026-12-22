import { Trophy } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import Card from '@/components/common/Card';
import CardTitle from '@/components/common/CardTitle';
import { apiFetch } from '@/services/apiClient';

export interface ActivityContest {
  activityId: number;
  enabled: boolean;
  finalizedAt?: string | null;
  awardedAt?: string | null;
  attendancePoints?: number;
  verifiedActionPoints?: number;
  maxJudgePoints?: number;
  standings?: { userId: number; displayName: string; rank: number; score: number }[];
  prizes?: { fromRank: number; toRank: number; rewardId: string; label: string | null }[];
}

export function fetchContest(activityId: string) {
  return apiFetch<ActivityContest>(`/api/activities/${encodeURIComponent(activityId)}/contest`);
}

export default function ContestTab({ contest }: { contest: ActivityContest }) {
  return (
    <Card>
      <CardTitle icon={Trophy} title="Bảng xếp hạng" />
      <Text style={styles.meta}>{contest.awardedAt ? 'Đã chốt và xử lý trao thưởng' : contest.finalizedAt ? 'Đã chốt thứ hạng' : 'Kết quả tạm thời'}</Text>
      <Text style={styles.meta}>Điểm danh +{contest.attendancePoints ?? 0} · Công việc đã xác minh +{contest.verifiedActionPoints ?? 0} · Điểm chấm tối đa {contest.maxJudgePoints ?? 0}</Text>
      {!contest.standings?.length && <Text style={styles.meta}>Chưa có kết quả xếp hạng.</Text>}
      {contest.standings?.map((row) => <View key={row.userId} style={styles.row}>
        <Text style={styles.rank}>{row.rank > 0 ? `#${row.rank}` : '—'}</Text>
        <Text style={styles.name}>{row.displayName}</Text>
        <Text style={styles.score}>{row.rank > 0 ? `${row.score} điểm` : 'Chưa có kết quả'}</Text>
      </View>)}
      {contest.prizes?.map((prize) => <Text key={`${prize.rewardId}:${prize.fromRank}`} style={styles.meta}>
        Hạng {prize.fromRank === prize.toRank ? prize.fromRank : `${prize.fromRank}–${prize.toRank}`} · {prize.label || 'Phần thưởng theo hạng'}
      </Text>)}
    </Card>
  );
}

const styles = StyleSheet.create({
  meta: { color: '#4B5563', fontSize: 13, lineHeight: 19, marginTop: 8 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#EEF0F5', paddingVertical: 12 },
  rank: { fontWeight: '800', color: '#C2410C' },
  name: { flex: 1, color: '#111827', fontWeight: '700' },
  score: { color: '#374151', fontWeight: '600' },
});
