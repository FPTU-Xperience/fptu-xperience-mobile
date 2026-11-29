import { useRouter } from 'expo-router';
import { Bell, ChevronLeft, RefreshCw } from 'lucide-react-native';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import ErrorState from '@/components/common/ErrorState';
import { useApiState } from '@/hooks/useApiState';
import { fetchNotifications } from '@/services/notifications';
import type { Notification } from '@/types/api';

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' })
    : 'Chưa rõ thời gian';
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { data, loading, error, hasError, retry } = useApiState<Notification[]>(
    () => fetchNotifications(false),
    [],
  );

  const notifications = data ?? [];

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.header}>
          <Pressable
            style={styles.back}
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Quay lại">
            <ChevronLeft size={22} color="#374151" />
            <Text style={styles.backText}>Quay lại</Text>
          </Pressable>
          <Text style={styles.title}>THÔNG BÁO</Text>
          <View style={styles.headerSide} />
        </View>
      </SafeAreaView>

      {hasError && error ? (
        <ErrorState message={error} onRetry={retry} loading={loading} />
      ) : loading && !data ? (
        <ActivityIndicator color="#F97316" style={styles.loader} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitle}>
              <Bell size={18} color="#F97316" />
              <Text style={styles.heading}>Thông báo gần đây</Text>
            </View>
            <Pressable onPress={retry} disabled={loading} accessibilityRole="button" accessibilityLabel="Làm mới thông báo">
              <RefreshCw size={17} color={loading ? '#CBD5E1' : '#F97316'} />
            </Pressable>
          </View>

          {notifications.length === 0 ? (
            <View style={styles.empty}>
              <Bell size={28} color="#9CA3AF" />
              <Text style={styles.emptyTitle}>Bạn chưa có thông báo mới.</Text>
            </View>
          ) : (
            notifications.map((notification) => (
              <View key={notification.id} style={[styles.card, !notification.isRead && styles.unreadCard]}>
                <View style={styles.cardHeading}>
                  <Text style={styles.cardTitle}>{notification.title}</Text>
                  {!notification.isRead && <View style={styles.unreadDot} />}
                </View>
                <Text style={styles.message}>{notification.message}</Text>
                <View style={styles.footer}>
                  <Text style={styles.date}>{formatDate(notification.createdAtUtc)}</Text>
                  <Text style={styles.status}>{notification.isRead ? 'Đã đọc' : 'Chưa đọc'}</Text>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F9FAFB' },
  safe: { backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
  },
  back: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2 },
  backText: { fontSize: 13, fontWeight: '600', color: '#374151' },
  title: { fontSize: 12, fontWeight: '800', color: '#6B7280', letterSpacing: 1 },
  headerSide: { flex: 1 },
  content: { padding: 16, gap: 12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heading: { fontSize: 17, fontWeight: '800', color: '#111827' },
  loader: { marginTop: 40 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 48 },
  emptyTitle: { color: '#6B7280', fontSize: 14 },
  card: { padding: 14, borderRadius: 16, backgroundColor: '#fff', gap: 8 },
  unreadCard: { borderLeftWidth: 3, borderLeftColor: '#F97316' },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  cardTitle: { flex: 1, fontSize: 14, fontWeight: '800', color: '#111827' },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#F97316' },
  message: { fontSize: 13, lineHeight: 19, color: '#4B5563' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  date: { fontSize: 11, color: '#9CA3AF' },
  status: { fontSize: 11, color: '#6B7280' },
});
