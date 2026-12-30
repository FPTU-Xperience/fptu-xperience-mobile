// components/login/HelpNote.tsx
import { StyleSheet, Text } from 'react-native';

export default function HelpNote() {
  return (
    <Text style={styles.text}>
      <Text style={styles.title}>Chưa có email FPTU? </Text>
      Liên hệ phòng CTSV hoặc IT Helpdesk để kích hoạt.
    </Text>
  );
}

const styles = StyleSheet.create({
  title: { fontWeight: '700', color: '#9A3412' },
  text: { fontSize: 12, lineHeight: 16, color: '#6B7280', textAlign: 'center' },
});