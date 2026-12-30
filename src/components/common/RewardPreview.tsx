import { Image } from 'expo-image';
import { Heart } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { publicImageUrl } from '@/services/publicMedia';

export type RewardGrant = {
  label: string;
  kind?: string;
  definition?: Record<string, unknown>;
};

export default function RewardPreview({ label, grants = [] }: { label: string; grants?: RewardGrant[] }) {
  const palette = grants.find(({ kind }) => kind === 'COLOR')?.definition;
  const colors = Object.values(palette ?? {}).filter((value): value is string =>
    typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)).slice(0, 6);
  const visual = grants.find(({ kind }) => kind === 'FRAME' || kind === 'SHAPE');
  const asset = publicImageUrl(visual?.definition?.assetUrl);
  if (!colors.length && !asset) return null;
  const [base, soft, accent, ink] = colors;
  return <View style={styles.surface} accessible accessibilityLabel={`Mẫu phần thưởng ${label}`}>
    <View style={[styles.art, { backgroundColor: base ?? '#fff' }]}>
      {colors.length > 0 && <Text style={[styles.brand, { color: ink ?? '#13233B' }]}>FPTU Xperience</Text>}
      {asset ? <Image source={{ uri: asset }} style={styles.image} contentFit="contain" alt="" />
        : <View style={styles.shape}><Heart size={34} color={accent ?? '#B43813'} fill={soft ?? '#FFF0E5'} /></View>}
    </View>
    {colors.length > 0 && <View style={styles.colors}>{colors.map((color, index) => <View
      style={[styles.swatch, { backgroundColor: color }]} key={`${color}:${index}`} />)}</View>}
  </View>;
}

const styles = StyleSheet.create({
  surface: { padding: 8, borderRadius: 12, backgroundColor: '#EEF3F8', marginTop: 6 },
  art: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 76,
    padding: 12, gap: 8, borderRadius: 9 },
  brand: { fontSize: 15, fontWeight: '800', flexShrink: 1 },
  image: { width: 66, height: 58, alignSelf: 'center' },
  shape: { marginRight: 12 },
  colors: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: 8 },
  swatch: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: '#fff' },
});
