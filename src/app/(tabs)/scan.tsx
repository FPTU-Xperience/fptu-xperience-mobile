// app/(tabs)/scan.tsx
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking } from 'react-native';

import ScreenLayout from '@/components/common/ScreenLayout';
import LocationCard from '@/components/scan/LocationCard';
import ScannerPanel from '@/components/scan/ScannerPanel';
import { useCurrentLocation } from '@/hooks/useCurrentLocation';
import { fetchPlaceInfo, submitCheckIn } from '@/services/scan';
import { randomUUID } from 'expo-crypto';
import { parseClubHubQr } from '@/services/attendanceQr';
import { getApiErrorMessage } from '@/services/apiClient';
import type { Coordinates, PlaceInfo } from '@/types/scan';

export default function ScanScreen() {
  const router = useRouter();
  const { activityId } = useLocalSearchParams<{ activityId?: string }>();

  // Chỉ bật camera + GPS khi tab đang được focus
  const [focused, setFocused] = useState(false);
  // Khai báo trước useFocusEffect (cleanup bên trong có gọi setTorch(false)).
  const [torch, setTorch] = useState(false);
  const [busy, setBusy] = useState(false);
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

  const location = useCurrentLocation(focused);
  const [place, setPlace] = useState<PlaceInfo | null>(null);

  const lat = location.status === 'synced' ? location.latitude : null;
  const lng = location.status === 'synced' ? location.longitude : null;

  // No fabricated place or activity name when reverse geocoding is unavailable.
  useEffect(() => {
    if (lat === null || lng === null) return;
    let cancelled = false;
    fetchPlaceInfo({ latitude: lat, longitude: lng, accuracy: null }).then((p) => {
      if (!cancelled) setPlace(p);
    });
    return () => {
      cancelled = true;
    };
  }, [lat, lng]);

  const handleCode = async (code: string) => {
    if (scanLock.current) return;
    scanLock.current = true;
    setBusy(true);

    const release = () => { scanLock.current = false; setBusy(false); };
    const openAttendance = (id: string) => {
      navigating.current = true;
      if (id === activityId && router.canGoBack()) router.back();
      else router.push({ pathname: '/event/[id]', params: { id, tab: 'attendance' } });
    };
    try {
      const result = parseClubHubQr(code, Date.now(), process.env.EXPO_PUBLIC_CLUBHUB_URL);
      if (result.kind === 'club') {
        navigating.current = true;
        if (result.id) router.push({ pathname: '/club/[id]', params: { id: result.id } });
        else router.push('/allClubs');
        return;
      }
      if (result.kind === 'activity') {
        navigating.current = true;
        if (result.id) router.push({ pathname: '/event/[id]', params: { id: result.id } });
        else router.push('/activity');
        return;
      }
      if (result.kind === 'checkin') {
        if (result.activityId) {
          openAttendance(result.activityId);
        } else {
          Alert.alert('Quét mã điểm danh', 'Dùng mã QR của phiên do ban tổ chức cung cấp.',
            [{ text: 'OK', onPress: release }], { cancelable: false });
        }
        return;
      }
      const qr = result.attendance;
      if (activityId && String(qr.activityId) !== activityId) {
        throw new Error('Mã QR thuộc hoạt động khác. Hãy quét mã của hoạt động đang xem.');
      }
      const coords: Coordinates | null = location.status === 'synced'
        ? { latitude: location.latitude, longitude: location.longitude, accuracy: location.accuracy }
        : null;
      const checkIn = await submitCheckIn(qr.activityId, qr.sessionId, qr.challenge, coords, randomUUID());
      Alert.alert(checkIn.success ? 'Điểm danh thành công' : 'Điểm danh thất bại', checkIn.message,
        [{ text: 'OK', onPress: checkIn.success ? () => openAttendance(String(qr.activityId)) : release }],
        { cancelable: false });
    } catch (issue) {
      navigating.current = false;
      Alert.alert('Không thể xử lý mã QR', getApiErrorMessage(issue),
        [{ text: 'Thử lại', onPress: release }], { cancelable: false });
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

      <LocationCard
        location={location}
        place={place}
        onOpenSettings={() => Linking.openSettings()}
      />

      {/* <Pressable style={styles.help}>
        <CircleHelp size={14} color="#C2410C" />
        <Text style={styles.helpText}>Cần hỗ trợ?</Text>
      </Pressable> */}
    </ScreenLayout>
  );
}
