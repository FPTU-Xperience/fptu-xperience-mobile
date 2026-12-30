import { apiFetch, toQuery } from '@/services/apiClient';
import { fetchPublishedSchoolQuests } from '@/services/quests';
import type { ActivityDetail } from '@/types/activityDetail';
import type { RewardGrant } from '@/components/common/RewardPreview';

export interface CampusReward {
  id: string;
  label: string;
  description: string;
  semesterId: string;
  campusCode: string;
  status: string;
  condition: 'ACTIVITY_ATTENDANCE' | 'TAGGED_ATTENDANCE' | 'CONTEST_RANK' | 'QUEST_COMPLETED';
  activityTag?: string | null;
  activityId: number | null;
  questId: string | null;
  fromRank: number | null;
  toRank: number | null;
  remaining: number | null;
  owned: boolean;
  grants: ({ cosmeticId: string } & RewardGrant)[];
  questTitle?: string;
}

async function fetchPublishedCampusRewards(semester?: string) {
  const rows: CampusReward[] = [];
  for (let page = 1; page <= 1000; page++) {
    const result = await apiFetch<{ items: CampusReward[]; page: number; totalPages: number }>(
      `/api/campus-rewards${toQuery({ page, pageSize: 100, semester })}`,
    );
    if (!Array.isArray(result.items) || result.page !== page || !Number.isInteger(result.totalPages)) {
      throw new Error('Danh mục quà chưa có dữ liệu hợp lệ.');
    }
    rows.push(...result.items.filter((reward) => reward.status === 'PUBLISHED'));
    if (page >= result.totalPages) break;
    if (page === 1000) throw new Error('Danh mục quà vượt giới hạn tải.');
  }
  return rows;
}

export async function fetchQuestRewards() {
  const byQuest = new Map<string, CampusReward[]>();
  for (const reward of await fetchPublishedCampusRewards()) {
    if (reward.condition !== 'QUEST_COMPLETED' || !reward.questId) continue;
    const id = reward.questId.toLowerCase();
    byQuest.set(id, [...(byQuest.get(id) ?? []), reward]);
  }
  return byQuest;
}

export async function fetchActivityCampusRewards(activity: ActivityDetail) {
  const { id: activityId, semesterId: semester, clubId, organizerCampusCode, discoveryTags, sourceStatus } = activity;
  const rows = await fetchPublishedCampusRewards(semester);
  const direct = rows.filter((reward) => String(reward.activityId) === activityId
    && (reward.condition === 'ACTIVITY_ATTENDANCE' || reward.condition === 'CONTEST_RANK'));
  let tagUnavailable = false;
  const tagKey = (label: string) => label.normalize('NFC').trim().replace(/^#\s*/, '').replace(/\s+/gu, ' ').toLowerCase();
  const labels = new Set((discoveryTags ?? [])
    .filter((tag) => ['category', 'experience', 'custom'].includes(tag.kind) && tag.id !== 'activity-category:other')
    .map((tag) => tagKey(tag.label)));
  if (!['CANCELLED', 'POSTPONED'].includes(sourceStatus?.toUpperCase() ?? '')) {
    const matches = rows.filter((reward) => reward.condition === 'TAGGED_ATTENDANCE'
      && reward.activityTag && labels.has(tagKey(reward.activityTag)));
    if (matches.length) {
      try {
        const campus = clubId > 0 ? (await apiFetch<{ campusCode: string }>(`/api/clubs/${clubId}`)).campusCode : organizerCampusCode;
        direct.push(...matches.filter((reward) => reward.campusCode === campus));
      } catch {
        tagUnavailable = true;
      }
    }
  }
  const questRewards = rows.filter((reward) => reward.condition === 'QUEST_COMPLETED' && reward.questId);
  if (!questRewards.length) return { rewards: direct, tagUnavailable };
  try {
    const quests = await fetchPublishedSchoolQuests(semester);
    const linked = new Map(quests.filter((quest) => quest.eligibleActivityIds?.some((id) => String(id) === activityId))
      .map((quest) => [quest.id, quest.title]));
    const linkedRewards = questRewards.flatMap((reward) => {
      const questTitle = reward.questId ? linked.get(reward.questId) : undefined;
      return questTitle ? [{ ...reward, questTitle }] : [];
    });
    return { rewards: [...direct, ...linkedRewards], tagUnavailable };
  } catch {
    return { rewards: direct, questUnavailable: true, tagUnavailable };
  }
}

export function campusRewardCondition(reward: CampusReward): string {
  if (reward.condition === 'CONTEST_RANK') {
    return reward.fromRank === reward.toRank ? `Đạt hạng ${reward.fromRank}` : `Đạt hạng ${reward.fromRank}–${reward.toRank}`;
  }
  if (reward.condition === 'TAGGED_ATTENDANCE') return `Điểm danh đã xác minh · #${reward.activityTag}`;
  return reward.condition === 'ACTIVITY_ATTENDANCE' ? 'Điểm danh hoạt động đã được xác minh' : `Hoàn thành nhiệm vụ ${reward.questTitle || 'được liên kết'}`;
}
