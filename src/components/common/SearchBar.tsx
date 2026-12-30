// components/common/SearchBar.tsx
import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onPressFilter?: () => void;
};

export default function SearchBar({
  value,
  onChangeText,
  placeholder = 'Tìm kiếm...',
  onPressFilter,
}: Props) {
  return (
    <View style={styles.wrap}>
      <Search size={18} color="#9CA3AF" />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel="Tìm kiếm"
        placeholderTextColor="#9CA3AF"
        style={styles.input}
        numberOfLines={1}
      />
      {!!value && <Pressable accessibilityRole="button" accessibilityLabel="Xóa từ khóa tìm kiếm"
        style={styles.iconButton} onPress={() => onChangeText('')}><X size={18} color="#52657A" /></Pressable>}
      {onPressFilter && (
        <Pressable accessibilityRole="button" accessibilityLabel="Mở bộ lọc" onPress={onPressFilter} hitSlop={10}>
          <SlidersHorizontal size={18} color="#6B7280" />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 14,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  input: { flex: 1, minWidth: 0, fontSize: 14, color: '#13233B', paddingVertical: 0 },
  iconButton: { width: 32, height: 36, alignItems: 'center', justifyContent: 'center' },
});
