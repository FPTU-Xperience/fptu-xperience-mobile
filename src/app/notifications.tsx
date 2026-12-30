import { useRouter } from 'expo-router';
import { Bell, ChevronLeft, RefreshCw } from 'lucide-react-native';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

import ErrorState from '@/components/common/ErrorState';
import SegmentedControl from '@/components/common/SegmentedControl';
import { useApiState } from '@/hooks/useApiState';
import { useAuth } from '@/providers/AuthProvider';
import { fetchNotificationInbox, markAllNotificationsRead, markNotificationRead, notificationTarget, openNotification, subscribeInbox } from '@/services/notifications';
import { useErrorNotice } from '@/providers/ErrorNoticeProvider';
import { isPushEnabled, setPushEnabled, supportsPushNotifications } from '@/services/pushNotifications';

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' })
    : 'Chưa rõ thời gian';
}

export default function NotificationsScreen() {
  const showError = useErrorNotice();
  const router = useRouter();
  const { user } = useAuth();
  const { data, loading, error, hasError, retry } = useApiState(fetchNotificationInbox);
  const push = useApiState(() => isPushEnabled(user?.id ?? ''), [user?.id]);
  const lock = useRef(false);
  const pushLock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [savingPush, setSavingPush] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  useEffect(() => subscribeInbox(retry), [retry]);

  const togglePush = async (enabled: boolean) => {
    if (!user || pushLock.current) return;
    pushLock.current = true;
    setSavingPush(true);
    try {
      await setPushEnabled(user.id, enabled);
    } catch (issue) {
      showError('Chưa thể cập nhật cài đặt thông báo', issue);
    } finally {
      push.retry();
      pushLock.current = false;
      setSavingPush(false);
    }
  };

  const notifications = (data?.items ?? []).filter((row) => filter === 'all' || !row.isRead);
  const mark = async (id?: number) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      if (id === undefined) await markAllNotificationsRead();
      else await markNotificationRead(id);
    } catch (issue) {
      showError('Chưa thể đánh dấu thông báo đã đọc', issue);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.header}>
          <Pressable
            style={styles.back}
            onPress={() => router.canGoBack() ? router.back() : router.replace('/explore')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Quay lại">
            <ChevronLeft size={22} color="#374151" />
            <Text style={styles.backText}>Quay lại</Text>
          </Pressable>
          <Text accessibilityRole="header" style={styles.title}>Thông báo</Text>
          <View style={styles.headerSide} />
        </View>
      </SafeAreaView>

      {hasError && error ? (
        <ErrorState title="Chưa tải được thông báo" message={error} onRetry={retry} loading={loading} />
      ) : loading && !data ? (
        <ActivityIndicator color="#F97316" style={styles.loader} />
      ) : (
        <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={retry} tintColor="#B64117" />}>
          {supportsPushNotifications && <View style={styles.pushSetting}>
            <View style={styles.pushCopy}>
              <Text style={styles.cardTitle}>Thông báo đẩy</Text>
              <Text style={styles.message}>Nhận thông báo ClubHub trên thiết bị này.</Text>
            </View>
            <Switch accessibilityLabel="Thông báo đẩy" disabled={savingPush || push.loading}
              value={push.data === true} onValueChange={(enabled) => void togglePush(enabled)}
              trackColor={{ false: '#A8B3C2', true: '#CF774E' }} />
          </View>}
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitle}>
              <Bell size={18} color="#F97316" />
              <Text style={styles.heading}>Thông báo gần đây</Text>
            </View>
            <Pressable onPress={retry} disabled={loading} accessibilityRole="button" accessibilityLabel="Làm mới thông báo">
              <RefreshCw size={17} color={loading ? '#CBD5E1' : '#F97316'} />
            </Pressable>
          </View>
          {!!data?.unreadCount && <Pressable onPress={() => void mark()} disabled={busy || loading} accessibilityRole="button">
            <Text style={styles.action}>Đánh dấu tất cả đã đọc</Text>
          </Pressable>}
          <SegmentedControl options={[{ key: 'all', label: 'Tất cả' }, { key: 'unread', label: 'Chưa đọc' }]}
            selected={filter} onSelect={setFilter} />

          {notifications.length === 0 ? (
            <View style={styles.empty}>
              <Bell size={28} color="#9CA3AF" />
              <Text style={styles.emptyTitle}>{filter === 'unread' ? 'Bạn đã đọc hết thông báo.' : 'Bạn chưa có thông báo.'}</Text>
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
                <View style={styles.footer}>
                  {notificationTarget(notification.targetPath) && (
                    <Pressable accessibilityRole="link" disabled={busy} onPress={async () => {
                      if (!notification.isRead) await mark(notification.id);
                      try { await openNotification(router, notification.targetPath); }
                      catch { showError('Chưa mở được nội dung thông báo', 'Hãy thử lại.'); }
                    }}><Text style={styles.action}>Mở nội dung</Text></Pressable>
                  )}
                  {!notification.isRead && <Pressable accessibilityRole="button" disabled={busy}
                    onPress={() => void mark(notification.id)}><Text style={styles.action}>Đánh dấu đã đọc</Text></Pressable>}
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
  title: { fontSize: 16, fontWeight: '800', color: '#13233B' },
  headerSide: { flex: 1 },
  content: { padding: 16, gap: 12, width: '100%', maxWidth: 760, alignSelf: 'center' },
  pushSetting: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: 1, borderColor: '#E4D8CE', borderRadius: 14, backgroundColor: '#FFF7EF' },
  pushCopy: { flex: 1, gap: 3 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heading: { fontSize: 17, fontWeight: '800', color: '#111827' },
  loader: { marginTop: 40 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 48 },
  emptyTitle: { color: '#6B7280', fontSize: 14 },
  card: { padding: 14, borderRadius: 16, backgroundColor: '#fff', gap: 8, borderWidth: 1, borderColor: '#DCE5EF' },
  unreadCard: { borderLeftWidth: 3, borderLeftColor: '#F97316' },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  cardTitle: { flex: 1, fontSize: 14, fontWeight: '800', color: '#111827' },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#F97316' },
  message: { fontSize: 13, lineHeight: 19, color: '#4B5563' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  date: { fontSize: 11, color: '#9CA3AF' },
  status: { fontSize: 11, color: '#6B7280' },
  action: { color: '#C2410C', fontWeight: '600', paddingVertical: 8 },
});
