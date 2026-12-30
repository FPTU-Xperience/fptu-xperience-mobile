// app/event/[id].tsx
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { shareClubHub } from '@/services/clubHubLinks';
import { sessionListError, type OpenSession } from '@/services/scan';

import AssignmentTab from '@/components/event-detail/AssignmentTab';
import BottomActionBar from '@/components/event-detail/BottomActionBar';
import DetailHero from '@/components/event-detail/DetailHero';
import DetailSummary from '@/components/event-detail/DetailSummary';
import DetailTabs from '@/components/event-detail/DetailTabs';
import DetailTopBar from '@/components/event-detail/DetailTopBar';
import ContestTab, { fetchContest } from '@/components/event-detail/ContestTab';
import CampusStaffingPanel, { useCampusStaffing } from '@/components/event-detail/CampusStaffingPanel';
import StaffingTab from '@/components/event-detail/StaffingTab';
import OverviewTab, { ActivityTimeline } from '@/components/event-detail/OverviewTab';
import RewardsTab from '@/components/event-detail/RewardsTab';
import { DocumentsTab, MediaTab } from '@/components/event-detail/ResourceTabs';
import ErrorState from '@/components/common/ErrorState';
import { buildGallery, DetailMediaViewer, MediaThumbnails } from '@/components/common/DetailMediaGallery';
import { useApiState } from '@/hooks/useApiState';
import { useErrorNotice } from '@/providers/ErrorNoticeProvider';
import { ApiError, apiFetch, getApiErrorMessage } from '@/services/apiClient';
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
  { key: 'recruitment', label: 'Tuyển nhân sự' },
  { key: 'attendance', label: 'Điểm danh' },
];

export default function EventDetailScreen() {
  const showError = useErrorNotice();
  const router = useRouter();
  const { id, tab: linkedTab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const activityId = String(id ?? '');

  const [tab, setTab] = useState<DetailTabKey>(() => readDetailTab(linkedTab));
  const [registering, setRegistering] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [selectedImage, setSelectedImage] = useState<number | null>(null);

  const [resourceError, setResourceError] = useState<string | null>(null);
  const { data, loading, error, hasError, retry } = useApiState(
    async () => {
      const base = await fetchActivityDetail(activityId);
      if (!base) return null;

      setResourceError(null);
      const resources = await fetchActivityResources(activityId).catch((err: unknown) => {
        setResourceError(getApiErrorMessage(err));
        return { documents: [], media: [] };
      });
      return { ...base, documents: resources.documents, media: resources.media };
    },
    [activityId],
  );

  const detail: ActivityDetail | null = data;
  const images = detail ? buildGallery(
    { url: detail.coverImageUrl ?? '', title: `Ảnh bìa ${detail.title}` },
    detail.media.filter(({ kind }) => kind === 'image'),
  ) : [];
  const campusActivity = detail?.clubId === 0;
  const campusStaffing = useCampusStaffing(campusActivity ? activityId : undefined);
  const contest = useApiState(() => detail ? fetchContest(detail.id) : Promise.resolve(null), [detail?.id]);
  const noContestAttendance = contest.data?.enabled && contest.data.requiresAttendance === false;
  const registered = detail?.isRegistered === true;
  const [availability, setAvailability] = useState<{ activityId: string; sessions: OpenSession[]; operator?: boolean; error?: string }>();
  const currentAvailability = availability?.activityId === activityId ? availability : undefined;
  const operator = currentAvailability?.operator === true;
  const sessions = currentAvailability?.sessions ?? [];
  const attendanceOpen = sessions.length > 0;
  useFocusEffect(useCallback(() => {
    if (!detail || noContestAttendance) return;
    let active = true;
    let pending = false;
    let deadline: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      if (pending) return;
      pending = true;
      try {
        const started = Date.now();
        type List = { availableSessions: OpenSession[]; asOf: string };
        const [participant, organizer] = await Promise.all([
          registered ? apiFetch<List>(`/api/v2/activities/${encodeURIComponent(activityId)}/sessions?page=1&pageSize=1`) : null,
          apiFetch<List>(`/api/activities/${encodeURIComponent(activityId)}/sessions/operator`).catch((e: unknown) => {
            if (e instanceof ApiError && e.status === 403) return null;
            throw e;
          }),
        ]);
        if (!active) return;
        clearTimeout(deadline);
        const serverNow = Date.parse((organizer || participant)?.asOf || '') + Date.now() - started;
        const rows = new Map<number, OpenSession>();
        for (const row of participant?.availableSessions || []) rows.set(row.id, { ...row, participant: true });
        for (const row of organizer?.availableSessions || []) rows.set(row.id, { ...rows.get(row.id), ...row, operator: true });
        const open = [...rows.values()].filter(s => Date.parse(s.closesAt) > serverNow);
        setAvailability({ activityId, sessions: open, operator: !!organizer });
        if (open.length) deadline = setTimeout(() => {
          setAvailability({ activityId, sessions: [] });
          void refresh();
        }, Math.min(...open.map(s => Date.parse(s.closesAt) - serverNow)));
      } catch (err) {
        if (active) setAvailability({ activityId, sessions: [], error: sessionListError(err) });
      } finally { pending = false; }
    };
    void refresh();
    const timer = setInterval(refresh, 15000);
    return () => { active = false; clearInterval(timer); clearTimeout(deadline); };
  }, [activityId, registered, detail, noContestAttendance]));
  const tabs = TABS.filter(({ key }) =>
    (key !== 'attendance' || !noContestAttendance && (registered || operator)) &&
    (!campusActivity || key !== 'assignments' || Boolean(campusStaffing.data?.duties.length) || tab === key) &&
    (!campusActivity || key !== 'recruitment' || Boolean(campusStaffing.data?.positions.length) || tab === key),
  ).map((item) => ({ ...item, badge: item.key === 'attendance' && attendanceOpen ? 'Đang mở' : undefined }));
  if (contest.data?.enabled) tabs.push({ key: 'contest', label: 'Cuộc thi', badge: undefined });
  const currentTab = tabs.some((item) => item.key === tab) ? tab : 'overview';
  const showAttendanceHistory = currentTab === 'attendance' && registered;
  const attendanceHistory = useApiState(
    () => showAttendanceHistory ? fetchMyAttendance(activityId) : Promise.resolve(null),
    [activityId, showAttendanceHistory],
  );

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/activity');
  };

  const handleShare = () => {
    if (!detail) return;
    void shareClubHub('activity', detail.id, detail.title)
      .catch(() => showError('Chưa chia sẻ được hoạt động', 'Hãy thử lại.'));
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
      if (result.success) retry();
      if (result.success) Alert.alert('Đăng ký thành công', result.message);
      else showError('Chưa thể đăng ký hoạt động', result.message);
    } catch (err) {
      showError('Chưa thể đăng ký hoạt động', err);
    } finally {
      setRegistering(false);
    }
  };

  const handleCancel = async () => {
    if (!detail || cancelling || registering || !detail.registrationVersion) return;
    setCancelling(true);
    try {
      const result = await cancelRegistration(detail.id, detail.registrationVersion);
      if (result.success) {
        setTab((current) => current === 'attendance' ? 'overview' : current);
        retry();
      }
      if (result.success) Alert.alert('Đã hủy đăng ký', result.message);
      else showError('Chưa thể hủy đăng ký', result.message);
    } catch (err) {
      showError('Chưa thể hủy đăng ký', err);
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

  const reload = retry;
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
          <ErrorState title="Chưa tải được thông tin hoạt động" message={error} onRetry={retry} loading={loading} />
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
            <DetailHero
              title={detail.title}
              hubLabel={detail.hubLabel}
              color={detail.bannerColor}
              coverImageUrl={detail.coverImageUrl}
              onOpenCover={() => setSelectedImage(0)}
            />
            <DetailSummary
              detail={detail}
              onPressClub={handlePressClub}
            />

            <ActivityTimeline detail={detail} />
            <DetailTabs tabs={tabs} selected={currentTab} onSelect={setTab} />

            {currentTab === 'overview' && <OverviewTab detail={detail} />}
            {currentTab === 'rewards' && <RewardsTab key={detail.id} activity={detail} contest={contest} />}
            {currentTab === 'overview' && contest.error && <ErrorState compact title="Chưa kiểm tra được thông tin cuộc thi" message={contest.error} onRetry={contest.retry} />}
            {currentTab === 'documents' && <DocumentsTab items={detail.documents} error={resourceError} onRetry={retry} />}
            {currentTab === 'media' && <>
              <MediaThumbnails images={images} onOpen={setSelectedImage} />
              {(!images.length || resourceError || detail.media.some(({ kind }) => kind === 'video')) &&
                <MediaTab items={detail.media.filter(({ kind }) => kind === 'video')} error={resourceError} onRetry={retry} />}
            </>}
            {currentTab === 'contest' && contest.data?.enabled && <ContestTab contest={contest.data} />}
            {currentTab === 'attendance' && (
              <AssignmentTab key={detail.id} activityId={activityId} sessions={sessions}
                loadingSessions={!currentAvailability} loadError={currentAvailability?.error}
                history={showAttendanceHistory ? attendanceHistory : undefined}
                onReloadSession={() => { attendanceHistory.retry(); reload(); }} />
            )}
            {(currentTab === 'assignments' || currentTab === 'recruitment') && (campusActivity
              ? <CampusStaffingPanel key={`${detail.id}:${currentTab}`} activityId={detail.id} mode={currentTab} staffing={campusStaffing} />
              : <StaffingTab key={`${detail.id}:${currentTab}`} activityId={detail.id} mode={currentTab} />)}
          </ScrollView>

          <BottomActionBar register={registerState} onRegister={handleRegister} onCancel={requestCancelConfirmation} />
          <DetailMediaViewer images={images} selected={selectedImage} onSelect={setSelectedImage} onClose={() => setSelectedImage(null)} />
        </>
      )}
    </View>
  );
}

function readDetailTab(value: string | undefined): DetailTabKey {
  if (value === 'contest') return 'contest';
  return TABS.find(({ key }) => key === value)?.key ?? 'overview';
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F5FA' },
  content: { paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  notFound: { fontSize: 14, color: '#6B7280' },
});
