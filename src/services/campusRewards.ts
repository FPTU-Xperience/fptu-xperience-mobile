import { apiFetch, toQuery } from '@/services/apiClient';
import { fetchPublishedSchoolQuests } from '@/services/quests';

export interface CampusReward {
  id: string;
  label: string;
  description: string;
  semesterId: string;
  campusCode: string;
  status: string;
  condition: 'ACTIVITY_ATTENDANCE' | 'CONTEST_RANK' | 'QUEST_COMPLETED';
  activityId: number | null;
  questId: string | null;
  fromRank: number | null;
  toRank: number | null;
  remaining: number | null;
  owned: boolean;
  grants: { cosmeticId: string; label: string }[];
  questTitle?: string;
}

export async function fetchActivityCampusRewards(activityId: string, semester?: string) {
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
  const direct = rows.filter((reward) => String(reward.activityId) === activityId
    && (reward.condition === 'ACTIVITY_ATTENDANCE' || reward.condition === 'CONTEST_RANK'));
  const questRewards = rows.filter((reward) => reward.condition === 'QUEST_COMPLETED' && reward.questId);
  if (!questRewards.length) return { rewards: direct };
  try {
    const quests = await fetchPublishedSchoolQuests(semester);
    const linked = new Map(quests.filter((quest) => quest.eligibleActivityIds?.some((id) => String(id) === activityId))
      .map((quest) => [quest.id, quest.title]));
    const linkedRewards = questRewards.flatMap((reward) => {
      const questTitle = reward.questId ? linked.get(reward.questId) : undefined;
      return questTitle ? [{ ...reward, questTitle }] : [];
    });
    return { rewards: [...direct, ...linkedRewards] };
  } catch {
    return { rewards: direct, questUnavailable: true };
  }
}

export function campusRewardCondition(reward: CampusReward): string {
  if (reward.condition === 'CONTEST_RANK') {
    return reward.fromRank === reward.toRank ? `Đạt hạng ${reward.fromRank}` : `Đạt hạng ${reward.fromRank}–${reward.toRank}`;
  }
  return reward.condition === 'ACTIVITY_ATTENDANCE' ? 'Điểm danh hoạt động đã được xác minh' : `Hoàn thành nhiệm vụ ${reward.questTitle || 'được liên kết'}`;
}
