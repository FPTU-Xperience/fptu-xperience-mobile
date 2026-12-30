import { ApiError, apiFetch, toQuery } from '@/services/apiClient';
import type { StudentActivityItem, StudentActivityPage, UserActivityHistoryItem, UserActivityHistoryPage } from '@/types/api';

export interface ActivityContest {
  activityId: number;
  enabled: boolean;
  requiresAttendance?: boolean;
  canSubmitEntry?: boolean;
  submissionUrl?: string | null;
  finalizedAt?: string | null;
  awardedAt?: string | null;
  attendancePoints?: number;
  verifiedActionPoints?: number;
  maxJudgePoints?: number;
  standings?: { userId: number; displayName: string; rank: number; score: number }[];
  prizes?: { fromRank: number; toRank: number; rewardId: string; label: string | null }[];
}

export function fetchContest(activityId: string) {
  return apiFetch<ActivityContest>(`/api/activities/${encodeURIComponent(activityId)}/contest`);
}

async function readPublicClubActivities(path: string, clubId: string) {
  const items = new Map<number, StudentActivityItem>();
  let scopeVersion: string | undefined;
  for (let page = 1; ; page++) {
    const value = await apiFetch<StudentActivityPage>(path + toQuery({ clubId, page, pageSize: 100 }));
    if (!Array.isArray(value.items) || value.page !== page || !Number.isInteger(value.totalPages)
      || value.totalPages < 0 || value.totalPages > 1000 || typeof value.scopeVersion !== 'string') {
      throw new Error('Danh sách cuộc thi chưa sẵn sàng. Hãy thử lại.');
    }
    if (scopeVersion !== undefined && scopeVersion !== value.scopeVersion) {
      throw new Error('Quyền xem hoạt động vừa thay đổi. Hãy tải lại danh sách cuộc thi.');
    }
    scopeVersion = value.scopeVersion;
    for (const item of value.items) {
      if (String(item.clubId) === clubId && !item.isInternal) items.set(item.id, item);
    }
    if (page >= value.totalPages) return [...items.values()];
  }
}

export async function fetchClubContests(clubId: string) {
  try {
    return await readPublicClubActivities('/api/v2/activities/contests', clubId);
  } catch (error) {
    if (!(error instanceof ApiError) || ![404, 405].includes(error.status)) throw error;
  }

  // Older API deployments only expose contests through activity detail.
  const activities = await readPublicClubActivities('/api/v2/activities/feed', clubId);
  const contests: StudentActivityItem[] = [];
  for (let start = 0; start < activities.length; start += 4) {
    const group = await Promise.all(activities.slice(start, start + 4).map(async (item) => {
      try {
        const contest = await fetchContest(String(item.id));
        return contest.enabled === true ? item : null;
      } catch (error) {
        if (error instanceof ApiError && [403, 404].includes(error.status)) return null;
        throw error;
      }
    }));
    for (const item of group) if (item) contests.push(item);
  }
  return contests;
}

async function readStanding(activity: UserActivityHistoryItem, userId: string) {
  const id = String(activity.activityId);
  let contest: ActivityContest;
  try {
    contest = await fetchContest(id);
  } catch (error) {
    if (error instanceof ApiError && [403, 404].includes(error.status)) return null;
    throw error;
  }
  if (String(contest.activityId) !== id || typeof contest.enabled !== 'boolean') {
    throw new Error('Dữ liệu cuộc thi không hợp lệ.');
  }
  if (!contest.enabled) return null;
  if (!Array.isArray(contest.standings)) throw new Error('Chưa tải được bảng xếp hạng.');
  const standing = contest.standings.find((row) => String(row.userId) === userId);
  if (!standing) return null;
  if (!Number.isSafeInteger(standing.rank) || standing.rank < 0 || !Number.isFinite(standing.score)) {
    throw new Error('Chưa tải được thứ hạng của bạn.');
  }
  return { id, title: activity.title, clubName: activity.clubName, rank: standing.rank || null,
    score: standing.rank ? standing.score : null, finalized: Boolean(contest.finalizedAt) };
}

export async function fetchMyContestStandings(userId: string) {
  const history = new Map<number, UserActivityHistoryItem>();
  for (let page = 1; ; page++) {
    const result = await apiFetch<UserActivityHistoryPage>(`/api/users/me/activity-history${toQuery({ page, pageSize: 100 })}`);
    if (!Array.isArray(result.items) || !Number.isSafeInteger(result.totalPages) || result.totalPages < 0 || result.totalPages > 1000) {
      throw new Error('Dữ liệu lịch trình không hợp lệ.');
    }
    for (const row of result.items) if (Number.isSafeInteger(row.activityId) && row.activityId > 0 && !history.has(row.activityId)) {
      history.set(row.activityId, row);
    }
    if (page >= result.totalPages) break;
  }
  const contests: NonNullable<Awaited<ReturnType<typeof readStanding>>>[] = [];
  const activities = [...history.values()];
  let failed = 0;
  for (let start = 0; start < activities.length; start += 4) {
    const rows = await Promise.allSettled(activities.slice(start, start + 4).map((item) => readStanding(item, userId)));
    for (const row of rows) {
      if (row.status === 'rejected') failed++;
      else if (row.value) contests.push(row.value);
    }
  }
  return { contests, failed };
}
