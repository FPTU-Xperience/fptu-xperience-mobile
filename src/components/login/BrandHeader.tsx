// components/login/BrandHeader.tsx
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import logo from '@/assets/fptux.png';

export default function BrandHeader() {
  return (
    <View style={styles.brandRow}>
      <Image source={logo} style={styles.logo} contentFit="contain" alt="FPTU Xperience" />
      <View style={styles.wordmark}>
        <Text accessibilityRole="header" style={styles.brand}>clubhub.</Text>
        <Text style={styles.portalText}>FPTU Xperience</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  portalText: { fontSize: 12, fontWeight: '600', color: '#6B7280' },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  wordmark: { flexShrink: 1 },
  logo: { width: 38, height: 38 },
  brand: { fontSize: 26, lineHeight: 30, fontWeight: '800', color: '#111827', letterSpacing: -0.5 },
});
