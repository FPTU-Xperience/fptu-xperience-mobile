// components/club-detail/MeetCard.tsx
import { Clock, Mail, MapPin, Phone, Users, type LucideIcon } from 'lucide-react-native';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useErrorNotice } from '@/providers/ErrorNoticeProvider';

import Card from '@/components/common/Card';
import type { ClubMeetInfo } from '@/types/clubDetail';

type RowProps = {
  icon: LucideIcon;
  label: string;
  value: string;
  muted?: boolean;
  link?: boolean;
  onPress?: () => void;
};

function Row({ icon: Icon, label, value, muted, link, onPress }: RowProps) {
  return (
    <Pressable style={styles.row} onPress={onPress} disabled={!onPress}>
      <View style={styles.iconCircle}>
        <Icon size={16} color="#F97316" />
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.value, muted && styles.muted, link && styles.link]}>{value}</Text>
      </View>
    </Pressable>
  );
}

type Props = { info: ClubMeetInfo };

export default function MeetCard({ info }: Props) {
  const showError = useErrorNotice();
  const email = info.email.trim();
  const phone = info.hotline.trim().replace(/[\s().-]/g, '');
  const hasEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const hasPhone = /^\+?[0-9]{5,15}$/.test(phone);
  const open = (value: string) => {
    void Linking.openURL(value).catch(() => showError('Chưa mở được thông tin liên hệ', 'Hãy kiểm tra ứng dụng liên hệ trên thiết bị.'));
  };
  return (
    <Card>
      <Text style={styles.title}>Hẹn gặp bạn tại CLB</Text>
      <View style={styles.list}>
        <Row icon={Clock} label="Lịch sinh hoạt" value={info.schedule} />
        <Row
          icon={MapPin}
          label="Địa điểm"
          value={info.location ?? 'Đang cập nhật'}
          muted={!info.location}
        />
        <Row icon={Users} label="Quy mô" value={info.size} />
        <Row
          icon={Mail}
          label="Email"
          value={hasEmail ? email : 'Chưa công bố'}
          link={hasEmail}
          onPress={hasEmail ? () => open(`mailto:${encodeURIComponent(email)}`) : undefined}
        />
        <Row
          icon={Phone}
          label="Điện thoại hotline"
          value={hasPhone ? info.hotline : 'Chưa công bố'}
          link={hasPhone}
          onPress={hasPhone ? () => open(`tel:${phone}`) : undefined}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '800', color: '#111827' },
  list: { gap: 16, marginTop: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFF1E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: { flex: 1 },
  label: { fontSize: 11.5, color: '#9CA3AF' },
  value: { fontSize: 14, fontWeight: '800', color: '#111827', marginTop: 2 },
  muted: { fontStyle: 'italic', fontWeight: '500', color: '#9CA3AF' },
  link: { color: '#C2410C' },
});
