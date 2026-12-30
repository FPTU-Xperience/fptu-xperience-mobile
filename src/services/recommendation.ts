// services/recommendation.ts
//
// Nguồn dữ liệu thật cho màn Khám phá (explore).
//
// - Gợi ý hoạt động: GET /api/v2/recommendations/activities?limit=6&scope=PERIOD
// - Gợi ý CLB:      GET /api/v2/recommendations/clubs?limit=6&scope=PERIOD
//
// Gợi ý chỉ xếp thứ tự các mục trong feed hoạt động và danh mục CLB công khai.
//
// `hero`, `quickActions`, `moreCta` là copy marketing tĩnh (không phải dữ liệu
// API) nên khai báo hằng số ở đây.

import { apiFetch, toQuery } from '@/services/apiClient';
import { campusInfo } from '@/services/campus';
import { clubImages, publicImageUrl } from '@/services/publicMedia';
import { decorFor } from '@/services/uiDerive';
import type {
  RecoClub,
  RecoEvent,
  RecoEventFilterKey,
  RecoFilter,
  RecoHero,
  RecoMoreCta,
  RecoQuickAction,
  RecommendationQuery,
  RecommendationResponse,
} from '@/types/recommendation';
import type {
  ClubDirectory,
  RecommendedActivitiesResponse,
  RecommendedClubsResponse,
  StudentActivityItem,
  StudentActivityPage,
} from '@/types/api';

const RECOMMENDATION_LIMIT = 6;
const CLUBS_PAGE_SIZE = 6;
const CLUBS_MAX_PAGES = 3;
const CLUBS_MAX_POOL = CLUBS_PAGE_SIZE * CLUBS_MAX_PAGES;

// ---------------------------------------------------------------------------
// Copy tĩnh (marketing) — không phải dữ liệu API.
// ---------------------------------------------------------------------------

const HERO: RecoHero = {
  eyebrow: 'FPTU HOLA CAMPUS',
  title: 'Trải nghiệm',
  highlight: 'cùng cộng đồng',
  description:
    'Khám phá hoạt động, câu lạc bộ và cơ hội mới mỗi ngày tại FPTU Hola Campus.',
  primaryCta: 'Khám phá hoạt động',
  secondaryCta: 'Xem câu lạc bộ',
  miniCards: [
    { id: 'm1', label: 'Sắp diễn ra', title: 'Hoạt động tuần này', tone: 'dark' },
    { id: 'm2', label: 'Cộng đồng', title: 'Câu lạc bộ đang tuyển', tone: 'light' },
  ],
};

const QUICK_ACTIONS: RecoQuickAction[] = [
  { id: 'q1', label: 'Hoạt động', icon: 'compass', route: 'activity' },
  { id: 'q2', label: 'Lịch trình', icon: 'calendar', route: 'schedule' },
  { id: 'q3', label: 'Câu lạc bộ', icon: 'users', route: 'allClubs' },
];

const MORE_CTA: RecoMoreCta = {
  eyebrow: 'CÒN NHIỀU HƠN',
  text: 'Xem toàn bộ hoạt động và câu lạc bộ tại campus.',
  button: 'Xem tất cả',
};

const EVENT_FILTERS: RecoFilter<RecoEventFilterKey>[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'upcoming', label: 'Sắp diễn ra' },
  { key: 'ongoing', label: 'Đang diễn ra' },
];

const CLUB_CATEGORY_LABELS: Record<string, string> = {
  TECHNOLOGY: 'Công nghệ',
  ARTS: 'Nghệ thuật',
  SPORTS: 'Thể thao',
  VOLUNTEER: 'Cộng đồng',
  ACADEMIC: 'Học thuật',
  OTHER: 'Khác',
};

// ---------------------------------------------------------------------------
// Mapping DTO → UI
// ---------------------------------------------------------------------------

/** StudentActivityItem → RecoEvent. */
function toRecoEvent(item: StudentActivityItem): RecoEvent {
  const decor = decorFor(item.clubCode || item.clubName || String(item.id));
  const start = new Date(item.startTime);
  const end = new Date(item.endTime);
  const pad = (n: number) => String(n).padStart(2, '0');
  const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

  const raw = item.status?.trim().toUpperCase();
  const status: RecoEvent['status'] =
    raw === 'LIVE' || raw === 'ONGOING' || raw === 'IN_PROGRESS' ? 'ongoing' : 'upcoming';

  return {
    id: String(item.id),
    club: item.clubName || item.clubCode || '',
    status,
    title: item.title,
    bannerLocation: item.location || '',
    bannerColor: decor.banner,
    coverImageUrl: publicImageUrl(item.coverImageUrl),
    day: pad(start.getDate()),
    month: String(start.getMonth() + 1).padStart(2, '0'),
    dateBoxBg: decor.dateBoxBg,
    dateBoxColor: decor.dateBoxColor,
    name: item.title,
    time: `${hhmm(start)} - ${hhmm(end)}`,
    venue: item.location || '',
  };
}

/** ClubDirectory → RecoClub. */
function toRecoClub(dto: ClubDirectory): RecoClub {
  const decor = decorFor(dto.code || dto.name);
  const up = (dto.category ?? '').trim().toUpperCase();

  const category = up || 'OTHER';

  return {
    id: String(dto.id),
    code: dto.code,
    name: dto.name,
    category,
    categoryLabel: CLUB_CATEGORY_LABELS[category] ?? dto.category,
    recruiting: dto.isRecruiting,
    recruitingLabel: dto.isRecruiting ? 'Đang tuyển thành viên' : 'Chờ đợt tuyển mới',
    hubLabel: dto.campusCode || 'HOLA CAMPUS',
    tagline: dto.description ?? '',
    bannerColor: decor.banner,
    ...clubImages(dto),
    logoBg: decor.logoBg,
    logoText: (dto.code ?? '').slice(0, 2).toUpperCase() || 'CLB',
    schedule: dto.scheduleLabel ?? null,
    description: dto.description ?? '',
  };
}

export async function fetchRecommendedIds(kind: 'activities' | 'clubs'): Promise<string[]> {
  const query = toQuery({ limit: RECOMMENDATION_LIMIT, scope: 'PERIOD' });
  try {
    const result = await apiFetch<RecommendedActivitiesResponse | RecommendedClubsResponse>(
      `/api/v2/recommendations/${kind}${query}`,
    );
    if (result?.available !== true || !Array.isArray(result.items)) return [];
    const rows = result.items
      .map((item) => ({ rank: item.rank, id: 'activity' in item ? item.activity?.id : item.club?.clubId }))
      .filter(({ rank, id }) => Number.isInteger(rank) && rank > 0 && typeof id === 'number' && Number.isSafeInteger(id) && id > 0)
      .sort((left, right) => left.rank - right.rank);
    return [...new Set(rows.map(({ id }) => String(id)))].slice(0, RECOMMENDATION_LIMIT);
  } catch {
    // The directory and activity feed are still available when ranking fails.
    return [];
  }
}

export function prioritizeRecommendedItems<T extends { id: string }>(items: T[], recommendedIds: string[] = []): T[] {
  if (!recommendedIds.length) return items;
  const rank = new Map(recommendedIds.map((id, index) => [id, index]));
  return [...items].sort((left, right) =>
    (rank.get(left.id) ?? rank.size) - (rank.get(right.id) ?? rank.size));
}

export function selectRecoEvents(events: RecoEvent[], recommendedIds: string[] | undefined, status: RecoEventFilterKey) {
  return prioritizeRecommendedItems(events.filter((event) => status === 'all' || event.status === status), recommendedIds)
    .slice(0, RECOMMENDATION_LIMIT);
}

async function fetchDiscoveryEvents(): Promise<RecoEvent[]> {
  const activities = new Map<number, StudentActivityItem>();
  let scopeVersion: string | undefined;
  for (let page = 1; ; page++) {
    const value = await apiFetch<StudentActivityPage>(`/api/v2/activities/feed?page=${page}&pageSize=100`);
    if (!Array.isArray(value?.items) || value.page !== page || !Number.isInteger(value.totalPages)
      || value.totalPages < 0 || value.totalPages > 1000 || typeof value.scopeVersion !== 'string') {
      throw new Error('Danh sách hoạt động chưa sẵn sàng. Hãy thử lại.');
    }
    if (scopeVersion !== undefined && scopeVersion !== value.scopeVersion) {
      throw new Error('Quyền xem hoạt động đã thay đổi. Hãy tải lại danh sách.');
    }
    scopeVersion = value.scopeVersion;
    for (const item of value.items) {
      if (item.isInternal !== true && ['UPCOMING', 'LIVE'].includes(item.status)
        && Number.isSafeInteger(item.id) && item.id > 0 && Number.isFinite(Date.parse(item.startTime))
        && !activities.has(item.id)) {
        activities.set(item.id, item);
      }
    }
    if (page >= value.totalPages) break;
  }
  return [...activities.values()]
    .sort((left, right) => Date.parse(right.startTime) - Date.parse(left.startTime))
    .map(toRecoEvent);
}

export async function fetchRecoBase(): Promise<
  Pick<RecommendationResponse, 'campus' | 'hero' | 'quickActions' | 'events' | 'moreCta'>
> {
  const [events, me] = await Promise.all([
    fetchDiscoveryEvents(),
    apiFetch<{ campusCode?: string | null }>('/api/users/me').catch(() => null),
  ]);
  const campus = campusInfo(me?.campusCode);
  return {
    campus: campus.display,
    hero: { ...HERO, eyebrow: campus.heroEyebrow, description: campus.heroDescription },
    quickActions: QUICK_ACTIONS,
    events: { filters: EVENT_FILTERS, items: events },
    moreCta: MORE_CTA,
  };
}

export async function fetchRecoClubs(): Promise<RecoClub[]> {
  const result = await apiFetch<ClubDirectory[] | { items: ClubDirectory[] }>('/api/clubs?active=true');
  const rows = Array.isArray(result) ? result : result?.items;
  if (!Array.isArray(rows)) throw new Error('Danh mục câu lạc bộ chưa sẵn sàng. Hãy thử lại.');
  return rows
    .filter((club) => Number.isSafeInteger(club.id) && club.id > 0 && club.isActive !== false)
    .map(toRecoClub)
    .sort((left, right) => left.name.localeCompare(right.name, 'vi'));
}

function normalizeSearch(value: string): string {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').trim();
}

export function selectRecoClubsSection(
  directory: RecoClub[],
  recommendedIds: string[] | undefined,
  { keyword = '', category = 'all', page = 1 }: RecommendationQuery,
): RecommendationResponse['clubs'] {
  const suggested = prioritizeRecommendedItems(directory, recommendedIds).slice(0, CLUBS_MAX_POOL);
  const categories = new Map(suggested.map((club) => [club.category, club.categoryLabel]));
  const filters = [...categories].map(([key, label]) => ({ key, label }));
  const other = filters.findIndex(({ key }) => key === 'OTHER');
  if (other >= 0) filters.push(...filters.splice(other, 1));
  const search = normalizeSearch(keyword);
  const matches = suggested.filter((club) => (category === 'all' || club.category === category)
    && normalizeSearch(`${club.name} ${club.code} ${club.description} ${club.categoryLabel}`).includes(search));
  const pageCount = Math.max(1, Math.ceil(matches.length / CLUBS_PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pageCount);
  const start = (current - 1) * CLUBS_PAGE_SIZE;
  return {
    filters: [{ key: 'all', label: 'Tất cả' }, ...filters],
    items: matches.slice(start, start + CLUBS_PAGE_SIZE),
    pagination: { page: current, total: matches.length, pageCount },
  };
}
