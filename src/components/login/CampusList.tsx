// components/login/CampusList.tsx
import { StyleSheet, Text } from 'react-native';

type Props = { campuses: string[] };

export default function CampusList({ campuses }: Props) {
  return (
    <Text style={styles.campuses}>
      <Text style={styles.label}>Campus: </Text>{campuses.join(' · ')}
    </Text>
  );
}

const styles = StyleSheet.create({
  campuses: { fontSize: 12, lineHeight: 16, color: '#6B7280', textAlign: 'center' },
  label: { fontWeight: '700', color: '#374151' },
});