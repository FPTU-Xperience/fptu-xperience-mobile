import { ArrowUpRight, Trophy } from 'lucide-react-native';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useErrorNotice } from '@/providers/ErrorNoticeProvider';

import Card from '@/components/common/Card';
import CardTitle from '@/components/common/CardTitle';
import { fetchContest, type ActivityContest } from '@/services/contests';
import { publicImageUrl } from '@/services/publicMedia';

export { fetchContest };
export type { ActivityContest };

export default function ContestTab({ contest }: { contest: ActivityContest }) {
  const showError = useErrorNotice();
  const submissionUrl = contest.canSubmitEntry ? publicImageUrl(contest.submissionUrl) : null;
  return (
    <Card>
      <CardTitle icon={Trophy} title="Bảng xếp hạng" />
      <Text style={styles.meta}>{contest.awardedAt ? 'Đã chốt và xử lý trao thưởng' : contest.finalizedAt ? 'Đã chốt thứ hạng' : 'Kết quả tạm thời'}</Text>
      <Text style={styles.meta}>{contest.requiresAttendance === false ? 'Cuộc thi không yêu cầu điểm danh.' : 'Điểm danh xác nhận bạn tham gia cuộc thi.'}</Text>
      <Text style={styles.meta}>Công việc đã xác minh +{contest.verifiedActionPoints ?? 0} · Điểm chấm tối đa {contest.maxJudgePoints ?? 0}
        {contest.requiresAttendance !== false && (contest.attendancePoints ?? 0) > 0 ? ` · Điểm danh +${contest.attendancePoints}` : ''}</Text>
      {submissionUrl && <Pressable accessibilityRole="link" style={styles.submit}
        onPress={() => void Linking.openURL(submissionUrl).catch(() => showError('Chưa mở được trang nộp bài', 'Hãy thử lại.'))}>
        <Text style={styles.name}>Nộp bài thi</Text><ArrowUpRight size={17} color="#B43813" />
      </Pressable>}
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
  submit: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8,
    backgroundColor: '#FFF3E9', borderRadius: 10, paddingHorizontal: 12 },
});
