import type { ProfileStat, StatIconKind } from '@/types/profile';
import type { StudentRadar } from '@/types/api';
import { formatProfileTitle } from '@/services/profile-titles';

export interface ProfileOverviewInput {
  radar: StudentRadar | null;
  clubCount: number | null;
  activityCount: number | null;
}

const EM_DASH = '—';

const ERI_MIN = 0;
const ERI_MAX = 130;

const ICON_KINDS: Record<StatIconKind, StatIconKind> = {
  zap: 'zap',
  star: 'star',
  users: 'users',
  check: 'check',
};

function formatEri(value: number): string {
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value);
}

function formatCount(value: number): string {
  return String(value);
}

function isEriAvailable(value: number | null | undefined): boolean {
  if (typeof value !== 'number') return false;
  return Number.isFinite(value) && value >= ERI_MIN && value <= ERI_MAX;
}

function isCountAvailable(value: number | null | undefined): boolean {
  if (typeof value !== 'number') return false;
  return Number.isSafeInteger(value) && value >= 0;
}

export function buildProfileOverviewStats(
  input: ProfileOverviewInput,
): ProfileStat[] {
  const { radar, clubCount, activityCount } = input;

  const eriAvailable = isEriAvailable(radar?.eri);
  const rawTitle = typeof radar?.profileTitle === 'string' ? radar.profileTitle.trim() : '';
  const titleValue = formatProfileTitle(rawTitle) || EM_DASH;
  const titleAvailable = titleValue !== EM_DASH;
  const clubsAvailable = isCountAvailable(clubCount);
  const activitiesAvailable = isCountAvailable(activityCount);

  const semester = radar?.semesterId || radar?.semesterCode;

  const eriValue = eriAvailable ? formatEri(radar?.eri as number) : EM_DASH;
  const clubsValue = clubsAvailable ? formatCount(clubCount as number) : EM_DASH;
  const activitiesValue = activitiesAvailable ? formatCount(activityCount as number) : EM_DASH;

  const eriHint = eriAvailable ? 'Độ giàu trải nghiệm · thang 0–130' : 'Chưa tải được chỉ số trải nghiệm';
  const titleHint = !titleAvailable
    ? 'Chưa có danh hiệu'
    : semester
      ? `Học kỳ ${semester}`
      : 'Danh hiệu từ hệ thống';
  const clubsHint = 'Danh sách đã duyệt từ hệ thống';
  const activitiesHint = activitiesAvailable
    ? 'Hoạt động có điểm danh đã xác minh'
    : 'Chưa có số hoạt động đã xác minh';

  return [
    { id: 'eri', label: 'Chỉ số trải nghiệm (ERI)', value: eriValue, hint: eriHint, iconKind: ICON_KINDS.zap },
    { id: 'title', label: 'Danh hiệu', value: titleValue, hint: titleHint, iconKind: ICON_KINDS.star },
    { id: 'clubs', label: 'CLB đã tham gia', value: clubsValue, hint: clubsHint, iconKind: ICON_KINDS.users },
    { id: 'activities', label: 'Hoạt động đã tham gia', value: activitiesValue, hint: activitiesHint, iconKind: ICON_KINDS.check },
  ];
}
