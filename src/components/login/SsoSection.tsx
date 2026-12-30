// components/login/SsoSection.tsx
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  domains: string[];
  loading: boolean;
  disabled: boolean;
  available: boolean;
  onPressGoogle: () => void;
};

export default function SsoSection({ domains, loading, disabled, available, onPressGoogle }: Props) {
  return (
    <View style={styles.wrap}>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tiếp tục với Google"
        accessibilityState={{ busy: loading, disabled }}
        style={[styles.google, disabled && styles.googleDisabled]}
        onPress={onPressGoogle}
        disabled={disabled}>
        {loading ? (
          <ActivityIndicator color="#1D4ED8" />
        ) : (
          <>
            <View style={styles.gIcon} aria-hidden>
              <Text style={styles.gText}>G</Text>
            </View>
            <Text style={styles.googleText}>Tiếp tục với Google</Text>
          </>
        )}
      </Pressable>

      <Text style={styles.caption}>
        {available
          ? `Email trường: ${domains.map((domain) => `@${domain}`).join(' · ')}`
          : 'Google chưa được cấu hình. Hãy đăng nhập bằng email.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  caption: { fontSize: 12, lineHeight: 16, color: '#6B7280', textAlign: 'center' },
  google: {
    minHeight: 46,
    paddingVertical: 6,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    backgroundColor: '#EEF3FF',
    borderWidth: 1.5,
    borderColor: '#D6E2FF',
  },
  googleDisabled: { opacity: 0.7 },
  gIcon: {
    minWidth: 25,
    minHeight: 25,
    paddingHorizontal: 4,
    borderRadius: 999,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gText: { fontSize: 16, fontWeight: '800', color: '#4285F4' },
  googleText: { flexShrink: 1, fontSize: 15, fontWeight: '800', color: '#1D4ED8', textAlign: 'center' },
});