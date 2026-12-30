// components/login/BrandHeader.tsx
import { StyleSheet, Text, View } from 'react-native';

export default function BrandHeader() {
  return (
    <View style={styles.brandRow}>
      <View style={styles.logo} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
        <Text style={styles.logoText}>F</Text>
      </View>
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
  logo: {
    minWidth: 38,
    minHeight: 38,
    paddingHorizontal: 8,
    borderRadius: 11,
    backgroundColor: '#F97316',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { color: '#fff', fontSize: 22, fontWeight: '800' },
  brand: { fontSize: 26, lineHeight: 30, fontWeight: '800', color: '#111827', letterSpacing: -0.5 },
});