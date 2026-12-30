// app/(tabs)/schedule.tsx
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import ErrorState from '@/components/common/ErrorState';
import ClubHubAction from '@/components/common/ClubHubAction';
import InfiniteListFooter from '@/components/common/InfiniteListFooter';
import ListScreenLayout from '@/components/common/ListScreenLayout';
import ScreenHeader from '@/components/common/ScreenHeader';
import SegmentedControl from '@/components/common/SegmentedControl';
import SectionHeader from '@/components/common/SectionHeader';
import EmptySchedule from '@/components/schedule/EmptySchedule';
import ScheduleItem from '@/components/schedule/ScheduleItem';
import ScheduleTabs from '@/components/schedule/ScheduleTabs';
import MyContestSchedule from '@/components/schedule/MyContestSchedule';
import { useInfiniteList } from '@/hooks/useInfiniteList';
import { useAuth } from '@/providers/AuthProvider';
import { getApiErrorMessage } from '@/services/apiClient';
import { fetchSchedule } from '@/services/schedule';
import type { ScheduleEvent, ScheduleFeed, ScheduleTabKey } from '@/types/schedule';

const PAGE_SIZE = 5;

export default function ScheduleScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [view, setView] = useState<'events' | 'contests'>('events');
  // null = user CHƯA bấm tab → dùng tab mặc định (tính dẫn xuất dưới).
  // Một khi user chọn, giữ theo lựa chọn của user (không bị đè khi reload).
  const [tab, setTab] = useState<ScheduleTabKey | null>(null);

  const {
    items: upcoming,
    meta: feed,
    hasMore,
    loading,
    refreshing,
    loadingMore,
    error,
    moreError,
    loadMore,
    refresh,
    retry,
    retryMore,
  } = useInfiniteList<ScheduleEvent, ScheduleFeed>(
    async (cursor) => {
      const res = await fetchSchedule({ cursor, limit: PAGE_SIZE });
      return { items: res.upcomingThisWeek, nextCursor: res.nextCursor ?? null, meta: res };
    },
    [],
    { keyOf: (e) => e.id, getErrorMessage: getApiErrorMessage },
  );

  // Screen tab được giữ trong navigation stack. Khi quay lại từ màn chi tiết
  // (ví dụ vừa đăng ký hoạt động), tải lại lịch để không cần kéo refresh thủ công.
  // Bỏ qua lần focus đầu vì useInfiniteList đã tải dữ liệu khi mount.
  const focusCount = useRef(0);
  useFocusEffect(
    useCallback(() => {
      focusCount.current += 1;
      if (focusCount.current > 1) refresh();
    }, [refresh]),
  );

  // Tab mặc định: có hoạt động "đang diễn ra" → về tab "Đang diễn ra",
  // không thì "Sắp tới". Tính dẫn xuất trong render (không dùng effect).
  const defaultTab: ScheduleTabKey = feed?.live.length ? 'live' : 'upcoming';
  const activeTab = tab ?? defaultTab;

  const openDetail = (event: ScheduleEvent) => {
    router.push({ pathname: '/event/[id]', params: { id: event.id } });
  };

  const goToActivities = () => router.push('/activity');

  const upcomingCount = upcoming.length;
  const liveCount = feed?.live.length ?? 0;
  const attendedCount = feed?.attended.length ?? 0;

  const header = (
    <View>
      <ScreenHeader
        campus={feed?.campus}
        // eyebrow="KHÔNG GIAN CỦA BẠN"
        title="Lịch trình của tôi"
      />
      <SegmentedControl options={[{ key: 'events', label: 'Lịch hoạt động' }, { key: 'contests', label: 'Cuộc thi' }]}
        selected={view} onSelect={setView} />
      {view === 'events' && <>
      <View style={styles.studyScheduleAction}>
        <ClubHubAction label="Lịch học cá nhân" path="/study-schedule" />
      </View>

      <ScheduleTabs
        tabs={[
          { key: 'upcoming', label: 'Sắp tới', count: upcomingCount },
          { key: 'live', label: 'Đang diễn ra', count: feed?.sourceErrors?.live ? undefined : liveCount },
          { key: 'attended', label: 'Đã tham gia', count: feed?.sourceErrors?.attended ? undefined : attendedCount },
        ]}
        selected={activeTab}
        onSelect={setTab}
      />
      </>}
    </View>
  );

  const upcomingList = (
    <FlatList
      data={upcoming}
      extraData={loading}
      keyExtractor={(e) => e.id}
      renderItem={({ item }) => (
        <View style={[styles.item, loading && styles.dim]}>
          <ScheduleItem event={item} onPressDetail={openDetail} />
        </View>
      )}
      ItemSeparatorComponent={Separator}
      ListHeaderComponent={
        upcoming.length > 0 ? (
          <SectionHeader title="HOẠT ĐỘNG SẮP TỚI" right={`${upcomingCount} sự kiện`} />
        ) : undefined
      }
      ListEmptyComponent={
        error ? (
          <ErrorState title="Chưa tải được lịch trình" message={error} onRetry={retry} loading={loading} />
        ) : loading ? (
          <ActivityIndicator color="#F97316" style={styles.loader} />
        ) : (
          <EmptySchedule onPressExplore={goToActivities} />
        )
      }
      ListFooterComponent={
        <InfiniteListFooter
          loadingMore={loadingMore}
          moreError={moreError}
          hasMore={hasMore}
          hasItems={upcoming.length > 0}
          onRetry={retryMore}
        />
      }
      onEndReached={loadMore}
      onEndReachedThreshold={0.5}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#F97316" colors={['#F97316']} />
      }
      showsVerticalScrollIndicator={false}
      initialNumToRender={4}
      maxToRenderPerBatch={4}
      windowSize={7}
      contentContainerStyle={styles.content}
    />
  );

  const liveList = (
    <ScrollView contentContainerStyle={styles.content}>
      <SectionHeader title="ĐANG DIỄN RA" right={feed?.sourceErrors?.live || error ? undefined : `${liveCount} sự kiện`} />
      {error || feed?.sourceErrors?.live ? (
        <ErrorState title="Chưa tải được hoạt động đang diễn ra" message={error || feed?.sourceErrors?.live || ''} onRetry={retry} loading={loading} />
      ) : loading ? <ActivityIndicator color="#F97316" style={styles.loader} /> : liveCount > 0 ? (
        <View style={styles.list}>
          {(feed?.live ?? []).map((e) => (
            <ScheduleItem key={e.id} event={e} onPressDetail={openDetail} />
          ))}
        </View>
      ) : (
        <Text style={styles.empty}>Hiện không có hoạt động nào đang diễn ra.</Text>
      )}
    </ScrollView>
  );

  const attendedList = (
    <ScrollView contentContainerStyle={styles.content}>
      <SectionHeader title="HOẠT ĐỘNG ĐÃ THAM GIA" right={feed?.sourceErrors?.attended || error ? undefined : `${attendedCount} sự kiện`} />
      {error || feed?.sourceErrors?.attended ? (
        <ErrorState title="Chưa tải được hoạt động đã tham gia" message={error || feed?.sourceErrors?.attended || ''} onRetry={retry} loading={loading} />
      ) : loading ? <ActivityIndicator color="#F97316" style={styles.loader} /> : attendedCount > 0 ? (
        <View style={styles.list}>
          {(feed?.attended ?? []).map((e) => (
            <ScheduleItem key={e.id} event={e} onPressDetail={openDetail} />
          ))}
        </View>
      ) : (
        <Text style={styles.empty}>Bạn chưa tham gia hoạt động nào</Text>
      )}
    </ScrollView>
  );

  return (
    <ListScreenLayout title="Lịch trình">
      {header}
      {view === 'contests' && user ? <MyContestSchedule userId={String(user.id)} />
        : activeTab === 'upcoming' ? upcomingList : activeTab === 'live' ? liveList : attendedList}
    </ListScreenLayout>
  );
}

const Separator = () => <View style={styles.separator} />;

const styles = StyleSheet.create({
  studyScheduleAction: { paddingHorizontal: 16 },
  // chừa chỗ cho custom tab bar + nút nổi ở giữa
  content: { paddingBottom: 140 },
  list: { paddingHorizontal: 16, gap: 12 },
  item: { paddingHorizontal: 16 },
  separator: { height: 12 },
  dim: { opacity: 0.5 },
  loader: { marginTop: 40 },
  empty: { textAlign: 'center', color: '#9CA3AF', marginTop: 24 },
});
