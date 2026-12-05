// app/event/[id].tsx
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import ClubHubAction from '@/components/common/ClubHubAction';
import { shareClubHub } from '@/services/clubHubLinks';

import AssignmentTab from '@/components/event-detail/AssignmentTab';
import BottomActionBar from '@/components/event-detail/BottomActionBar';
import DetailHero from '@/components/event-detail/DetailHero';
import DetailSummary from '@/components/event-detail/DetailSummary';
import DetailTabs from '@/components/event-detail/DetailTabs';
import DetailTopBar from '@/components/event-detail/DetailTopBar';
import ContestTab, { fetchContest } from '@/components/event-detail/ContestTab';
import StaffingTab from '@/components/event-detail/StaffingTab';
import OverviewTab from '@/components/event-detail/OverviewTab';
import RewardsTab from '@/components/event-detail/RewardsTab';
import { DocumentsTab, MediaTab } from '@/components/event-detail/ResourceTabs';
import ErrorState from '@/components/common/ErrorState';
import { useApiState } from '@/hooks/useApiState';
import { getApiErrorMessage } from '@/services/apiClient';
import {
  fetchActivityDetail,
  fetchActivityResources,
  fetchMyAttendance,
  registerForActivity,
  cancelRegistration,
} from '@/services/activities';
import type {
  ActivityDetail,
  DetailTabKey,
  RegisterState,
} from '@/types/activityDetail';

const TABS: { key: DetailTabKey; label: string }[] = [
  { key: 'overview', label: 'Tổng quan' },
  { key: 'rewards', label: 'Phần thưởng' },
  { key: 'documents', label: 'Tài liệu' },
  { key: 'media', label: 'Media' },
  { key: 'assignments', label: 'Phân công' },
  { key: 'recruitment', label: 'Tuyển dụng' },
  { key: 'attendance', label: 'Điểm danh' },
];

export default function EventDetailScreen() {
  const router = useRouter();
  const { id, tab: linkedTab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const activityId = String(id ?? '');

  const [tab, setTab] = useState<DetailTabKey>(linkedTab === 'attendance' ? 'attendance' : 'overview');
  const [registeredOverride, setRegisteredOverride] = useState<boolean | null>(null);
  const [registering, setRegistering] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  // Tổng quan + tài nguyên + điểm danh: 3 request song song, lỗi cục bộ
  // (vd resources bị 403) không làm hỏng cả trang.
  const [resourceError, setResourceError] = useState<string | null>(null);
  const { data, loading, error, hasError, retry } = useApiState(
    async () => {
      const base = await fetchActivityDetail(activityId);
      if (!base) return null;

      setResourceError(null);
      const [resources, attendance] = await Promise.all([
        fetchActivityResources(activityId).catch((err: unknown) => {
          setResourceError(getApiErrorMessage(err));
          return { documents: [], media: [] };
        }),
        fetchMyAttendance(activityId).catch(() => base.attendance),
      ]);

      return { ...base, documents: resources.documents, media: resources.media, attendance };
    },
    [activityId],
  );

  const detail: ActivityDetail | null = data;
  const contest = useApiState(() => detail ? fetchContest(detail.id) : Promise.resolve(null), [detail?.id]);
  const tabs = TABS.filter((item) => detail?.clubId !== 0 || !['assignments', 'recruitment'].includes(item.key));
  if (contest.data?.enabled) tabs.push({ key: 'contest', label: 'Bảng xếp hạng' });
  const currentTab = tabs.some((item) => item.key === tab) ? tab : 'overview';
  // null = chưa có thao tác cục bộ; dùng trạng thái authoritative từ detail API.
  // Sau register/cancel, override ngay để UI phản hồi tức thì.
  const registered = registeredOverride ?? detail?.isRegistered ?? false;

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/activity');
  };

  const handleShare = () => {
    if (!detail) return;
    shareClubHub('activity', detail.id, detail.title);
  };

  const handlePressClub = () => {
    if (!detail || !Number.isFinite(detail.clubId) || detail.clubId <= 0) return;
    router.push({ pathname: '/club/[id]', params: { id: String(detail.clubId) } });
  };

  const handleRegister = async () => {
    if (!detail || registering || cancelling || registered || !detail.canRegister) return;
    setRegistering(true);
    try {
      const result = await registerForActivity(detail.id);
      if (result.success) {
        setRegisteredOverride(true);
        retry();
      }
      Alert.alert(result.success ? 'Đăng ký thành công' : 'Đăng ký thất bại', result.message);
    } catch (err) {
      Alert.alert('Đăng ký thất bại', getApiErrorMessage(err));
    } finally {
      setRegistering(false);
    }
  };

  const handleCancel = async () => {
    if (!detail || cancelling || registering || !detail.registrationVersion) return;
    setCancelling(true);
    try {
      const result = await cancelRegistration(detail.id, detail.registrationVersion);
      if (result.success) setRegisteredOverride(false);
      Alert.alert(result.success ? 'Đã hủy đăng ký' : 'Hủy đăng ký thất bại', result.message);
      if (result.success) retry();
    } catch (err) {
      Alert.alert('Hủy đăng ký thất bại', getApiErrorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

  const requestCancelConfirmation = () => {
    if (!detail || !registered || !detail.canCancelRegistration || cancelling || registering) return;
    Alert.alert(
      'Xác nhận hủy đăng ký',
      `Bạn muốn hủy đăng ký tham gia ${detail.title}? Chỉ hủy được trước giờ bắt đầu và khi chưa có dữ liệu điểm danh.`,
      [
        { text: 'Giữ đăng ký', style: 'cancel' },
        { text: 'Xác nhận hủy đăng ký', style: 'destructive', onPress: () => void handleCancel() },
      ],
    );
  };

  const reload = useCallback(() => retry(), [retry]);
  const canCancel =
    registered &&
    detail?.canCancelRegistration === true &&
    typeof detail.registrationVersion === 'string' &&
    /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(detail.registrationVersion);

  const registerState: RegisterState = {
    registered,
    loading: registering,
    disabled: detail?.status === 'ended' || (!registered && !detail?.canRegister),
    cancelling,
    canCancel,
  };

  return (
    <View style={styles.root}>
      <DetailTopBar
        onBack={goBack}
        onShare={handleShare}
      />

      {hasError && error ? (
        <View style={styles.center}>
          <ErrorState message={error} onRetry={retry} loading={loading} />
        </View>
      ) : loading && !detail ? (
        <ActivityIndicator color="#F97316" style={styles.center} />
      ) : !detail ? (
        <View style={styles.center}>
          <Text style={styles.notFound}>Không tìm thấy hoạt động</Text>
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}>
            <DetailHero title={detail.title} hubLabel={detail.hubLabel} color={detail.bannerColor} />
            <DetailSummary
              detail={detail}
              register={registerState}
              onRegister={handleRegister}
              onPressClub={handlePressClub}
            />

            <DetailTabs tabs={tabs} selected={currentTab} onSelect={setTab} />

            {currentTab === 'overview' && <>
              <OverviewTab detail={detail} />
              {detail.status === 'ended' && <ClubHubAction label="Tổng kết và phản hồi"
                path={`/activity/${encodeURIComponent(detail.id)}?tab=recap`} />}
            </>}
            {currentTab === 'rewards' && <RewardsTab key={detail.id} activity={detail} contest={contest} />}
            {currentTab === 'overview' && contest.error && <ErrorState message="Không tải được thông tin bảng xếp hạng." onRetry={contest.retry} />}
            {currentTab === 'documents' && <DocumentsTab items={detail.documents} error={resourceError} />}
            {currentTab === 'media' && <MediaTab items={detail.media} error={resourceError} />}
            {currentTab === 'contest' && contest.data?.enabled && <ContestTab contest={contest.data} />}
            {currentTab === 'attendance' && (
              <AssignmentTab detail={detail} onReloadSession={reload}
                onScan={registered ? () => router.push({ pathname: '/scan', params: { activityId: detail.id } }) : undefined} />
            )}
            {(currentTab === 'assignments' || currentTab === 'recruitment') && <StaffingTab key={`${detail.id}:${currentTab}`} activityId={detail.id} mode={currentTab} />}
          </ScrollView>

          <BottomActionBar register={registerState} onRegister={handleRegister} onCancel={requestCancelConfirmation} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F5FA' },
  content: { paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  notFound: { fontSize: 14, color: '#6B7280' },
});
