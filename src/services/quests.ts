import { apiFetch, toQuery } from './apiClient';
import { randomUUID } from 'expo-crypto';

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
