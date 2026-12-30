import { ExternalLink } from 'lucide-react-native';
import { Pressable, StyleSheet, Text } from 'react-native';
import { openClubHub } from '@/services/clubHubLinks';
import { useErrorNotice } from '@/providers/ErrorNoticeProvider';

export default function ClubHubAction({ label, path }: { label: string; path: string }) {
  const showError = useErrorNotice();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${label}, mở trên ClubHub`}
      onPress={() => void openClubHub(path).catch(() => showError('Chưa mở được ClubHub', 'Hãy thử lại.'))} style={styles.link}>
      <Text style={styles.label}>{label}</Text>
      <ExternalLink size={15} color="#C2410C" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  label: { color: '#C2410C', fontWeight: '600' },
});
