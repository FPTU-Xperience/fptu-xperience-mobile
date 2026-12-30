import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

export default function DotPagination({ page, count, onChange }: {
  page: number; count: number; onChange: (page: number) => void;
}) {
  if (count < 2) return null;
  const neighbors = Array.from({ length: Math.min(count, 5) }, (_, index) =>
    Math.min(Math.max(1, page - 2), Math.max(1, count - 4)) + index);
  return <View style={styles.row} accessibilityLabel={`Trang ${page} trên ${count}`}>
    <Arrow icon={ChevronFirst} label="Trang đầu" disabled={page <= 1} onPress={() => onChange(1)} />
    <Arrow icon={ChevronLeft} label="Trang trước" disabled={page <= 1} onPress={() => onChange(page - 1)} />
    <View style={styles.dots}>{neighbors.map((number) => <Pressable
      key={number} accessibilityRole="button" accessibilityLabel={`Trang ${number}`}
      accessibilityState={{ selected: page === number }} hitSlop={5} onPress={() => onChange(number)}
      style={styles.dotTarget}>
      <View style={[styles.dot, number === page && styles.current]} />
    </Pressable>)}</View>
    <Arrow icon={ChevronRight} label="Trang sau" disabled={page >= count} onPress={() => onChange(page + 1)} />
    <Arrow icon={ChevronLast} label="Trang cuối" disabled={page >= count} onPress={() => onChange(count)} />
  </View>;
}

function Arrow({ icon: Icon, label, disabled, onPress }: {
  icon: LucideIcon; label: string; disabled: boolean; onPress: () => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
    disabled={disabled} onPress={onPress} style={[styles.arrow, disabled && styles.disabled]}>
    <Icon size={17} color={disabled ? '#68788C' : '#B43813'} />
  </Pressable>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 4, marginTop: 12 },
  dots: { flexDirection: 'row', alignItems: 'center' },
  dotTarget: { minWidth: 18, minHeight: 38, alignItems: 'center', justifyContent: 'center' },
  dot: { borderRadius: 6, width: 7, height: 7, backgroundColor: '#A9B4C1' },
  current: { backgroundColor: '#C2410C', width: 9, height: 9 },
  arrow: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF0E5' },
  disabled: { backgroundColor: '#EEF1F5' },
});
