// app/_layout.tsx
import { Stack, router, useRootNavigationState } from 'expo-router';
import * as Linking from 'expo-linking';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { ErrorNoticeProvider } from '@/providers/ErrorNoticeProvider';
import ErrorState from '@/components/common/ErrorState';
import { getNotification, markNotificationRead, openNotification } from '@/services/notifications';
import { listenToPush } from '@/services/pushNotifications';
import {
  captureInitialPublicDeepLink,
  capturePublicDeepLink,
  takePendingRoute,
} from '@/services/deepLink';

// Giữ splash screen cho tới khi biết người dùng đã đăng nhập hay chưa
SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { status, user, restoreError, retryRestore } = useAuth();
  const navigationKey = useRootNavigationState()?.key;
  const userId = user?.id;
  const isAuthenticated = status === 'authenticated';

  useEffect(() => {
    if (status !== 'loading' || restoreError) void SplashScreen.hideAsync();
  }, [status, restoreError]);

  useEffect(() => {
    let active = true;
    captureInitialPublicDeepLink().then(() => {
      if (active && status === 'authenticated') {
        const route = takePendingRoute();
        if (route) router.replace(route);
      }
    });
    return () => { active = false; };
    // Capture the launch URL once; auth changes are handled by the next effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (status !== 'authenticated') return;
    const route = takePendingRoute();
    if (route) router.replace(route);
  }, [status]);

  useEffect(() => {
    const subscription = Linking.addEventListener('url', ({ url }) => {
      capturePublicDeepLink(url);
      if (status === 'authenticated') {
        const route = takePendingRoute();
        if (route) router.replace(route);
      }
    });
    return () => subscription.remove();
  }, [status]);

  useEffect(() => {
    if (!navigationKey || !isAuthenticated || !userId) return;
    let active = true;
    const stop = listenToPush(userId, (id) => {
      void getNotification(id).then((notification) => {
        if (!active) return;
        openNotification(router, notification.targetPath, false);
        void markNotificationRead(id).catch(() => {});
      }, () => { if (active) router.navigate('/notifications'); });
    });
    return () => { active = false; stop(); };
  }, [navigationKey, isAuthenticated, userId]);

  if (status === 'loading') return restoreError ? (
    <View style={styles.restore}>
      <ErrorState title="Chưa khôi phục được phiên đăng nhập" message={restoreError} onRetry={retryRestore} />
    </View>
  ) : null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Luôn tồn tại, đặt đầu tiên: khi guard đổi, navigator sẽ về "/" rồi index chuyển tiếp */}
      <Stack.Screen name="index" />

      {/* Chỉ truy cập được khi đã đăng nhập */}
      <Stack.Protected guard={isAuthenticated}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="profile/edit" />
        <Stack.Screen name="event/[id]" />
        <Stack.Screen name="activity/[id]" />
        <Stack.Screen name="quests" />
        <Stack.Screen name="experience" />
        <Stack.Screen name="club/[id]" />
        <Stack.Screen name="notifications" />
      </Stack.Protected>

      {/* Chỉ hiện khi chưa đăng nhập hoặc phiên hết hạn */}
      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <ErrorNoticeProvider><RootNavigator /></ErrorNoticeProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  restore: { flex: 1, padding: 20, justifyContent: 'center', backgroundColor: '#F6F8FA' },
});
