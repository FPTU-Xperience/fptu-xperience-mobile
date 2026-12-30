// components/profile/ClubsCard.tsx
import { ChevronDown, ChevronUp, Code2, Users } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import Card from '@/components/common/Card';
import CardTitle from '@/components/common/CardTitle';
import type { ProfileClub } from '@/types/profile';

type Props = { clubs: ProfileClub[]; onPressClub: (club: ProfileClub) => void; unavailable?: boolean; onRetry?: () => void };

export default function ClubsCard({ clubs, onPressClub, unavailable, onRetry }: Props) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? clubs : clubs.slice(0, 5);
  return (
    <Card>
      <CardTitle
        icon={Users}
        title="Câu lạc bộ đồng hành"
        right={<Text style={styles.count}>{clubs.length} tổ chức</Text>}
      />

      <View style={styles.list}>
        {unavailable ? <Text role="alert" style={styles.empty}>Chưa tải được danh sách câu lạc bộ.</Text> : !clubs.length ? <Text style={styles.empty}>Bạn chưa tham gia câu lạc bộ nào.</Text> : null}
        {visible.map((c) => (
          <Pressable key={c.id} style={styles.item} accessibilityRole="button"
            accessibilityLabel={`Xem chi tiết ${c.name}`} onPress={() => onPressClub(c)}>
            <View style={styles.logo}>
              <Code2 size={20} color="#374151" />
            </View>
            <View style={styles.body}>
              <Text style={styles.name} numberOfLines={1}>
                {c.name}
              </Text>
              <Text style={styles.field} numberOfLines={1}>
                {c.field}
              </Text>
            </View>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{c.badge}</Text>
            </View>
          </Pressable>
        ))}
      </View>
      {unavailable && onRetry ? <Pressable accessibilityRole="button" onPress={onRetry} style={styles.toggle}><Text style={styles.toggleText}>Thử lại</Text></Pressable> : null}
      {clubs.length > 5 && <Pressable accessibilityRole="button" accessibilityState={{ expanded }} aria-expanded={expanded} onPress={() => setExpanded(value => !value)} style={styles.toggle}>
        <Text style={styles.toggleText}>{expanded ? 'Thu gọn' : `Xem thêm ${clubs.length - 5} câu lạc bộ`}</Text>{expanded ? <ChevronUp size={16} color="#B14C1C" /> : <ChevronDown size={16} color="#B14C1C" />}
      </Pressable>}
    </Card>
  );
}

const styles = StyleSheet.create({
  empty: { fontSize: 13, color: '#6B8195', lineHeight: 20 },
  toggle: { minHeight: 44, marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 11, backgroundColor: '#FFF2E7' },
  toggleText: { fontSize: 12, fontWeight: '700', color: '#B14C1C' },
  count: { fontSize: 11, fontWeight: '700', color: '#F97316' },
  list: { gap: 10, marginTop: 14 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#EEF3FB',
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1 },
  name: { fontSize: 14, fontWeight: '800', color: '#111827' },
  field: { fontSize: 11, color: '#6B7280', marginTop: 2 },
  badge: {
    maxWidth: 110,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#FFE4D6',
  },
  badgeText: { fontSize: 9, fontWeight: '800', color: '#C2410C' },
});
