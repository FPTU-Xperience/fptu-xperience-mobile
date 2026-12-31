import { Award, CalendarCheck, FolderOpen, Sparkles, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import type { ProfileStat, StatIconKind } from '@/types/profile';

const ICONS: Record<StatIconKind, LucideIcon> = {
  zap: Sparkles,
  star: Award,
  users: FolderOpen,
  check: CalendarCheck,
};

export default function StatGrid({ stats }: { stats: ProfileStat[] }) {
  const { width } = useWindowDimensions();
  const singleColumn = width <= 680;

  return (
    <View style={styles.grid} testID="profile-overview-stats">
      {stats.map((stat) => {
        const Icon = ICONS[stat.iconKind];
        return (
          <View key={stat.id} testID={'profile-stat-' + stat.id}
            style={[styles.card, singleColumn ? styles.full : styles.half]}>
            <Icon size={21} color="#F97316" style={styles.icon} />
            <Text style={styles.label}>{stat.label}</Text>
            <Text style={styles.value}>{stat.value}</Text>
            <Text style={styles.hint}>{stat.hint}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: 16,
    marginTop: 16,
    gap: 12,
  },
  card: {
    position: 'relative',
    flexGrow: 1,
    minWidth: 0,
    minHeight: 132,
    padding: 17,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DFE7F0',
    backgroundColor: '#FFFFFF',
  },
  full: { flexBasis: '100%', width: '100%' },
  half: { flexBasis: '48%' },
  icon: { position: 'absolute', top: 17, right: 17 },
  label: { fontSize: 12, lineHeight: 17, fontWeight: '600', color: '#64748B', paddingRight: 32 },
  value: { fontSize: 25, lineHeight: 32, fontWeight: '800', color: '#243E57', marginTop: 16, marginBottom: 6, flexShrink: 1 },
  hint: { fontSize: 11, lineHeight: 16, color: '#64748B' },
});
