import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ALLOWED_DOMAINS } from '@/constants/auth';
import ErrorState from '@/components/common/ErrorState';
import BrandHeader from '@/components/login/BrandHeader';
import CampusList from '@/components/login/CampusList';
import EmailLoginForm from '@/components/login/EmailLoginForm';
import HelpNote from '@/components/login/HelpNote';
import SsoSection from '@/components/login/SsoSection';
import { useAuth } from '@/providers/AuthProvider';
import { useErrorNotice } from '@/providers/ErrorNoticeProvider';
import { getApiErrorMessage } from '@/services/apiClient';

export default function LoginScreen() {
  const { signIn, signInWithEmail, sessionExpired } = useAuth();
  const showError = useErrorNotice();
  const [pendingMethod, setPendingMethod] = useState<'google' | 'email' | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  // Expo inlines the Google client ID at build time.
  const hasGoogleClientId = Platform.OS !== 'web' && Boolean(process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID?.trim());

  const handleGoogle = async () => {
    if (pendingMethod || !hasGoogleClientId) return;
    setPendingMethod('google');
    try {
      await signIn();
    } catch (e) {
      showError('Chưa thể đăng nhập bằng Google', e);
    } finally {
      setPendingMethod(null);
    }
  };

  const handleEmail = async (email: string, password: string) => {
    if (pendingMethod) return;
    setPendingMethod('email');
    setEmailError(null);
    try {
      await signInWithEmail(email, password);
    } catch (e) {
      setEmailError(getApiErrorMessage(e));
    } finally {
      setPendingMethod(null);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        bounces={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        overScrollMode="never"
        showsVerticalScrollIndicator={false}>
        <View style={styles.column}>
          <BrandHeader />
          {sessionExpired && <ErrorState compact message="Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại." />}
          <EmailLoginForm
            onSubmit={handleEmail}
            loading={pendingMethod === 'email'}
            disabled={pendingMethod !== null}
            error={emailError}
            onClearError={() => setEmailError(null)}
          />
          {hasGoogleClientId && <SsoSection
            domains={ALLOWED_DOMAINS}
            loading={pendingMethod === 'google'}
            disabled={pendingMethod !== null || !hasGoogleClientId}
            available={hasGoogleClientId}
            onPressGoogle={handleGoogle}
          />}
          <View style={styles.footer}>
            <CampusList campuses={['TP. Hồ Chí Minh']} />
            <HelpNote />
            <Text style={styles.terms}>
              Khi đăng nhập, bạn đồng ý với Điều khoản dịch vụ và Chính sách quyền riêng tư.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  column: { width: '100%', maxWidth: 420, gap: 6 },
  footer: { borderTopWidth: 1, borderColor: '#E5E7EB', paddingTop: 4, gap: 3 },
  terms: {
    fontSize: 12,
    lineHeight: 16,
    color: '#6B7280',
    textAlign: 'center',
  },
});
