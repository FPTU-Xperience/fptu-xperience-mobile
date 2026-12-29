import { useState } from 'react';
import { useRouter } from 'expo-router';
import { ArrowUpRight, CalendarDays, ChevronDown } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ActivityEvent } from '@/types/activity';

const rowHeight = 44;

export default function MissionActivityLinks({ activities }: { activities: ActivityEvent[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  if (!activities.length) return null;

  return <View style={styles.box}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.summary} onPress={() => setOpen(!open)}>
      <CalendarDays size={16} color="#526173" />
      <Text style={styles.title}>Hoạt động liên quan</Text>
      <Text style={styles.count}>{activities.length}</Text>
      <ChevronDown size={16} color="#526173" style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
    </Pressable>
    {open && <ScrollView style={styles.list} nestedScrollEnabled scrollEnabled={activities.length > 4}>
      {activities.map((activity) => (
        <Pressable key={activity.id} style={styles.row} accessibilityRole="link"
          onPress={() => router.push({ pathname: '/event/[id]', params: { id: activity.id } })}>
          <Text style={styles.label} numberOfLines={1}>{activity.title}</Text>
          <ArrowUpRight size={14} color="#526173" />
        </Pressable>
      ))}
    </ScrollView>}
  </View>;
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderColor: '#DCE4ED', borderRadius: 9, overflow: 'hidden' },
  summary: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 9, backgroundColor: '#F1F5F9' },
  title: { flex: 1, color: '#172337', fontWeight: '700' },
  count: { color: '#526173', fontWeight: '600' },
  list: { maxHeight: 4 * rowHeight },
  row: { height: rowHeight, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 9, borderTopWidth: 1, borderColor: '#DCE4ED' },
  label: { flex: 1, color: '#172337' },
});
