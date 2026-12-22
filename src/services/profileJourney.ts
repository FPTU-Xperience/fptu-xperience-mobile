import { apiFetch, toQuery } from '@/services/apiClient';
import { CONTRIBUTION_STATUS_LABEL, fetchContributions } from '@/services/profile';
import type { UserActivityHistoryPage } from '@/types/api';

export type JourneyEntry = {
  id: string;
  targetId: string;
  kind: 'activity' | 'contribution' | 'legacy';
  title: string;
  semesterId: string | null;
  date: string;
  description: string;
};

type JourneyPage = { items: JourneyEntry[]; totalPages: number };
type Reader = (page: number) => Promise<JourneyPage>;
type Source = { read: Reader; page: number; done: boolean; entries: JourneyEntry[] };
const pageSize = 5;
const timestamp = (row: JourneyEntry) => Date.parse(row.date) || 0;
const newestFirst = (left: JourneyEntry, right: JourneyEntry) => timestamp(right) - timestamp(left);

async function readActivities(page: number): Promise<JourneyPage> {
  const result = await apiFetch<UserActivityHistoryPage>(`/api/users/me/activity-history${toQuery({ page, pageSize })}`);
  return {
    totalPages: result.totalPages,
    items: result.items.map((row) => ({
      id: `activity:${row.activityId}:${row.sessionId ?? ''}:${row.attendanceId ?? ''}`,
      targetId: String(row.activityId), kind: 'activity', title: row.title, semesterId: row.semesterId, date: row.startTime,
      description: [row.clubName || 'Hoạt động', { VERIFIED: 'Đã xác minh điểm danh', REVOKED: 'Đã thu hồi xác minh' }[row.verificationStatus]].filter(Boolean).join(' · '),
    })),
  };
}

async function readContributions(page: number): Promise<JourneyPage> {
  const result = await fetchContributions({ page, pageSize });
  return {
    totalPages: result.totalPages,
    items: result.items.map((row) => ({
      id: `experience:${row.id}`, targetId: row.id, kind: row.legacy ? 'legacy' : 'contribution',
      title: row.title, semesterId: row.semesterId, date: row.occurredAt,
      description: ['Đóng góp & trải nghiệm', CONTRIBUTION_STATUS_LABEL[row.status ?? '']].filter(Boolean).join(' · '),
    })),
  };
}

// Merge the heads of the two paginated sources, preserving the remaining rows for the next page.
export function createJourneyFeed(readers: Reader[] = [readActivities, readContributions]) {
  const sources: Source[] = readers.map((read) => ({ read, page: 1, done: false, entries: [] }));
  const seen = new Set<string>();
  const batch: JourneyEntry[] = [];
  let pending: Promise<{ items: JourneyEntry[]; hasMore: boolean }> | undefined;

  async function refill(source: Source) {
    while (!source.entries.length && !source.done) {
      const result = await source.read(source.page);
      if (!Array.isArray(result.items) || !Number.isSafeInteger(result.totalPages) || result.totalPages < 0)
        throw new Error('Dữ liệu hành trình không hợp lệ.');
      source.done = source.page >= result.totalPages;
      source.page += 1;
      source.entries = [...result.items].sort(newestFirst);
    }
  }

  async function next() {
    while (batch.length < pageSize) {
      const results = await Promise.allSettled(sources.map(refill));
      const failure = results.find((result) => result.status === 'rejected');
      if (failure) throw failure.reason;
      const next = sources.filter((source) => source.entries.length)
        .sort((left, right) => newestFirst(left.entries[0], right.entries[0]))[0];
      const entry = next?.entries.shift();
      if (!entry) break;
      if (!seen.has(entry.id)) {
        seen.add(entry.id);
        batch.push(entry);
      }
    }
    return { items: batch.splice(0), hasMore: sources.some((source) => source.entries.length > 0 || !source.done) };
  }
  return () => pending ??= next().finally(() => { pending = undefined; });
}

const termNames: Record<string, { name: string; order: number }> = {
  SP: { name: 'Xuân', order: 1 }, SPRING: { name: 'Xuân', order: 1 },
  SU: { name: 'Hè', order: 2 }, SUMMER: { name: 'Hè', order: 2 },
  FA: { name: 'Thu', order: 3 }, FALL: { name: 'Thu', order: 3 },
};
const vietnamYear = new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });

export function groupJourney(entries: JourneyEntry[]) {
  type Chapter = { id: string; label: string; order: number; entries: JourneyEntry[] };
  const years = new Map<string, Map<string, Chapter>>();
  for (const entry of [...entries].sort(newestFirst)) {
    const code = entry.semesterId?.trim() ?? '';
    const match = /^(SPRING|SUMMER|FALL|SP|SU|FA)[ -]?(\d{4})$/i.exec(code);
    const term = match ? termNames[match[1].toUpperCase()] : null;
    const date = Date.parse(entry.date);
    const year = match?.[2] || (Number.isFinite(date) ? vietnamYear.format(date) : '');
    const chapters = years.get(year) ?? new Map<string, Chapter>();
    const id = term ? `term:${term.order}` : `code:${code}`;
    const chapter = chapters.get(id) ?? { id, label: term ? `Học kỳ ${term.name} ${year}` : code || 'Chưa gán học kỳ', order: term?.order ?? 0, entries: [] };
    chapter.entries.push(entry);
    chapters.set(id, chapter);
    years.set(year, chapters);
  }
  return [...years].sort(([left], [right]) => right.localeCompare(left)).map(([year, chapters]) => ({
    year, chapters: [...chapters.values()].sort((left, right) => right.order - left.order),
  }));
}

export async function fetchJourneyBadges() {
  const badges = new Map<string, { badgePng: string; title: string }>();
  for (let page = 1; ; page += 1) {
    const result = await apiFetch<{ hasMore: boolean; items: { activityId: number; badgePng?: string; title: string }[] }>(`/api/activities/certificates/me?page=${page}`);
    for (const row of result.items ?? []) {
      const id = String(row.activityId);
      if (row.badgePng && !badges.has(id)) badges.set(id, { badgePng: row.badgePng, title: row.title });
    }
    if (!result.hasMore || !result.items?.length) return badges;
  }
}
