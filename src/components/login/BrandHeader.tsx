// components/login/BrandHeader.tsx
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import logo from '@/assets/fptux.png';

export default function BrandHeader() {
  return (
    <View style={styles.wrap}>
      <View style={styles.brandRow}>
        <Image source={logo} style={styles.logo} contentFit="contain" alt="FPTU Xperience" />
        <Text style={styles.brand}>clubhub.</Text>
      </View>
      <Text style={styles.campus}>FPTU TP.HCM</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingTop: 12 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  logo: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { fontSize: 36, fontWeight: '800', color: '#111827', letterSpacing: -0.5 },
  campus: { marginTop: 10, fontSize: 13, fontWeight: '700', color: '#52657A' },
});
