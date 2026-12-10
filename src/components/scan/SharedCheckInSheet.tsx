import { CalendarDays, CheckCircle2, Clock3, MapPin, ScanLine, Wifi } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import type { SharedAttendancePreview } from '@/services/scan';
import type { LocationState } from '@/types/scan';

type Props = {
  preview: SharedAttendancePreview | null;
  location: LocationState;
  confirming: boolean;
  successMessage: string | null;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
};

function dateTime(value: string): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })
    : 'Chưa xác định';
}

export default function SharedCheckInSheet({ preview, location, confirming, successMessage, error, onConfirm, onClose }: Props) {
  const needsLocation = preview?.requiresLocation === true;
  const ready = !needsLocation || location.status === 'synced';
  const locationHint = needsLocation
    ? location.status === 'synced'
      ? 'Vị trí đã sẵn sàng để xác minh.'
      : 'Hoạt động trực tiếp yêu cầu vị trí GPS trước khi xác nhận.'
    : 'Hoạt động trực tuyến không yêu cầu vị trí.';

  return (
    <Modal visible={preview !== null} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTap} disabled={confirming} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          {successMessage ? (
            <View style={styles.result}>
              <View style={styles.successIcon}><CheckCircle2 size={34} color="#15803D" /></View>
              <Text style={styles.resultTitle}>Check in thành công</Text>
              <Text style={styles.resultText}>{successMessage}</Text>
              <Pressable style={styles.primaryButton} onPress={onClose}>
                <Text style={styles.primaryButtonText}>Hoàn tất</Text>
              </Pressable>
            </View>
          ) : preview ? (
            <>
              <View style={styles.header}>
                <View style={styles.headerIcon}><ScanLine size={20} color="#C2410C" /></View>
                <View style={styles.headerCopy}>
                  <Text style={styles.eyebrow}>Xác nhận điểm danh</Text>
                  <Text style={styles.title} numberOfLines={2}>{preview.title}</Text>
                  {preview.clubName ? <Text style={styles.club}>{preview.clubName}</Text> : null}
                </View>
              </View>

              <View style={styles.details}>
                <Detail icon={<CalendarDays size={16} color="#F97316" />} label="Thời gian" value={dateTime(preview.startTime)} />
                <Detail icon={<MapPin size={16} color="#F97316" />} label="Địa điểm" value={preview.location || 'Ban tổ chức chưa cập nhật'} />
                <Detail icon={preview.mode === 'ONLINE' ? <Wifi size={16} color="#F97316" /> : <Clock3 size={16} color="#F97316" />} label="Hình thức" value={preview.mode === 'ONSITE' ? 'Trực tiếp' : 'Trực tuyến'} />
              </View>

              <View style={[styles.locationNote, !ready && styles.locationNoteWarning]}>
                <Text style={[styles.locationNoteText, !ready && styles.locationNoteTextWarning]}>{locationHint}</Text>
              </View>
              {error ? <Text style={styles.error}>{error}</Text> : null}

              <View style={styles.actions}>
                <Pressable style={styles.cancelButton} disabled={confirming} onPress={onClose}>
                  <Text style={styles.cancelButtonText}>Hủy</Text>
                </Pressable>
                <Pressable style={[styles.primaryButton, (!ready || confirming) && styles.primaryButtonDisabled]} disabled={!ready || confirming} onPress={onConfirm}>
                  {confirming ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Check In</Text>}
                </Pressable>
              </View>
            </>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

function Detail({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return <View style={styles.detail}><View style={styles.detailIcon}>{icon}</View><View style={styles.detailCopy}><Text style={styles.detailLabel}>{label}</Text><Text style={styles.detailValue}>{value}</Text></View></View>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(17,24,39,0.48)', justifyContent: 'flex-end' },
  backdropTap: { flex: 1 },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingBottom: 26, paddingTop: 10 },
  handle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 99, backgroundColor: '#D1D5DB', marginBottom: 18 },
  header: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  headerIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFF1E6', alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1 }, eyebrow: { color: '#9A3412', fontSize: 11, fontWeight: '700', marginBottom: 3 },
  title: { color: '#111827', fontSize: 19, lineHeight: 25, fontWeight: '800' }, club: { color: '#6B7280', fontSize: 13, marginTop: 3 },
  details: { marginTop: 18, gap: 10 }, detail: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 11, borderRadius: 14, backgroundColor: '#F8FAFC' },
  detailIcon: { width: 30, alignItems: 'center' }, detailCopy: { flex: 1 }, detailLabel: { color: '#6B7280', fontSize: 11, marginBottom: 2 }, detailValue: { color: '#1F2937', fontSize: 13, fontWeight: '700' },
  locationNote: { marginTop: 14, padding: 11, borderRadius: 12, backgroundColor: '#ECFDF5' }, locationNoteWarning: { backgroundColor: '#FFF7ED' },
  locationNoteText: { color: '#166534', fontSize: 12, lineHeight: 17 }, locationNoteTextWarning: { color: '#9A3412' }, error: { color: '#B91C1C', fontSize: 12, lineHeight: 17, marginTop: 12 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 18 }, cancelButton: { minWidth: 88, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 13, backgroundColor: '#F3F4F6' }, cancelButtonText: { color: '#374151', fontSize: 14, fontWeight: '800' },
  primaryButton: { flex: 1, minHeight: 48, borderRadius: 13, backgroundColor: '#F97316', alignItems: 'center', justifyContent: 'center' }, primaryButtonDisabled: { backgroundColor: '#FDBA74' }, primaryButtonText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  result: { alignItems: 'center', paddingTop: 12 }, successIcon: { width: 68, height: 68, borderRadius: 34, backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center' }, resultTitle: { color: '#111827', fontSize: 20, fontWeight: '800', marginTop: 14 }, resultText: { color: '#4B5563', fontSize: 13, textAlign: 'center', lineHeight: 19, marginTop: 6, marginBottom: 20 },
});