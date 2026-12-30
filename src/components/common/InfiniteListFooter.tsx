// components/common/InfiniteListFooter.tsx
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import ErrorState from '@/components/common/ErrorState';

type Props = {
  loadingMore: boolean;
  moreError: string | null;
  hasMore: boolean;
  hasItems: boolean;
  onRetry: () => void;
};

/** Chân danh sách cuộn vô hạn: vòng xoay / lỗi + thử lại / đã hết dữ liệu / dòng thương hiệu */
export default function InfiniteListFooter({
  loadingMore,
  moreError,
  hasMore,
  hasItems,
  onRetry,
}: Props) {
  return (
    <View style={styles.wrap}>
      {loadingMore && !moreError && <ActivityIndicator color="#F97316" style={styles.spinner} />}

      {moreError && (
        <ErrorState compact title="Chưa tải thêm được" message={moreError} loading={loadingMore} onRetry={onRetry} />
      )}

      {!hasMore && hasItems && !loadingMore && !moreError && (
        <Text style={styles.end}>Bạn đã xem hết danh sách</Text>
      )}

      <Text style={styles.brand}>clubhub. – Một phần của hành trình FPTU Xperience</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingTop: 20 },
  spinner: { paddingVertical: 8 },
  end: { fontSize: 12, color: '#9CA3AF', paddingVertical: 8 },
  brand: { fontSize: 11, color: '#9CA3AF', marginTop: 12 },
});
