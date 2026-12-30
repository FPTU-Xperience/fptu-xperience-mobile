// app/login.tsx
import { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ALLOWED_DOMAINS } from '@/constants/auth';
import BrandHeader from '@/components/login/BrandHeader';
import EmailLoginForm from '@/components/login/EmailLoginForm';
import HelpNote from '@/components/login/HelpNote';
import PromoCard from '@/components/login/PromoCard';
import SsoSection from '@/components/login/SsoSection';
import { useAuth } from '@/providers/AuthProvider';

export default function LoginScreen() {
  const { signIn, signInWithEmail, sessionExpired } = useAuth();
  const [loading, setLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  // Google Sign-In đã được build vào APK chưa? (EXPO_PUBLIC_* inline lúc build).
  // Chỉ hiện notice "chưa có Google client ID" khi THẬT SỰ thiếu client ID — tránh
  // cảnh báo sai trong build đã nạp sẵn EXPO_PUBLIC_GOOGLE_CLIENT_ID (qua CI secret).
  const googleAvailable = Platform.OS !== 'web' && Boolean(process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID?.trim());

  const handleGoogle = async () => {
    if (loading) return;
    setLoading(true);
    try {
      // Google Sign-In thật (expo-auth-session) → POST /api/auth/google → lưu SecureStore.
      // Thành công => guard của Stack.Protected tự đưa app vào màn chính.
      await signIn();
    } catch (e) {
      Alert.alert(
        'Đăng nhập thất bại',
        e instanceof Error && e.message ? e.message : 'Vui lòng thử lại sau.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEmail = async (email: string, password: string) => {
    if (emailLoading) return;
    setEmailLoading(true);
    setEmailError(null);
    try {
      // POST /api/auth/email-login → lưu SecureStore. Thành công => guard tự chuyển màn.
      await signInWithEmail(email, password);
    } catch (e) {
      const message = e instanceof Error && e.message ? e.message : 'Vui lòng thử lại sau.';
      setEmailError(message);
      throw e; // để EmailLoginForm hiển thị lỗi ngay trong form
    } finally {
      setEmailLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <BrandHeader />
        <PromoCard />
        {!googleAvailable && sessionExpired && <Text accessibilityRole="alert" style={styles.expired}>
          Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.
        </Text>}
        <EmailLoginForm
          onSubmit={handleEmail}
          loading={emailLoading}
          error={emailError}
          onClearError={() => setEmailError(null)}
        />
        {googleAvailable && <SsoSection
          domains={ALLOWED_DOMAINS}
          loading={loading}
          sessionExpired={sessionExpired}
          onPressGoogle={handleGoogle}
        />}
        <HelpNote />

        <Text style={styles.terms}>
          Bằng việc đăng nhập, bạn đồng ý với{' '}
          <Text style={styles.link}>Điều khoản dịch vụ</Text> và{' '}
          <Text style={styles.link}>Chính sách quyền riêng tư</Text> của FPTU Xperience.
        </Text>

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            <Text style={styles.footerBrand}>clubhub.</Text> — Một phần của hành trình FPTU
            Xperience
          </Text>
        </View>
      </ScrollView>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  content: { paddingHorizontal: 20, paddingBottom: 32, alignSelf: 'center', maxWidth: 540, width: '100%' },
  terms: {
    fontSize: 11.5,
    lineHeight: 18,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 24,
  },
  link: { color: '#F97316', textDecorationLine: 'underline', fontWeight: '600' },
  footer: { alignItems: 'center', marginTop: 20 },
  footerText: { fontSize: 11, color: '#9CA3AF' },
  footerBrand: { fontWeight: '800', color: '#6B7280' },
  expired: { padding: 12, backgroundColor: '#FFF1E6', color: '#9A3412', borderRadius: 12 },
});
