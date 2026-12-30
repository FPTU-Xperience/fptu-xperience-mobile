// app/(tabs)/explore.tsx
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ScrollViewInstance } from 'react-native';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import ErrorState from '@/components/common/ErrorState';
import FilterChips from '@/components/common/FilterChips';
import ScreenLayout from '@/components/common/ScreenLayout';
import SearchBar from '@/components/common/SearchBar';
import DiscoverSectionTitle from '@/components/discover/DiscoverSectionTitle';
import HeroCard from '@/components/discover/HeroCard';
import Pagination from '@/components/discover/Pagination';
import RecoClubCard from '@/components/discover/RecoClubCard';
import RecoEventCard from '@/components/discover/RecoEventCard';
import { useApiState } from '@/hooks/useApiState';
import { useAuth } from '@/providers/AuthProvider';
import { fetchRecoBase, fetchRecoClubs, fetchRecommendedIds, selectRecoClubsSection, selectRecoEvents } from '@/services/recommendation';
import type { RecoClubCategoryKey, RecoEventFilterKey } from '@/types/recommendation';

export default function ExploreScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [eventStatus, setEventStatus] = useState<RecoEventFilterKey>('upcoming');
  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState<RecoClubCategoryKey>('all');
  const [page, setPage] = useState(1);

  // Ref của ScrollView (nội dung tab) để cuộn về đầu phần CLB khi đổi trang.
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  // Vị trí (y) của đầu section "Câu lạc bộ dành cho bạn", đo khi layout.
  const clubsTopRef = useRef(0);
  const onClubsLayout = (e: { nativeEvent: { layout: { y: number } } }) => {
    clubsTopRef.current = e.nativeEvent.layout.y;
  };
  const scrollToClubsRef = useRef(false);

  const base = useApiState(fetchRecoBase, [user?.id]);
  const clubs = useApiState(fetchRecoClubs, [user?.id]);
  const eventRanking = useApiState(() => fetchRecommendedIds('activities'), [user?.id]);
  const clubRanking = useApiState(() => fetchRecommendedIds('clubs'), [user?.id]);
  const clubPage = useMemo(
    () => clubs.data ? selectRecoClubsSection(clubs.data, clubRanking.data ?? undefined, { keyword, category, page }) : null,
    [clubs.data, clubRanking.data, keyword, category, page],
  );

  const changeKeyword = (text: string) => {
    setKeyword(text);
    setPage(1);
  };

  const changeCategory = (key: RecoClubCategoryKey) => {
    setCategory(key);
    setPage(1);
  };

  const changePage = (next: number) => {
    if (
      clubPage &&
      next >= 1 &&
      next <= clubPage.pagination.pageCount
    ) {
      scrollToClubsRef.current = true;
      setPage(next);
    }
  };

  // Cuộn sau khi bố cục trang mới đã cập nhật.
  useEffect(() => {
    if (!clubPage || !scrollToClubsRef.current) return;
    scrollToClubsRef.current = false;
    const id = setTimeout(() => {
      scrollRef.current?.scrollTo({ y: clubsTopRef.current, animated: true });
    }, 50);
    return () => clearTimeout(id);
  }, [clubPage]);

  const events = selectRecoEvents(base.data?.events.items ?? [], eventRanking.data ?? undefined, eventStatus);

  // Section CLB tự quản lý trạng thái (loading/error) của riêng nó.
  const renderClubsSection = () => {
    if (clubs.hasError && clubs.error) {
      return (
        <View style={styles.clubSection}>
          <ErrorState title="Chưa tải được câu lạc bộ" message={clubs.error}
            onRetry={() => { clubs.retry(); clubRanking.retry(); }} loading={clubs.loading} />
        </View>
      );
    }
    if (!clubPage) {
      return (
        <View style={styles.clubSection}>
          <ActivityIndicator color="#F97316" style={styles.sectionLoader} />
        </View>
      );
    }
    return (
      <>
        <SearchBar
          value={keyword}
          onChangeText={changeKeyword}
          placeholder="Tìm câu lạc bộ theo tên, lĩnh vực..."
        />
        <FilterChips
          filters={clubPage.filters}
          selected={category}
          onSelect={changeCategory}
        />
        <View style={[styles.list, styles.clubList]}>
          {clubPage.items.map((c) => (
            <RecoClubCard
              key={c.id}
              club={c}
              onPress={(club) =>
                router.push({ pathname: '/club/[id]', params: { id: club.id } })
              }
            />
          ))}
          {clubPage.items.length === 0 && (
            <Text style={styles.empty}>Không tìm thấy câu lạc bộ phù hợp</Text>
          )}
        </View>

        <Pagination
          page={clubPage.pagination.page}
          pageCount={clubPage.pagination.pageCount}
          onChange={changePage}
        />
      </>
    );
  };

  return (
    <ScreenLayout title="Khám phá" scrollRef={scrollRef}>
      <View>
        {/* Hero */}
        {base.data && <HeroCard
          hero={base.data.hero}
          onPressPrimary={() => router.navigate('/allClubs')}
          onPressSecondary={() => router.navigate('/activity')}
        />}

        {/* Hoạt động dành cho bạn */}
        <DiscoverSectionTitle
          title="Hoạt động dành cho bạn"
          subtitle="Hoạt động đang diễn ra và sắp tới"
          linkLabel="Tất cả"
          onPressLink={() => router.navigate('/activity')}
        />
        {base.error ? (
          <ErrorState title="Chưa tải được hoạt động" message={base.error}
            onRetry={() => { base.retry(); eventRanking.retry(); }} />
        ) : !base.data ? (
          <ActivityIndicator color="#F97316" style={styles.sectionLoader} />
        ) : (
          <>
            <FilterChips filters={base.data.events.filters} selected={eventStatus} onSelect={setEventStatus} />
            <View style={styles.list}>
              {events.map((event) => (
                <RecoEventCard
                  key={event.id}
                  event={event}
                  onPress={(item) => router.push({ pathname: '/event/[id]', params: { id: item.id } })}
                />
              ))}
              {events.length === 0 && <Text style={styles.empty}>Chưa có hoạt động phù hợp</Text>}
            </View>
          </>
        )}

        {/* Câu lạc bộ dành cho bạn */}
        <View onLayout={onClubsLayout} style={styles.clubAnchor}>
          <DiscoverSectionTitle
            title="Câu lạc bộ dành cho bạn"
            subtitle="Gợi ý từ các câu lạc bộ ở cơ sở của bạn"
            meta={
              clubPage
                ? `${clubPage.pagination.total} CLB phù hợp`
                : undefined
            }
          />
        </View>
        {renderClubsSection()}
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  sectionLoader: { marginTop: 40 },
  list: { paddingHorizontal: 22, gap: 22, marginTop: 14 },
  clubList: { gap: 18 },
  // Wrapper chỉ để đo vị trí đầu section CLB khi đổi trang (không có style riêng).
  clubAnchor: {},
  clubSection: { marginTop: 4 },
  empty: { textAlign: 'center', color: '#9CA3AF', marginTop: 20 },
});
