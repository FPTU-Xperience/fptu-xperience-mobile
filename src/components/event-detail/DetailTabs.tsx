// components/event-detail/DetailTabs.tsx
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

type Tab<T extends string> = { key: T; label: string; badge?: string };

type Props<T extends string> = {
  tabs: Tab<T>[];
  selected: T;
  onSelect: (key: T) => void;
};

export default function DetailTabs<T extends string>({ tabs, selected, onSelect }: Props<T>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.content}>
      {tabs.map((t) => {
        const active = t.key === selected;
        return (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(t.key)}
            style={[styles.tab, active && styles.tabActive]}>
            <Text style={[styles.label, active && styles.labelActive]}>{t.label}</Text>
            {t.badge && <Text style={styles.badge}>{t.badge}</Text>}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
    marginTop: 16,
    marginHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DDE5ED',
    backgroundColor: '#EFF2F5',
  },
  content: { padding: 4, gap: 4 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tabActive: { backgroundColor: '#FFF', borderColor: '#F2D0BF' },
  label: { fontSize: 14, fontWeight: '700', color: '#52657A' },
  labelActive: { color: '#B43813' },
  badge: { fontSize: 11, fontWeight: '700', borderRadius: 12, paddingHorizontal: 6, paddingVertical: 2, color: '#125A3A', backgroundColor: '#DCF5E8' },
});
