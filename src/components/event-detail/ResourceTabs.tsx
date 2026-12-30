// components/event-detail/ResourceTabs.tsx
import { ExternalLink, FileText, ImageIcon, Play } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import Card from '@/components/common/Card';
import ErrorState from '@/components/common/ErrorState';
import { useErrorNotice } from '@/providers/ErrorNoticeProvider';
import { openResource } from '@/services/protectedFiles';
import type { DocumentItem, MediaItem } from '@/types/activityDetail';

import EmptyBlock from './EmptyBlock';

async function openItem(item: DocumentItem | MediaItem, showError: (title: string, issue: unknown) => void) {
  const title = 'name' in item ? item.name : item.title;
  try { await openResource(item.url, title, item.fileName, item.mimeType); }
  catch (issue) { showError('Chưa mở được tệp hoặc liên kết', issue); }
}

export function DocumentsTab({ items, error, onRetry }: { items: DocumentItem[]; error?: string | null; onRetry: () => void }) {
  const showError = useErrorNotice();
  if (error) return <View style={styles.empty}><ErrorState title="Chưa tải được tài liệu" message={error} onRetry={onRetry} /></View>;

  if (items.length === 0) {
    return (
      <View style={styles.empty}>
        <EmptyBlock
          icon={FileText}
          title="Chưa có tài liệu"
          description="Tài liệu hoạt động sẽ hiển thị tại đây"
        />
      </View>
    );
  }

  return (
    <Card>
      <View style={styles.list}>
        {items.map((d) => (
          <Pressable
            key={d.id}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => void openItem(d, showError)}
            accessibilityRole="link"
            accessibilityLabel={`Mở tài liệu ${d.name}`}>
            <View style={styles.iconBox}>
              <FileText size={18} color="#F97316" />
            </View>
            <View style={styles.body}>
              <Text style={styles.name} numberOfLines={1}>
                {d.name}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {d.provider || 'Liên kết tài liệu'}
              </Text>
            </View>
            <ExternalLink size={17} color="#F97316" />
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

export function MediaTab({ items, error, onRetry }: { items: MediaItem[]; error?: string | null; onRetry: () => void }) {
  const showError = useErrorNotice();
  if (error) return <View style={styles.empty}><ErrorState title="Chưa tải được ảnh và video" message={error} onRetry={onRetry} /></View>;
  if (items.length === 0) {
    return (
      <View style={styles.empty}>
        <EmptyBlock
          icon={ImageIcon}
          title="Chưa có media"
          description="Ảnh, video chia sẻ sẽ xuất hiện ở đây"
        />
      </View>
    );
  }

  return (
    <Card>
      <View style={styles.grid}>
        {items.map((m) => (
          <Pressable key={m.id} style={styles.tile} accessibilityRole="button" accessibilityLabel={`Mở ${m.title}`} onPress={() => void openItem(m, showError)}>
            {m.kind === 'video' ? (
              <Play size={22} color="#6B7280" />
            ) : (
              <ImageIcon size={22} color="#6B7280" />
            )}
            <Text style={styles.tileText} numberOfLines={1}>
              {m.title}
            </Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  empty: { marginHorizontal: 16, marginTop: 16 },
  list: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 2 },
  rowPressed: { opacity: 0.65 },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFF1E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1 },
  name: { fontSize: 14, fontWeight: '800', color: '#111827' },
  meta: { fontSize: 11.5, color: '#6B7280', marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: '31%',
    aspectRatio: 1,
    padding: 8,
    borderRadius: 14,
    backgroundColor: '#F3F4F8',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tileText: { fontSize: 10.5, color: '#6B7280' },
});
