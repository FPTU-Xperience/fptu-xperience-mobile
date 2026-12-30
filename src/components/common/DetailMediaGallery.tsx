import { Image } from 'expo-image';
import { ChevronLeft, ChevronRight, ImageIcon, Maximize, Minus, Plus, X, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Card from '@/components/common/Card';
import { resolveImagePreview } from '@/services/protectedFiles';

export type GalleryImage = { url: string; title: string };

export function buildGallery(cover: GalleryImage, others: (GalleryImage | null)[]): GalleryImage[] {
  const seen = new Set<string>();
  return [cover, ...others].filter((image): image is GalleryImage => {
    if (!image?.url || seen.has(image.url)) return false;
    seen.add(image.url);
    return true;
  });
}

function Preview({ image, full = false }: { image: GalleryImage; full?: boolean }) {
  const [preview, setPreview] = useState<{ uri: string } | null>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let dispose: (() => void) | undefined;
    resolveImagePreview(image.url).then((result) => {
      if (!active) return result.dispose?.();
      dispose = result.dispose;
      setPreview(result);
    }).catch(() => { if (active) setPreview(null); });
    return () => { active = false; dispose?.(); };
  }, [image.url]);
  if (preview === undefined) return <ActivityIndicator color={full ? '#fff' : '#B43813'} />;
  if (!preview || failed) return <View style={styles.fallback}>
    <ImageIcon size={22} color={full ? '#fff' : '#64748B'} />
    <Text style={full ? styles.white : styles.fallbackText}>Không tải được ảnh</Text>
  </View>;
  return <Image source={{ uri: preview.uri }} style={StyleSheet.absoluteFill} contentFit={full ? 'contain' : 'cover'}
    cachePolicy={preview.uri.startsWith('https:') ? 'memory-disk' : 'none'} alt={image.title} onError={() => setFailed(true)} />;
}

export function MediaThumbnails({ images, onOpen }: { images: GalleryImage[]; onOpen: (index: number) => void }) {
  if (!images.length) return null;
  return <Card>
    <Text style={styles.heading}>Thư viện media</Text>
    <View style={styles.grid}>
      {images.map((item, index) => <Pressable key={item.url} accessibilityRole="button"
        accessibilityLabel={`Mở ảnh ${index + 1}: ${item.title}`} style={styles.tile} onPress={() => onOpen(index)}>
        <Preview image={item} />
      </Pressable>)}
    </View>
  </Card>;
}

function Control({ icon: Icon, label, disabled, onPress }: {
  icon: LucideIcon; label: string; disabled?: boolean; onPress: () => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
    style={[styles.control, disabled && styles.disabled]} onPress={onPress}>
    <Icon size={20} color="#fff" />
  </Pressable>;
}

export function DetailMediaViewer({ images, selected, onSelect, onClose }: {
  images: GalleryImage[]; selected: number | null; onSelect: (index: number) => void; onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const [zoom, setZoom] = useState(1);
  const image = selected === null ? undefined : images[selected];
  if (!image || selected === null) return null;
  const navigate = (delta: number) => {
    setZoom(1);
    onSelect((selected + delta + images.length) % images.length);
  };
  const close = () => { setZoom(1); onClose(); };

  return <Modal visible animationType="fade" onRequestClose={close} supportedOrientations={['portrait', 'landscape']}>
    <SafeAreaView style={styles.viewer} accessibilityViewIsModal>
      <View style={styles.toolbar}>
        <Text style={styles.caption} numberOfLines={2}>{image.title}</Text>
        <Control icon={X} label="Đóng ảnh" onPress={close} />
      </View>
      <ScrollView style={styles.canvas} horizontal key={image.url} centerContent>
        <ScrollView centerContent>
          <View style={[styles.image, { width: width * zoom, height: Math.max(120, height - 176) * zoom }]}>
            <Preview key={image.url} image={image} full />
          </View>
        </ScrollView>
      </ScrollView>
      <View style={styles.toolbar}>
        <Control icon={ChevronLeft} label="Ảnh trước" disabled={images.length < 2} onPress={() => navigate(-1)} />
        <Text style={styles.white} accessibilityLiveRegion="polite">{selected + 1}/{images.length}</Text>
        <Control icon={ChevronRight} label="Ảnh tiếp theo" disabled={images.length < 2} onPress={() => navigate(1)} />
        <View style={styles.spacer} />
        <Control icon={Minus} label="Thu nhỏ" disabled={zoom <= 1} onPress={() => setZoom((value) => Math.max(1, value - 0.5))} />
        <Control icon={Maximize} label="Vừa màn hình" onPress={() => setZoom(1)} />
        <Control icon={Plus} label="Phóng to" disabled={zoom >= 3} onPress={() => setZoom((value) => Math.min(3, value + 0.5))} />
      </View>
    </SafeAreaView>
  </Modal>;
}

const styles = StyleSheet.create({
  heading: { fontSize: 18, fontWeight: '800', color: '#13233B', marginBottom: 14 },
  grid: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'space-between' },
  tile: { width: '48%', aspectRatio: 1.4, borderRadius: 12, backgroundColor: '#ECF1F6', overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center' },
  fallback: { alignItems: 'center', justifyContent: 'center', padding: 8, gap: 4 },
  fallbackText: { color: '#52657A', fontSize: 12, textAlign: 'center' },
  white: { color: '#fff', fontSize: 13, fontWeight: '700' },
  viewer: { flex: 1, backgroundColor: '#0D1626' },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4, padding: 12 },
  caption: { flex: 1, color: '#fff', fontSize: 15, fontWeight: '700' },
  canvas: { flex: 1 },
  image: { alignItems: 'center', justifyContent: 'center' },
  spacer: { flex: 1 },
  control: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#24344D', alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.45 },
});
