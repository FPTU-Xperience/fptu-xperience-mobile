import { useRouter } from 'expo-router';
import { ArrowDown, BookOpenText, CalendarDays, ChevronRight, Plus, Sparkles } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { useApiState } from '@/hooks/useApiState';
import { useErrorNotice } from '@/providers/ErrorNoticeProvider';
import ErrorState from '@/components/common/ErrorState';
import EmptyState from '@/components/common/EmptyState';
import { getApiErrorMessage } from '@/services/apiClient';
import { openClubHub } from '@/services/clubHubLinks';
import { createJourneyFeed, fetchJourneyBadges, groupJourney, type JourneyEntry } from '@/services/profileJourney';

const formatDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' });

export default function ProfileJourney() {
  const showError = useErrorNotice();
  const router = useRouter();
  const [readNext] = useState(createJourneyFeed);
  const [entries, setEntries] = useState<JourneyEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState('');
  const hasActivities = entries.some((entry) => entry.kind === 'activity');
  const { data: badges, error: badgeError, retry: retryBadges } = useApiState(() => hasActivities ? fetchJourneyBadges() : Promise.resolve(null), [hasActivities]);
  const years = useMemo(() => groupJourney(entries), [entries]);

  useEffect(() => {
    if (!loading) return;
    let active = true;
    readNext().then(({ items, hasMore: more }) => {
      if (!active) return;
      setEntries((current) => [...current, ...items]);
      setHasMore(more);
      setError('');
      setLoading(false);
    }, (issue: unknown) => {
      if (!active) return;
      setError(getApiErrorMessage(issue));
      setLoading(false);
    });
    return () => { active = false; };
  }, [loading, readNext]);

  const open = (entry: JourneyEntry) => {
    if (entry.kind === 'activity') router.push({ pathname: '/event/[id]', params: { id: entry.targetId } });
    else if (entry.kind === 'legacy') void openClubHub(`/personal-experience?record=${encodeURIComponent(entry.targetId)}&legacy=1`)
      .catch(() => showError('Chưa mở được trải nghiệm trên ClubHub', 'Hãy thử lại.'));
    else router.push({ pathname: '/experience', params: { id: entry.targetId } });
  };

  return <View style={styles.journey}>
    <View style={styles.header}>
      <View style={styles.headerIcon}><BookOpenText size={23} color="#AC4017" /></View>
      <View style={styles.headerBody}>
        <Text accessibilityRole="header" style={styles.title}>Hành trình sinh viên</Text>
        <Text style={styles.secondary}>Hoạt động và đóng góp của bạn qua từng học kỳ.</Text>
      </View>
    </View>
    <Pressable accessibilityRole="button" onPress={() => router.push('/experience')} style={styles.button}>
      <Plus size={17} color="#9A3412" /><Text style={styles.action}>Trải nghiệm cá nhân</Text>
    </Pressable>
    {years.map(({ year, chapters }) => <View key={year} style={styles.year}>
      <Text accessibilityRole="header" style={styles.yearLabel}>{year ? `Năm ${year}` : 'Chưa xác định năm'}</Text>
      {chapters.map(({ id, label, entries: chapter }) => <View key={id} style={styles.chapter}>
        <Text accessibilityRole="header" style={styles.chapterLabel}>{label}</Text>
        {chapter.map((entry, index) => {
          const Icon = entry.kind === 'activity' ? CalendarDays : Sparkles;
          const badge = entry.kind === 'activity' ? badges?.get(entry.targetId) : undefined;
          const date = Date.parse(entry.date);
          return <Pressable key={entry.id} accessibilityRole="link" onPress={() => open(entry)} style={({ pressed }) => [styles.entry, pressed && styles.entryPressed]}>
            {index < chapter.length - 1 && <View style={styles.line} />}
            <View style={styles.marker}>
              {badge ? <Image source={{ uri: `data:image/png;base64,${badge.badgePng}` }} style={styles.badge} accessibilityLabel={badge.title || 'Huy hiệu hoạt động'} /> : <Icon size={20} color="#AC4017" />}
            </View>
            <View style={styles.copy}>
              <Text style={styles.entryTitle}>{entry.title}</Text>
              <Text style={styles.secondary}>{entry.description}</Text>
              {Number.isFinite(date) && <Text style={styles.date}>{formatDate.format(date)}</Text>}
            </View>
            <ChevronRight size={18} color="#596A81" />
          </Pressable>;
        })}
      </View>)}
    </View>)}
    <View style={styles.footer} accessibilityLiveRegion="polite">
      {badgeError && <ErrorState compact title="Chưa tải được huy hiệu hoạt động" message={badgeError} onRetry={retryBadges} />}
      {error ? <ErrorState compact={entries.length > 0} title="Chưa tải được hành trình" message={error}
        onRetry={() => setLoading(true)} loading={loading} />
      : loading ? <ActivityIndicator color="#B64117" accessibilityLabel="Đang tải hành trình" /> : hasMore ? (
        <Pressable accessibilityRole="button" onPress={() => setLoading(true)} style={styles.button}>
          <ArrowDown size={17} color="#9A3412" /><Text style={styles.action}>Tải thêm</Text>
        </Pressable>
      ) : entries.length ? <Text style={styles.secondary}>Bạn đã xem hết hành trình.</Text>
        : <EmptyState title="Chưa có hoạt động hoặc đóng góp nào." />}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  journey: { width: '100%', maxWidth: 820, paddingHorizontal: 16, alignSelf: 'center', gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: '#FFF5EA', borderWidth: 1, borderColor: '#EDDDD0', borderRadius: 16 },
  headerIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' },
  headerBody: { flex: 1, gap: 4 },
  title: { color: '#152238', fontSize: 19, fontWeight: '800' },
  secondary: { color: '#4C5D72', fontSize: 13, lineHeight: 19 },
  year: { gap: 10, padding: 13, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#DCE4EF', borderRadius: 16 },
  yearLabel: { color: '#152238', fontWeight: '800', fontSize: 16 },
  chapter: { gap: 2 },
  chapterLabel: { alignSelf: 'flex-start', color: '#364861', backgroundColor: '#EEF2F7', borderRadius: 7, paddingVertical: 4, paddingHorizontal: 8, fontSize: 12, fontWeight: '700', marginBottom: 5 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 6, minHeight: 56, borderRadius: 10 },
  entryPressed: { backgroundColor: '#F2F5F9' },
  marker: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFF0E2', alignSelf: 'flex-start', alignItems: 'center', justifyContent: 'center' },
  line: { position: 'absolute', width: 2, backgroundColor: '#EDDDD0', left: 24, top: 46, bottom: -10 },
  badge: { width: 32, height: 32, resizeMode: 'contain' },
  copy: { flex: 1, gap: 3 },
  entryTitle: { color: '#152238', fontWeight: '700', fontSize: 14, lineHeight: 20 },
  date: { color: '#526173', fontSize: 12, lineHeight: 17 },
  button: { minHeight: 44, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, alignSelf: 'flex-start' },
  action: { color: '#9A3412', fontWeight: '700' },
  footer: { alignItems: 'center', gap: 6, padding: 10 },
});
