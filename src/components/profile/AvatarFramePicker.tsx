import { Check } from 'lucide-react-native';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AvatarFrameOverlay from '@/components/profile/AvatarFrameOverlay';
import { availableAvatarFrames } from '@/components/profile/avatarFrames';
import type { CosmeticInventoryPage } from '@/types/api';

type Props = {
  inventory: CosmeticInventoryPage | null;
  equipped: string;
  disabled?: boolean;
  onSelect: (frameId: string) => void;
  onOpenRewards?: () => void;
  avatarUrl: string | null;
  initials: string;
};

export default function AvatarFramePicker({ inventory, equipped, disabled, onSelect, onOpenRewards, avatarUrl, initials }: Props) {
  return (
    <View>
      <Text style={styles.heading}>Chọn khung ảnh cá nhân</Text>
      <View style={styles.grid}>
        {availableAvatarFrames(inventory).map((frame) => (
          <Pressable key={frame.id} accessibilityRole="button" accessibilityState={{ selected: frame.id === equipped }}
            disabled={disabled} onPress={() => onSelect(frame.id)}
            style={[styles.cell, frame.id === equipped && styles.selected]}>
            <View style={styles.preview}>
              <View style={styles.avatar}>
                {avatarUrl ? <Image source={{ uri: avatarUrl }} style={styles.photo} />
                  : <Text style={styles.initials}>{initials}</Text>}
              </View>
              <View style={styles.overlay} pointerEvents="none"><AvatarFrameOverlay frame={frame} size={68} /></View>
              {frame.id === equipped && <Check style={styles.check} size={18} color="#C2410C" />}
            </View>
            <Text style={styles.label}>{frame.label}</Text>
          </Pressable>
        ))}
      </View>
      {onOpenRewards && <Pressable accessibilityRole="button" onPress={onOpenRewards} style={styles.banner}>
        <Text style={styles.bannerText}>Mở Kho quà CLB</Text>
      </Pressable>}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 14, fontWeight: '800', color: '#111827', marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { width: 96, alignItems: 'center', gap: 6, padding: 8, borderRadius: 14, borderWidth: 2, borderColor: '#E2E8F0' },
  selected: { borderColor: '#F97316', backgroundColor: '#FFF7ED' },
  preview: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#8B3A1F', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
  overlay: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  check: { position: 'absolute', top: 0, right: 0 },
  initials: { color: '#fff', fontSize: 18, fontWeight: '800' },
  label: { fontSize: 11, fontWeight: '700', color: '#111827', textAlign: 'center' },
  banner: { minHeight: 44, marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: '#FFF7ED' },
  bannerText: { color: '#9A3412', fontSize: 13, fontWeight: '700' },
});
