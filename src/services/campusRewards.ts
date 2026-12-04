import { apiFetch, toQuery } from '@/services/apiClient';

export interface CampusReward {
  id: string;
  label: string;
  description: string;
  semesterId: string;
  campusCode: string;
  condition: 'ACTIVITY_ATTENDANCE' | 'CONTEST_RANK' | 'QUEST_COMPLETED';
  activityId: number | null;
  questId: string | null;
  fromRank: number | null;
  toRank: number | null;
  remaining: number | null;
  owned: boolean;
  grants: { cosmeticId: string; label: string }[];
}

export async function fetchCampusRewards(page: number) {
  return apiFetch<{ items: CampusReward[]; totalPages: number }>(
    `/api/campus-rewards${toQuery({ page, pageSize: 24 })}`,
  );
}

export function campusRewardCondition(reward: CampusReward): string {
  if (reward.condition === 'CONTEST_RANK') {
    return reward.fromRank === reward.toRank ? `Đạt hạng ${reward.fromRank}` : `Đạt hạng ${reward.fromRank}–${reward.toRank}`;
  }
  return reward.condition === 'ACTIVITY_ATTENDANCE' ? 'Điểm danh hoạt động đã được xác minh' : 'Hoàn thành nhiệm vụ được chỉ định';
}
