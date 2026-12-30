import { apiFetch, toQuery } from './apiClient';
import { randomUUID } from 'expo-crypto';
import { fetchActivities } from '@/services/activities';
import type { ActivityEvent } from '@/types/activity';
import type { RewardGrant } from '@/components/common/RewardPreview';

export type MissionScope = 'SCHOOL' | 'CLUB';

export interface Mission {
  id: string;
  title: string;
  description: string;
  kind: 'ATTENDANCE' | 'TENURE';
  clubName: string | null;
  tenureClubName: string | null;
  semesterCode: string | null;
  current: number;
  target: number;
  percent: number;
  needsMembership: boolean;
  awardedAt: string | null;
  reward: { label: string; available: boolean; grants?: RewardGrant[] };
  clubId: number;
  activities: { id: number; title: string }[];
}

export async function fetchAchievementMissions(scope: MissionScope, page: number, clubId?: number) {
  const result = await apiFetch<{ items: Mission[]; page: number; hasMore: boolean }>('/api/achievement-missions' + toQuery({ scope, page, clubId }));
  if (!Array.isArray(result?.items) || result.page !== page || typeof result.hasMore !== 'boolean')
    throw new Error('Dữ liệu nhiệm vụ chưa sẵn sàng. Hãy thử lại.');
  return result;
}

export async function fetchRegistrableMissionActivities() {
  const events: ActivityEvent[] = [];
  for (let page = 1; page <= 1000; page++) {
    const result = await fetchActivities({ cursor: page, limit: 100 });
    events.push(...result.events.filter((event) => event.canRegister && event.status !== 'ended'));
    if (result.nextCursor === null || result.nextCursor === undefined) return events;
  }
  throw new Error('Danh sách hoạt động vượt giới hạn tải.');
}

export function linkedMissionActivities(ids: number[], events: ActivityEvent[] | null) {
  const available = new Map(events?.map((event) => [Number(event.id), event]));
  return ids.flatMap((id) => {
    const activity = available.get(id);
    return activity ? [activity] : [];
  });
}

export function achievementActivities(mission: Mission, events: ActivityEvent[] | null) {
  return mission.clubId > 0 && !mission.activities.length
    ? (events ?? []).filter((event) => event.clubId === mission.clubId)
    : linkedMissionActivities(mission.activities.map((activity) => activity.id), events);
}

export interface SchoolQuest {
  id: string; title: string; description: string; semesterCode: string; campusCode: string;
  status: string; deadline: string | null; eligibleActivityIds: number[];
  criteria: { targetPillar: string; minimumVerifiedContributions: number; minimumAllocatedPoints: number } | null;
}
export interface QuestParticipation {
  questId: string; version: string; effectiveStatus: string; verifiedContributionCount: number;
  progressAvailable: boolean;
}
async function pages<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; page <= 1000; page++) {
    const query = toQuery({ page, pageSize: 100 });
    const result = await apiFetch<{ items: T[]; page: number; totalPages: number }>(`${path}${path.includes('?') ? '&' + query.slice(1) : query}`);
    if (!Array.isArray(result.items) || result.page !== page || !Number.isInteger(result.totalPages)) throw new Error('Dữ liệu nhiệm vụ không hợp lệ.');
    items.push(...result.items);
    if (page >= result.totalPages) return items;
  }
  throw new Error('Danh sách nhiệm vụ vượt giới hạn.');
}
export async function fetchSchoolQuests() {
  const [catalog, mine] = await Promise.all([fetchPublishedSchoolQuests(), pages<QuestParticipation>('/api/v1/quests/me')]);
  const byId = new Map(catalog.map((row) => [row.id, row]));
  for (const row of mine) if (!byId.has(row.questId)) {
    const quest = await apiFetch<SchoolQuest>(`/api/v1/quests/${encodeURIComponent(row.questId)}`);
    byId.set(quest.id, quest);
  }
  return { catalog: [...byId.values()], mine, asOf: Date.now() };
}
export function fetchPublishedSchoolQuests(semester?: string) {
  return pages<SchoolQuest>(`/api/v1/quests${toQuery({ recommended: 'false', status: 'published', semester })}`);
}
export async function actOnSchoolQuest(quest: SchoolQuest, participation?: QuestParticipation, key = randomUUID()) {
  return apiFetch<QuestParticipation>(`/api/v1/quests/${encodeURIComponent(quest.id)}/${participation ? 'complete' : 'join'}`, {
    method: 'POST', headers: { 'Idempotency-Key': key }, body: participation ? { expectedVersion: participation.version } : {},
  });
}
