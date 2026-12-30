// app/club/[id].tsx
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import AboutCard from '@/components/club-detail/AboutCard';
import ClubActionBar from '@/components/club-detail/ClubActionBar';
import ClubHero from '@/components/club-detail/ClubHero';
import ClubSummary from '@/components/club-detail/ClubSummary';
import ClubTopBar from '@/components/club-detail/ClubTopBar';
import JoinForm from '@/components/club-detail/JoinForm';
import LeadersCard from '@/components/club-detail/LeadersCard';
import MeetCard from '@/components/club-detail/MeetCard';
import UpcomingEventsCard from '@/components/club-detail/UpcomingEventsCard';
import ErrorState from '@/components/common/ErrorState';
import Card from '@/components/common/Card';
import ClubRewardCards from '@/components/common/ClubRewardCards';
import { buildGallery, DetailMediaViewer, MediaThumbnails } from '@/components/common/DetailMediaGallery';
import ClubMissions from '@/components/club-detail/ClubMissions';
import ClubContestList from '@/components/club-detail/ClubContestList';
import DetailTabs from '@/components/event-detail/DetailTabs';
import { useApiState } from '@/hooks/useApiState';
import { useAuth } from '@/providers/AuthProvider';
import { useErrorNotice } from '@/providers/ErrorNoticeProvider';
import { fetchClubDetail, fetchClubImages } from '@/services/clubs';
import { shareClubHub } from '@/services/clubHubLinks';
import { fetchMyClubMemberships } from '@/services/myClubs';
import type { ApplyState } from '@/types/clubDetail';

const tabs = [
  { key: 'overview', label: 'Tổng quan' },
  { key: 'about', label: 'Giới thiệu' },
  { key: 'activities', label: 'Hoạt động' },
  { key: 'membership', label: 'Điều kiện và nội quy' },
  { key: 'rewards', label: 'Phần thưởng' },
  { key: 'missions', label: 'Nhiệm vụ' },
  { key: 'contact', label: 'Liên hệ' },
] as const;
type ClubTab = (typeof tabs)[number]['key'];

export default function ClubDetailScreen() {
  const showError = useErrorNotice();
  const router = useRouter();
  const { id, tab: requestedTab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const clubId = String(id ?? '');
  const { user } = useAuth();

  const [applied, setApplied] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [tab, setTab] = useState<ClubTab>(() => tabs.find(({ key }) => key === requestedTab)?.key ?? 'overview');
  const [selectedImage, setSelectedImage] = useState<number | null>(null);
  // Trạng thái membership của user ở CLB này. 'loading' = đang preflight (chặn
  // mở form để tránh race tạo đơn trùng); 'error' = không xác định được → cho
  // phép mở (rào cản cuối cùng là 409 phía server).
  const [membership, setMembership] = useState<
    'loading' | 'pending' | 'member' | 'none' | 'error'
  >('loading');

  const { data: club, loading, error, hasError, retry } = useApiState(
    () => fetchClubDetail(clubId),
    [clubId],
  );
  const media = useApiState(() => /^[1-9]\d*$/.test(clubId) ? fetchClubImages(clubId) : Promise.resolve([]), [clubId]);
  const images = club ? buildGallery({ url: club.coverImageUrl ?? '', title: `Ảnh bìa ${club.name}` }, [
    club.logoUrl ? { url: club.logoUrl, title: `Logo ${club.name}` } : null, ...(media.data ?? []),
  ]) : [];

  // Preflight: xác định user có đơn chờ (PENDING/INVITED) hay đã là thành viên
  // (APPROVED) ở CLB này để CHẶN nộp đơn trùng trước khi mở form. Reset về
  // 'loading' khi clubId đổi — ở render (pattern state-on-prop-change), không
  // set đồng bộ trong effect (tránh cascading renders).
  const [prevClubId, setPrevClubId] = useState(clubId);
  if (prevClubId !== clubId) {
    setPrevClubId(clubId);
    setMembership('loading');
    setApplied(false);
    setJoinOpen(false);
    setTab('overview');
    setSelectedImage(null);
  }
  useEffect(() => {
    let active = true;
    fetchMyClubMemberships()
      .then((memberships) => {
        if (!active) return;
        const match = (memberships ?? []).find((m) => String(m.clubId) === clubId);
        const s = (match?.status ?? '').trim().toUpperCase();
        if (s === 'PENDING' || s === 'INVITED') setMembership('pending');
        else if (s === 'APPROVED') setMembership('member');
        else setMembership('none');
      })
      .catch(() => {
        if (!active) return;
        setMembership('error');
      });
    return () => {
      active = false;
    };
  }, [clubId]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/allClubs');
  };

  const handleShare = () => {
    if (!club) return;
    void shareClubHub('club', clubId, club.name).catch(() => showError('Chưa chia sẻ được CLB', 'Hãy thử lại.'));
  };

  /** Mở form gia nhập (quyết định scope #1) thay vì nộp 1 chạm. */
  const handleApply = () => {
    if (!club || applied || membership !== 'none') return;
    setJoinOpen(true);
  };

  const applyState: ApplyState = {
    applied,
    loading: membership === 'loading',
    disabled:
      (club ? !club.recruiting : false) || membership === 'loading' || membership === 'error',
    pending: membership === 'pending' || applied,
    member: membership === 'member',
  };

  return (
    <View style={styles.root}>
      <ClubTopBar
        campusLabel={club?.campusLabel ?? ''}
        onBack={goBack}
        onShare={handleShare}
      />

      {hasError && error ? (
        <View style={styles.center}>
          <ErrorState title="Chưa tải được thông tin CLB" message={error} onRetry={retry} loading={loading} />
        </View>
      ) : loading && !club ? (
        <ActivityIndicator color="#F97316" style={styles.center} />
      ) : !club ? (
        <View style={styles.center}>
          <Text style={styles.notFound}>Không tìm thấy câu lạc bộ</Text>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <ClubHero
              eyebrow={club.eyebrow}
              name={club.name}
              tagline={club.tagline}
              color={club.bannerColor}
              coverImageUrl={club.coverImageUrl}
              onOpenCover={() => setSelectedImage(0)}
            />
            <ClubSummary club={club} onOpenLogo={() => {
              const index = images.findIndex((image) => image.url === club.logoUrl);
              if (index >= 0) setSelectedImage(index);
            }} />
            <DetailTabs tabs={[...tabs]} selected={tab} onSelect={setTab} />
            {(tab === 'overview' || tab === 'about') && <AboutCard heading="Giới thiệu CLB" text={club.aboutText || 'CLB chưa cập nhật phần giới thiệu.'} hashtags={club.hashtags} />}
            {tab === 'about' && <>
              <MediaThumbnails images={images} onOpen={setSelectedImage} />
              {media.error && <ErrorState title="Chưa tải được thư viện ảnh của CLB" message={media.error} onRetry={media.retry} />}
            </>}
            {tab === 'membership' && <>
              <AboutCard heading="Điều kiện tham gia" text={club.membershipRequirements || 'CLB chưa công bố điều kiện tuyển thành viên.'} hashtags={[]} />
              <AboutCard heading="Nội quy CLB" text={club.rules || 'CLB chưa công bố nội quy.'} hashtags={[]} />
            </>}
            {tab === 'contact' && <>
              <MeetCard info={club.meet} />
              {club.links.length > 0 && <Card>{club.links.map((url) => <Text key={url} style={styles.link} accessibilityRole="link"
                onPress={() => void Linking.openURL(url).catch(() => showError('Chưa mở được liên kết', 'Hãy thử lại.'))}>{url}</Text>)}</Card>}
            </>}
            {(tab === 'overview' || tab === 'activities') && <UpcomingEventsCard
              events={club.upcomingEvents}
              onPressEvent={(e) =>
                router.push({ pathname: '/event/[id]', params: { id: e.id } })
              }
              onPressAll={() => router.push({ pathname: '/activity', params: { clubId, clubName: club.name } })}
            />}
            {tab === 'activities' && <ClubContestList clubId={clubId} />}
            {tab === 'overview' && <LeadersCard leaders={club.leaders} />}
            {tab === 'rewards' && <ClubRewardCards clubId={clubId} />}
            {tab === 'missions' && <ClubMissions key={clubId} clubId={Number(clubId)} />}
          </ScrollView>

          <ClubActionBar apply={applyState} onApply={handleApply} />
          <DetailMediaViewer images={images} selected={selectedImage} onSelect={setSelectedImage} onClose={() => setSelectedImage(null)} />
        </>
      )}

      <JoinForm
        visible={joinOpen}
        clubId={clubId}
        clubName={club?.name ?? ''}
        user={user}
        onClose={() => setJoinOpen(false)}
        onSuccess={() => {
          setApplied(true);
          Alert.alert('Đã gửi hồ sơ', 'Hồ sơ của bạn đã được gửi tới ban chủ nhiệm CLB.');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F5FA' },
  content: { paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  link: { marginHorizontal: 16, marginVertical: 6, color: '#C2410C', fontWeight: '600' },
  notFound: { fontSize: 14, color: '#6B7280' },
});
