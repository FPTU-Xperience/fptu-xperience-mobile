// app/(tabs)/my-clubs.tsx
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text } from 'react-native';

import ApplicationsCard from '@/components/my-clubs/ApplicationsCard';
import FeaturedClubs from '@/components/my-clubs/FeaturedClubs';
import MyClubCard from '@/components/my-clubs/MyClubCard';
import DotPagination from '@/components/common/DotPagination';
import SegmentedControl from '@/components/common/SegmentedControl';
import JoinForm from '@/components/club-detail/JoinForm';
import ErrorState from '@/components/common/ErrorState';
import ClubHubAction from '@/components/common/ClubHubAction';
import Card from '@/components/common/Card';
import ScreenLayout from '@/components/common/ScreenLayout';
import { useApiState } from '@/hooks/useApiState';
import { useAuth } from '@/providers/AuthProvider';
import { fetchMyClubs } from '@/services/myClubs';
import { openClubHub, shareClubHub } from '@/services/clubHubLinks';
import { useErrorNotice } from '@/providers/ErrorNoticeProvider';
import type { FeaturedClub, MyClub } from '@/types/myClubs';

export default function MyClubsScreen() {
  const showError = useErrorNotice();
  const router = useRouter();
  const { user } = useAuth();

  const [joinTarget, setJoinTarget] = useState<FeaturedClub | null>(null);
  const [view, setView] = useState<'applications' | 'clubs'>('applications');
  const [page, setPage] = useState(1);

  const {
    data: feed,
    loading,
    error,
    hasError,
    retry,
  } = useApiState(fetchMyClubs, [user?.id, user?.campus]);

  const openClub = (id: string) => router.push({ pathname: '/club/[id]', params: { id } });
  const enterClub = (club: MyClub) => {
    if (club.code) void openClubHub(`/my-clubs/${encodeURIComponent(club.code)}`)
      .catch(() => showError('Chưa mở được không gian CLB', 'Hãy thử lại.'));
    else openClub(club.id);
  };
  const pageCount = Math.ceil((feed?.clubs.length ?? 0) / 4);
  const currentPage = Math.max(1, Math.min(page, pageCount));

  /** Mở form gia nhập cho CLB đang tuyển (quyết định scope #1). */
  const handleJoin = (club: FeaturedClub) => {
    setJoinTarget(club);
  };

  const pendingIds = new Set(
    (feed?.applications ?? []).filter((a) => a.result === 'pending').map((a) => a.clubId),
  );

  return (
    <ScreenLayout title="Đơn của tôi">
      <SegmentedControl options={[{ key: 'applications', label: 'Đơn của tôi' }, { key: 'clubs', label: 'CLB của tôi' }]}
        selected={view} onSelect={setView} />
      {view === 'applications' && <Card>
        <ClubHubAction label="Quản lý và rút đơn gia nhập" path="/my-clubs?section=applications" />
        <ClubHubAction label="Phản hồi đề cử Chủ nhiệm" path="/my-clubs?section=nominations" />
        <ClubHubAction label="Đăng ký thành lập CLB" path="/my-clubs?section=formation" />
      </Card>}

        {hasError && error ? (
          <ErrorState title="Chưa tải được CLB và đơn của bạn" message={error} onRetry={retry} loading={loading} />
        ) : !feed ? (
          <ActivityIndicator color="#F97316" style={styles.loader} />
        ) : view === 'clubs' ? <>
          {feed.clubs.slice((currentPage - 1) * 4, currentPage * 4).map((club) => <MyClubCard key={club.id} club={club}
            onPressDetail={(entry) => openClub(entry.id)}
            onEnter={enterClub} onPressActivity={(id) => router.push({ pathname: '/event/[id]', params: { id } })}
            onShare={(entry) => void shareClubHub('club', entry.id, entry.name)
              .catch(() => showError('Chưa chia sẻ được CLB', 'Hãy thử lại.'))} />)}
          {feed.clubs.length === 0 && <Text style={styles.empty}>Bạn chưa tham gia CLB nào.</Text>}
          <DotPagination page={currentPage} count={pageCount} onChange={setPage} />
        </> : (
          <>
            <ApplicationsCard
              applications={feed.applications}
              approvedClubs={feed.clubs}
              onFindClubs={() => router.navigate('/allClubs')}
              onOpenApplication={(id, result) => {
                const club = result === 'approved' ? feed.clubs.find((row) => row.id === id) : undefined;
                if (club) enterClub(club);
                else openClub(id);
              }}
            />

            {feed.featuredError ? <ErrorState compact title="Chưa tải được CLB đang tuyển" message={feed.featuredError} onRetry={retry} /> : <FeaturedClubs
              clubs={feed.featured}
              pendingIds={pendingIds}
              joiningId={null}
              onPressClub={(c) => openClub(c.id)}
              onJoin={handleJoin}
              onPressAll={() => router.navigate('/allClubs')}
            />}
          </>
        )}

      <JoinForm
        visible={joinTarget !== null}
        clubId={joinTarget?.id ?? ''}
        clubName={joinTarget?.name ?? ''}
        user={user}
        onClose={() => setJoinTarget(null)}
        onSuccess={() => {
          // Nạp lại danh sách từ API (nguồn sự thật) — hồ sơ đang chờ sẽ
          // xuất hiện trong tab "Đang chờ" sau khi gửi.
          retry();
          Alert.alert('Đã gửi đơn', 'Hồ sơ của bạn đã được gửi tới ban chủ nhiệm CLB.');
        }}
      />
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: 40 },
  empty: { textAlign: 'center', color: '#9CA3AF', marginTop: 32 },
});
