// components/my-clubs/MyClubsTopBar.tsx
import { useRouter } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function MyClubsTopBar() {
  const router = useRouter();

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.row}>
        <View style={styles.side} />

        <Text style={styles.title}>CLUBHUB FPTU</Text>

        <View style={[styles.side, styles.right]}>
          <Pressable
            style={styles.notification}
            onPress={() => router.navigate('/notifications' as never)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Mở thông báo">
            <Bell size={20} color="#374151" />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: '#fff' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2 },
  right: { justifyContent: 'flex-end' },
  notification: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 12, fontWeight: '800', color: '#6B7280', letterSpacing: 1 },
});