// app/(tabs)/scan.tsx
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking } from 'react-native';

import ScreenLayout from '@/components/common/ScreenLayout';
import LocationCard from '@/components/scan/LocationCard';
import ScannerPanel from '@/components/scan/ScannerPanel';
import { useCurrentLocation } from '@/hooks/useCurrentLocation';
import { fetchPlaceInfo, submitCheckIn } from '@/services/scan';
import { randomUUID } from 'expo-crypto';
import { parseAttendanceQr } from '@/services/attendanceQr';
import { getApiErrorMessage } from '@/services/apiClient';
import type { Coordinates, PlaceInfo } from '@/types/scan';

export default function ScanScreen() {
  const router = useRouter();

  // Chỉ bật camera + GPS khi tab đang được focus
  const [focused, setFocused] = useState(false);
  // Khai báo trước useFocusEffect (cleanup bên trong có gọi setTorch(false)).
  const [torch, setTorch] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => {
        setFocused(false);
        setTorch(false);
      };
    }, []),
  );

  const location = useCurrentLocation(focused);
  const [place, setPlace] = useState<PlaceInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const scanLock = useRef(false);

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

    const coords: Coordinates | null =
      location.status === 'synced'
        ? {
            latitude: location.latitude,
            longitude: location.longitude,
            accuracy: location.accuracy,
          }
        : null;

    const release = () => { scanLock.current = false; setBusy(false); };
    try {
      const qr = parseAttendanceQr(code);
      const result = await submitCheckIn(qr.activityId, qr.sessionId, qr.challenge, coords, randomUUID());
      Alert.alert(result.success ? 'Điểm danh thành công' : 'Điểm danh thất bại', result.message,
        [{ text: 'OK', onPress: release }], { cancelable: false });
    } catch (issue) {
      Alert.alert('Chưa thể điểm danh', getApiErrorMessage(issue),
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
