import { StyleSheet, Text, View } from 'react-native';
import { CalendarCheck, Clock3, Gift } from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import type { Mission } from '@/services/quests';
import type { ActivityEvent } from '@/types/activity';
import MissionActivityLinks from '@/components/activity/MissionActivityLinks';
import RewardPreview from '@/components/common/RewardPreview';

export default function MissionCard({ item, activities }: { item: Mission; activities: ActivityEvent[] }) {
  const tenure = item.kind === 'TENURE';
  const unit = tenure ? 'tháng' : 'hoạt động';
  const Icon = tenure ? Clock3 : CalendarCheck;
  const scope = item.clubName || item.tenureClubName || item.semesterCode;
  const progress = item.awardedAt ? '#187C59' : '#B54713';
  const track = item.awardedAt ? '#E2F2E9' : '#F4E7DF';
  const status = item.awardedAt ? 'Đã nhận thưởng' : item.needsMembership ? 'Dành cho thành viên' :
    !item.reward.available ? 'Phần thưởng tạm ngưng' : item.current >= item.target ? 'Đang ghi nhận phần thưởng' : 'Đang thực hiện';
  return <View style={styles.card}>
    <View style={styles.main}>
      <View style={styles.copy}>
        <View style={styles.inline}>
          <Icon size={15} color={progress} />
          <Text style={[styles.rule, { color: progress }]}>{tenure ? 'Thâm niên thành viên' : 'Tham gia hoạt động'}</Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>{item.title}</Text>
        {!!scope && <Text style={styles.secondary}>{scope}</Text>}
        {!!item.description && <Text style={styles.secondary}>{item.description}</Text>}
      </View>
      <View style={styles.ring} accessible={false} importantForAccessibility="no-hide-descendants">
        <Svg width={58} height={58} viewBox="0 0 48 48" style={styles.ringSvg}>
          <Circle cx={24} cy={24} r={20} stroke={track} strokeWidth={4} fill="none" />
          {item.percent > 0 && <Circle cx={24} cy={24} r={20} stroke={progress} strokeWidth={4} fill="none"
            strokeDasharray={[Math.PI * 40 * item.percent / 100, Math.PI * 40]}
            transform="rotate(-90 24 24)" />}
        </Svg>
        <Text style={[styles.rule, { color: progress }]}>{item.percent}%</Text>
      </View>
    </View>
    <View style={styles.progressHeading}>
      <Text style={styles.rule}>{item.current} / {item.target} {unit}</Text>
      <Text style={[styles.rule, { color: progress }]}>{status}</Text>
    </View>
    <View accessibilityRole="progressbar" accessibilityLabel={item.title}
      accessibilityValue={{ min: 0, max: item.target, now: item.current }} style={[styles.bar, { backgroundColor: track }]}>
      <View style={[styles.bar, { width: `${item.percent}%`, backgroundColor: progress }]} />
    </View>
    <MissionActivityLinks activities={activities} />
    <View style={[styles.inline, styles.footer]}>
      <Gift size={17} color={progress} />
      <Text style={styles.reward}>{item.reward.label}</Text>
    </View>
    <RewardPreview label={item.reward.label} grants={item.reward.grants} />
  </View>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: '#DCE4ED', borderRadius: 16, backgroundColor: '#FFF', padding: 15, gap: 9 },
  main: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  copy: { flex: 1, gap: 5 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rule: { fontSize: 13, fontWeight: '700', color: '#334B61', flexShrink: 1 },
  title: { fontSize: 17, fontWeight: '800', color: '#172337' },
  secondary: { color: '#4E6173', fontSize: 13, lineHeight: 19 },
  ring: { width: 58, height: 58, justifyContent: 'center', alignItems: 'center' },
  ringSvg: { position: 'absolute', top: 0, left: 0 },
  bar: { height: 7, borderRadius: 8, overflow: 'hidden' },
  progressHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  footer: { borderTopWidth: 1, borderColor: '#DCE4ED', paddingTop: 9, marginTop: 3 },
  reward: { color: '#172337', fontSize: 13, flex: 1 },
});
