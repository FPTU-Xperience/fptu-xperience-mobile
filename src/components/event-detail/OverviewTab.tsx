// components/event-detail/OverviewTab.tsx
import { StyleSheet, Text, View } from 'react-native';

import Card from '@/components/common/Card';
import type { ActivityDetail } from '@/types/activityDetail';

type Props = {
  detail: ActivityDetail;
};

function TimeBox({ label, time, date }: { label: string; time: string; date: string }) {
  return (
    <View style={styles.timeBox}>
      <Text style={styles.timeLabel}>{label}</Text>
      <Text style={styles.time}>{time.slice(0, 5)}</Text>
      <Text style={styles.date}>{date}</Text>
    </View>
  );
}

export default function OverviewTab({ detail }: Props) {
  return (
    <>
      <Card>
        <Text style={styles.eyebrow}>VỀ HOẠT ĐỘNG</Text>
        <Text style={styles.heading}>Thông tin chi tiết</Text>
        <Text style={styles.body}>{detail.about || 'Nội dung hoạt động đang được cập nhật.'}</Text>
        {Boolean(detail.discoveryTags?.length) && <View style={styles.tags}>
          {detail.discoveryTags?.filter(({ kind }) => kind !== 'club').map((tag) => <Text key={tag.id} style={styles.tag}>{tag.label}</Text>)}
        </View>}
      </Card>

      <Card>
        <Text style={styles.heading}>Lịch & địa điểm</Text>

        <View style={styles.timeRow}>
          <TimeBox label="Bắt đầu" time={detail.startAt.time} date={detail.startAt.date} />
          <TimeBox label="Kết thúc" time={detail.endAt.time} date={detail.endAt.date} />
        </View>

        <Text style={styles.fieldLabel}>Địa điểm</Text>
        <Text style={styles.fieldValue}>{detail.location}</Text>

        <Text style={styles.fieldLabel}>Đơn vị tổ chức</Text>
        <Text style={styles.fieldValue}>{detail.organizer}</Text>

        {detail.contactNote ? <>
          <Text style={styles.contactHeading}>Đầu mối liên hệ</Text>
          <Text style={styles.body}>{detail.contactNote}</Text>
        </> : null}
      </Card>
    </>
  );
}

export function ActivityTimeline({ detail }: Props) {
  const milestones = [
    registrationTime('Mở đăng ký', detail.registrationOpensAt),
    registrationTime('Đóng đăng ký', detail.registrationClosesAt),
    { label: 'Bắt đầu hoạt động', ...detail.startAt },
    { label: 'Kết thúc hoạt động', ...detail.endAt },
  ].filter((item) => item !== null);
  return <Card>
    <Text style={styles.heading}>Mốc thời gian hoạt động</Text>
    <View style={styles.timeline}>{milestones.map((item) => <View style={styles.milestone} key={item.label}>
      <TimeBox {...item} />
    </View>)}</View>
  </Card>;
}

function registrationTime(label: string, value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const timeZone = 'Asia/Ho_Chi_Minh';
  return { label, date: date.toLocaleDateString('vi-VN', { timeZone }),
    time: date.toLocaleTimeString('vi-VN', { timeZone, hour: '2-digit', minute: '2-digit' }) };
}

const styles = StyleSheet.create({
  eyebrow: { fontSize: 11, fontWeight: '800', color: '#F97316', letterSpacing: 0.8 },
  heading: { fontSize: 18, fontWeight: '800', color: '#111827', marginTop: 4 },
  body: { fontSize: 13, lineHeight: 20, color: '#6B7280', marginTop: 10 },

  timeRow: { flexDirection: 'row', gap: 12, marginTop: 14 },
  timeBox: {
    flex: 1,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#F6F7FB',
    borderWidth: 1,
    borderColor: '#EEF0F5',
  },
  timeLabel: { fontSize: 12, fontWeight: '600', color: '#6B7280' },
  time: { fontSize: 17, fontWeight: '800', color: '#111827', marginTop: 6 },
  date: { fontSize: 11, color: '#9CA3AF', marginTop: 2 },

  fieldLabel: { fontSize: 12, color: '#6B7280', marginTop: 16 },
  fieldValue: { fontSize: 14, fontWeight: '800', color: '#111827', marginTop: 3 },

  contactHeading: { fontSize: 13, fontWeight: '800', color: '#111827', marginTop: 18 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, gap: 6 },
  tag: { borderRadius: 8, paddingVertical: 5, paddingHorizontal: 8, backgroundColor: '#EEF3F8', color: '#334B61' },
  timeline: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginTop: 12 },
  milestone: { width: '48.5%' },
  outlineButton: {
    alignSelf: 'flex-start',
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  outlineText: { fontSize: 12, fontWeight: '700', color: '#374151' },
});
