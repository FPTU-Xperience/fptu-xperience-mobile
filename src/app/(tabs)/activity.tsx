// app/(tabs)/activity.tsx
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import EventCard from '@/components/activity/EventCard';
import AchievementMissionPanel from '@/components/activity/AchievementMissionPanel';
import ErrorState from '@/components/common/ErrorState';
import EmptyState from '@/components/common/EmptyState';
import { useErrorNotice } from '@/providers/ErrorNoticeProvider';
import FilterChips from '@/components/common/FilterChips';
import InfiniteListFooter from '@/components/common/InfiniteListFooter';
import ListScreenLayout from '@/components/common/ListScreenLayout';
import ScreenHeader from '@/components/common/ScreenHeader';
import SearchBar from '@/components/common/SearchBar';
import SegmentedControl from '@/components/common/SegmentedControl';
import { useInfiniteList } from '@/hooks/useInfiniteList';
import { getApiErrorMessage } from '@/services/apiClient';
import {
  cancelRegistration,
  fetchActivities,
  registerForActivity,
} from '@/services/activities';
import { fetchSchedule } from '@/services/schedule';
import type { ActivityEvent, ActivityFeed, ActivityScope, FilterKey } from '@/types/activity';
import type { ScheduleEvent } from '@/types/schedule';

const PAGE_SIZE = 6;
const VIEWS = [{ key: 'activities', label: 'Hoạt động' }, { key: 'recruitment', label: 'Tuyển nhân sự' }, { key: 'quests', label: 'Nhiệm vụ' }] as const;
const SCOPES: { key: ActivityScope; label: string }[] = [
  { key: 'all', label: 'Mọi phạm vi' },
  { key: 'campus', label: 'Cấp trường' },
  { key: 'club', label: 'CLB' },
  { key: 'internal', label: 'Nội bộ CLB' },
];

export default function ActivityScreen() {
  const router = useRouter();
  const { view, questId, clubId, clubName } = useLocalSearchParams<{ view?: string; questId?: string; clubId?: string; clubName?: string }>();
  const clubFilter = clubId && /^[1-9]\d*$/.test(clubId) && Number.isSafeInteger(Number(clubId)) ? Number(clubId) : undefined;
  const mode = view === 'quests' || view === 'recruitment' ? view : 'activities';
  return (
    <ListScreenLayout title="Hoạt động">
      <View style={styles.viewSwitcher}>
        <SegmentedControl options={[...VIEWS]} selected={mode} onSelect={(next) => router.setParams({ view: next, questId: '' })} />
      </View>
      <View style={styles.directory}>
        {mode === 'quests' ? <AchievementMissionPanel questId={questId} clearQuest={() => router.setParams({ questId: '' })} />
          : <ActivityDirectory key={`${mode}:${clubFilter ?? 'all'}`} clubId={clubFilter} clubName={clubName} recruitmentOnly={mode === 'recruitment'} />}
      </View>
    </ListScreenLayout>
  );
}

function ActivityDirectory({ clubId, clubName, recruitmentOnly }: { clubId?: number; clubName?: string; recruitmentOnly: boolean }) {
  const showError = useErrorNotice();
  const router = useRouter();
  const [keyword, setKeyword] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [scope, setScope] = useState<ActivityScope>('all');
  const [registrationLoadingId, setRegistrationLoadingId] = useState<string | null>(null);
  const [registrationOverrides, setRegistrationOverrides] = useState<Record<string, Partial<Pick<ActivityEvent, 'isRegistered' | 'registrationVersion' | 'canCancelRegistration'>>>>({});

  // Debounce từ khoá 250ms.
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedKeyword(keyword), 250);
    return () => clearTimeout(timer);
  }, [keyword]);

  const [scheduleMap, setScheduleMap] = useState<Record<string, Pick<ScheduleEvent, 'isRegistered' | 'registrationVersion' | 'canCancelRegistration'>>>({});

  const {
    items: events,
    meta,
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
  } = useInfiniteList<ActivityEvent, ActivityFeed>(
    async (cursor) => {
      const res = await fetchActivities({
        clubId,
        keyword: debouncedKeyword,
        filter,
        scope,
        cursor,
        limit: PAGE_SIZE,
        recruitmentOnly,
      });
      return {
        items: res.events,
        nextCursor: res.nextCursor ?? null,
        meta: res,
      };
    },
    [clubId, debouncedKeyword, filter, scope, recruitmentOnly],
    { keyOf: (e) => e.id, getErrorMessage: getApiErrorMessage },
  );

  const loadRegistrationStatus = useCallback(async () => {
    if (recruitmentOnly) return;
    try {
      const schedule = await fetchSchedule({ limit: 100 });
      const next: Record<string, Pick<ScheduleEvent, 'isRegistered' | 'registrationVersion' | 'canCancelRegistration'>> = {};
      // Gộp cả 3 nguồn (sắp tới / đang diễn ra / đã tham gia) để hoạt động
      // user đã tham gia + chờ check-in vẫn được đánh dấu "Đã đăng ký".
      for (const event of [
        ...schedule.upcomingThisWeek,
        ...schedule.live,
        ...schedule.attended,
      ]) {
        next[event.id] = {
          isRegistered: event.isRegistered,
          registrationVersion: event.registrationVersion,
          canCancelRegistration: event.canCancelRegistration,
        };
      }
      setScheduleMap(next);
    } catch {
      // Activity feed vẫn hiển thị được nếu schedule endpoint lỗi.
    }
  }, [recruitmentOnly]);

  useEffect(() => {
    const task = Promise.resolve().then(loadRegistrationStatus);
    return () => {
      void task;
    };
  }, [loadRegistrationStatus]);

  // Tab Activity được giữ nguyên khi user chuyển tab → trạng thái đăng ký có
  // thể bị cũ (vd đăng ký ở màn chi tiết rồi quay về). Khi tab nhận lại focus,
  // đồng bộ lại trạng thái từ schedule API + làm mới danh sách. Bỏ qua lần focus
  // đầu (effect ở trên đã fetch khi mount) — dùng ref đếm lần focus.
  const focusCount = useRef(0);
  useFocusEffect(
    useCallback(() => {
      focusCount.current += 1;
      if (focusCount.current > 1) {
        loadRegistrationStatus();
        refresh();
      }
    }, [loadRegistrationStatus, refresh]),
  );

  const displayedEvents = useMemo(
    () => (meta?.scope === scope ? events : []).map((event) => ({
      ...event,
      ...(scheduleMap[event.id] ?? {}),
      ...(registrationOverrides[event.id] ?? {}),
    })),
    [events, meta?.scope, registrationOverrides, scheduleMap, scope],
  );

  const openDetail = (event: ActivityEvent) => {
    router.push({ pathname: '/event/[id]', params: { id: event.id, ...(recruitmentOnly ? { tab: 'recruitment' } : {}) } });
  };

  const handleRegistration = (event: ActivityEvent) => {
    if (registrationLoadingId) return;
    if (event.isRegistered) {
      if (!event.canCancelRegistration || !event.registrationVersion) return;
      Alert.alert('Xác nhận hủy đăng ký', `Bạn muốn hủy đăng ký ${event.title}?`, [
        { text: 'Giữ đăng ký', style: 'cancel' },
        { text: 'Hủy đăng ký', style: 'destructive', onPress: () => void cancel(event) },
      ]);
      return;
    }
    if (event.canRegister) void register(event);
  };

  const register = async (event: ActivityEvent) => {
    setRegistrationLoadingId(event.id);
    try {
      const result = await registerForActivity(event.id);
      if (result.success) {
        await loadRegistrationStatus();
        setRegistrationOverrides((current) => {
          const next = { ...current };
          delete next[event.id];
          return next;
        });
      }
      if (result.success) Alert.alert('Đăng ký thành công', result.message);
      else showError('Chưa thể đăng ký hoạt động', result.message);
    } catch (err) {
      showError('Chưa thể đăng ký hoạt động', err);
    } finally {
      setRegistrationLoadingId(null);
    }
  };

  const cancel = async (event: ActivityEvent) => {
    if (!event.registrationVersion) return;
    setRegistrationLoadingId(event.id);
    try {
      const result = await cancelRegistration(event.id, event.registrationVersion);
      if (result.success) {
        setRegistrationOverrides((current) => ({
          ...current,
          [event.id]: { isRegistered: false, registrationVersion: null, canCancelRegistration: false },
        }));
        await loadRegistrationStatus();
      }
      if (result.success) Alert.alert('Đã hủy đăng ký', result.message);
      else showError('Chưa thể hủy đăng ký', result.message);
    } catch (err) {
      showError('Chưa thể hủy đăng ký', err);
    } finally {
      setRegistrationLoadingId(null);
    }
  };

  // Truyền dạng element (không phải component) để ô tìm kiếm không bị mất focus khi gõ
  const header = (
    <View>
      <ScreenHeader campus={meta?.campus} title={recruitmentOnly ? 'Hoạt động đang tuyển nhân sự' : 'Tất cả hoạt động'} />
      <SearchBar
        value={keyword}
        onChangeText={setKeyword}
        placeholder="Tên hoạt động, địa điểm hoặc CLB…"
      />
      {meta && <FilterChips filters={meta.filters} selected={filter} onSelect={setFilter} />}
      {clubId && <Text style={styles.empty}>Hoạt động của {clubName || 'CLB đã chọn'}</Text>}
      {clubId && <FilterChips filters={[{ key: 'all', label: 'Xóa bộ lọc CLB' }]} selected=""
        onSelect={() => router.setParams({ clubId: '', clubName: '' })} />}
      <FilterChips filters={clubId ? SCOPES.filter(({ key }) => key !== 'campus') : SCOPES} selected={scope} onSelect={setScope} />

      <View style={styles.summary}>
        <View style={styles.summaryLeft}>
          <View style={styles.dot} />
          <Text style={styles.summaryText}>
            {meta?.scope === scope && meta.total !== undefined
              ? `${meta.total} ${recruitmentOnly ? 'hoạt động đang tuyển' : 'hoạt động để khám phá'}`
              : recruitmentOnly ? 'Các vị trí đang tuyển' : 'Hoạt động phù hợp'}
          </Text>
        </View>
      </View>
    </View>
  );

  const empty = error ? (
    <ErrorState title={recruitmentOnly ? 'Chưa tải được đợt tuyển nhân sự' : 'Chưa tải được hoạt động'}
      message={error} onRetry={retry} loading={loading} />
  ) : loading ? (
    <ActivityIndicator color="#F97316" style={styles.loader} />
  ) : (
    <EmptyState title={recruitmentOnly ? 'Chưa có hoạt động đang tuyển phù hợp' : 'Không tìm thấy hoạt động phù hợp'} />
  );

  return (
      <FlatList
        data={displayedEvents}
        extraData={`${loading}-${registrationLoadingId}-${scheduleMap}`}
        keyExtractor={(e) => e.id}
        renderItem={({ item }) => (
          <View style={[styles.item, loading && styles.dim]}>
            <EventCard
              event={item}
              onPressDetail={openDetail}
              detailLabel={recruitmentOnly ? 'Xem vị trí cần tuyển' : undefined}
              onRegistration={recruitmentOnly ? undefined : handleRegistration}
              registrationLoading={registrationLoadingId === item.id}
            />
          </View>
        )}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={
          <InfiniteListFooter
            loadingMore={loadingMore}
            moreError={moreError}
            hasMore={hasMore}
            hasItems={displayedEvents.length > 0}
            onRetry={retryMore}
          />
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor="#F97316"
            colors={['#F97316']}
          />
        }
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={7}
        contentContainerStyle={styles.content}
      />
  );
}

const Separator = () => <View style={styles.separator} />;

const styles = StyleSheet.create({
  viewSwitcher: { flexShrink: 0, paddingBottom: 6 },
  directory: { flex: 1, minHeight: 0 },
  // chừa chỗ cho custom tab bar + nút nổi ở giữa
  content: { paddingBottom: 140 },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 16,
    marginBottom: 12,
  },
  summaryLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#F97316' },
  summaryText: { fontSize: 12, color: '#6B7280' },
  item: { paddingHorizontal: 22 },
  separator: { height: 22 },
  dim: { opacity: 0.5 },
  loader: { marginTop: 40 },
  empty: { textAlign: 'center', color: '#9CA3AF', marginTop: 40 },
});
