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
import { useApiState } from '@/hooks/useApiState';
import { useAuth } from '@/providers/AuthProvider';
import { fetchClubDetail } from '@/services/clubs';
import { shareClubHub } from '@/services/clubHubLinks';
import { fetchMyClubMemberships } from '@/services/myClubs';
import type { ApplyState } from '@/types/clubDetail';

export default function ClubDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const clubId = String(id ?? '');
  const { user } = useAuth();

  const [applied, setApplied] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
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
    shareClubHub('club', clubId, club.name);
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
          <ErrorState message={error} onRetry={retry} loading={loading} />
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
            />
            <ClubSummary club={club} />
            <AboutCard heading={club.aboutHeading} text={club.aboutText} hashtags={club.hashtags} />
            <AboutCard heading="Nội quy CLB" text={club.rules || 'CLB chưa công bố nội quy.'} hashtags={[]} />
            {club.membershipRequirements ? <AboutCard heading="Điều kiện tham gia" text={club.membershipRequirements} hashtags={[]} /> : null}
            {club.links.map((url) => <Text key={url} style={styles.link} accessibilityRole="link" onPress={() => void Linking.openURL(url).catch(() => Alert.alert('Không mở được liên kết'))}>{url}</Text>)}
            <MeetCard info={club.meet} />
            <UpcomingEventsCard
              events={club.upcomingEvents}
              onPressEvent={(e) =>
                router.push({ pathname: '/event/[id]', params: { id: e.id } })
              }
              onPressAll={() => router.push({ pathname: '/activity', params: { clubId, clubName: club.name } })}
            />
            <LeadersCard leaders={club.leaders} />
          </ScrollView>

          <ClubActionBar apply={applyState} onApply={handleApply} />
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
