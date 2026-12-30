// app/(tabs)/scan.tsx
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';

import ErrorState from '@/components/common/ErrorState';
import ScreenLayout from '@/components/common/ScreenLayout';
import ScannerPanel from '@/components/scan/ScannerPanel';
import { resolvePersonal, confirmPersonal, redeemOnline, attendanceError } from '@/services/scan';
import { parseClubHubQr } from '@/services/attendanceQr';

export default function ScanScreen() {
  const router = useRouter();
  // Chỉ bật camera khi tab đang được focus.
  const [focused, setFocused] = useState(false);
  // Khai báo trước useFocusEffect (cleanup bên trong có gọi setTorch(false)).
  const [torch, setTorch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const scanLock = useRef(false);
  const navigating = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (navigating.current) {
        navigating.current = false;
        scanLock.current = false;
        setBusy(false);
      }
      setFocused(true);
      return () => {
        setFocused(false);
        setTorch(false);
      };
    }, []),
  );


  const releaseScan = () => {
    scanLock.current = false;
    setBusy(false);
    setScanError(null);
  };

  const handleCode = async (code: string) => {
    if (scanLock.current) return;
    scanLock.current = true;
    setBusy(true);

    try {
      const result = parseClubHubQr(code, Date.now(), process.env.EXPO_PUBLIC_CLUBHUB_URL);
      const notify = (title: string, message: string) => Alert.alert(title, message, [{ text: 'Đóng', onPress: releaseScan }], { cancelable: false });
      if (result.kind === 'shared-attendance') {
        await redeemOnline(result.activityId, result.code);
        notify('Điểm danh thành công', 'Đã ghi nhận bạn có mặt trong phiên trực tuyến.');
        return;
      }
      if (result.kind === 'personal-attendance') {
        const who = await resolvePersonal(result.activityId, result.code);
        Alert.alert('Xác nhận điểm danh', [who.participantName, who.participantEmail, `Phiên #${who.sessionId}`].filter(Boolean).join('\n'), [
          { text: 'Hủy', style: 'cancel', onPress: releaseScan },
          { text: 'Xác nhận điểm danh', onPress: async () => {
            try { await confirmPersonal(result.activityId, who.sessionId, result.code); notify('Điểm danh thành công', who.participantName); }
            catch (issue) { setScanError(attendanceError(issue)); }
          } },
        ], { cancelable: false });
        return;
      }
      if (result.kind !== 'club' && result.kind !== 'activity') throw new Error('Hãy tạo mã cá nhân trong tab Điểm danh trên web rồi quét lại.');
      navigating.current = true;
      if (result.kind === 'club') {
        router.push({ pathname: '/club/[id]', params: { id: result.id } });
      } else {
        router.push({ pathname: '/event/[id]', params: { id: result.id } });
      }
    } catch (issue) {
      navigating.current = false;
      setScanError(attendanceError(issue));
    }
  };

  const handleClose = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/activity');
  };

  return (
    <ScreenLayout title="Quét QR">
      {/* <View style={styles.campus}>
        <CampusLabel />
      </View> */}

      <ScannerPanel
        active={focused}
        scanEnabled={!busy}
        torch={torch}
        onToggleTorch={() => setTorch((v) => !v)}
        onClose={handleClose}
        onScan={handleCode}
      />
      {scanError && <ErrorState title="Chưa thể xử lý mã QR" message={scanError} onRetry={releaseScan} retryLabel="Quét lại" />}

      {/* <Pressable style={styles.help}>
        <CircleHelp size={14} color="#C2410C" />
        <Text style={styles.helpText}>Cần hỗ trợ?</Text>
      </Pressable> */}
    </ScreenLayout>
  );
}
