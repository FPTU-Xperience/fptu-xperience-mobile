// components/schedule/ScheduleTabs.tsx
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Tab<T extends string> = { key: T; label: string; count?: number };

type Props<T extends string> = {
  tabs: Tab<T>[];
  selected: T;
  onSelect: (key: T) => void;
};

export default function ScheduleTabs<T extends string>({ tabs, selected, onSelect }: Props<T>) {
  return (
    <View style={styles.row}>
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
            {t.count !== undefined && (
              <View style={[styles.badge, active && styles.badgeActive]}>
                <Text style={[styles.badgeText, active && styles.badgeTextActive]}>{t.count}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 4,
    marginHorizontal: 16,
    marginTop: 16,
    flexWrap: 'wrap',
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  tabActive: { backgroundColor: '#FFF0E5' },
  label: { fontSize: 13, fontWeight: '700', color: '#52657A' },
  labelActive: { color: '#B43813' },
  badge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: '#E0E7FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeActive: { backgroundColor: '#FFE4D6' },
  badgeText: { fontSize: 11, fontWeight: '700', color: '#4F46E5' },
  badgeTextActive: { color: '#C2410C' },
});
