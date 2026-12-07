// app/_layout.tsx
import { Stack, router } from 'expo-router';
import * as Linking from 'expo-linking';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import {
  captureInitialPublicDeepLink,
  capturePublicDeepLink,
  takePendingRoute,
} from '@/services/deepLink';

// Giữ splash screen cho tới khi biết người dùng đã đăng nhập hay chưa
SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { status } = useAuth();
  const isAuthenticated = status === 'authenticated';

  useEffect(() => {
    if (status !== 'loading') SplashScreen.hideAsync();
  }, [status]);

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

  if (status === 'loading') return null;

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
      <RootNavigator />
    </AuthProvider>
  );
}
