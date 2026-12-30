// services/myClubs.ts
//
// Nguồn dữ liệu thật cho màn "CLB của tôi".
//
// - Memberships của tôi: GET /api/clubs/me/memberships → ClubMembershipResponse[]
// - Hoạt động sắp tới của CLB: GET /api/v2/activities/feed?clubId=
// - CLB đang tuyển (gợi ý): GET /api/clubs?active=true&recruiting=true
//
// Quy tắc: thành viên được duyệt → `clubs`; hồ sơ đang chờ → `applications`
// (tab pending); bị từ chối / đã rút → tab history.

import { apiFetch, getApiErrorMessage, toQuery } from '@/services/apiClient';
import { publicImageUrl } from '@/services/publicMedia';
import { decorFor } from '@/services/uiDerive';
import type {
  Application,
  ApplicationResult,
  ApplicationTabKey,
  FeaturedClub,
  MyClub,
  MyClubsFeed,
} from '@/types/myClubs';
import type {
  ClubDirectory,
  ClubMembershipResponse,
  StudentActivityPage,
} from '@/types/api';

const pad = (n: number) => String(n).padStart(2, '0');

/** "dd/MM/yyyy" */
function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** Membership của tôi → (tab, result) của UI. */
function classify(status: string): { tab: ApplicationTabKey; result: ApplicationResult } {
  const s = (status ?? '').trim().toLowerCase();
  if (s === 'pending' || s === 'invited') return { tab: 'pending', result: 'pending' };
  if (s === 'approved') return { tab: 'approved', result: 'approved' };
  // Rejected / Withdrawn / Cancelled → lịch sử.
  return { tab: 'history', result: 'rejected' };
}

/**
 * GET /api/clubs/me/memberships
 * @param campus campus hiện tại (để dựng `hubLabel`)
 */
export async function fetchMyClubMemberships(): Promise<ClubMembershipResponse[]> {
  return apiFetch<ClubMembershipResponse[]>('/api/clubs/me/memberships');
}

export async function fetchMyClubs(): Promise<MyClubsFeed> {
  const memberships = await fetchMyClubMemberships();

  const clubs: MyClub[] = [];
  const applications: Application[] = [];

  for (const m of memberships ?? []) {
    const { tab, result } = classify(m.status);

    // Chỉ thành viên được duyệt mới hiện ở danh sách "CLB của tôi".
    if (result === 'approved') {
      const decor = decorFor(m.clubCode || m.clubName);
      clubs.push({
        id: String(m.clubId),
        code: m.clubCode,
        name: m.clubName,
        role: m.role || 'Thành viên',
        subtitle: m.clubCategory || null,
        hubLabel: m.clubCode || 'CLUBHUB',
        tagline: m.requestMessage ?? '',
        bannerColor: decor.banner,
        logoUrl: publicImageUrl(m.logoUrl),
        logoBg: decor.logoBg,
        logoCode: (m.clubCode ?? '').slice(0, 2).toUpperCase() || 'CLB',
        nextActivity: null, // gắn bên dưới
      });
    } else {
      applications.push({
        id: String(m.id),
        clubId: String(m.clubId),
        clubName: m.clubName,
        logoUrl: publicImageUrl(m.logoUrl),
        appliedAt: formatDate(m.requestedAtUtc),
        tab,
        result,
      });
    }
  }

  // Gắn hoạt động sắp tới cho từng CLB (lỗi cục bộ không được làm hỏng cả list).
  await Promise.all(
    clubs.map(async (club) => {
      try { club.nextActivity = await fetchNextActivity(club.id); }
      catch { club.nextActivityUnavailable = true; }
    }),
  );

  try {
    const featured = await fetchFeaturedClubs(new Set(clubs.map((c) => c.id)));
    return { clubs, applications, featured };
  } catch (issue) {
    return { clubs, applications, featured: [], featuredError: getApiErrorMessage(issue) };
  }
}

/** Hoạt động sắp nhất của 1 CLB. */
async function fetchNextActivity(clubId: string) {
  const query = toQuery({ clubId: Number(clubId), page: 1, pageSize: 1 });
  const page = await apiFetch<StudentActivityPage>(`/api/v2/activities/feed${query}`);
  if (!Array.isArray(page?.items)) throw new Error('Chưa tải được lịch hoạt động của CLB.');
  const item = page.items[0];
  return item ? { id: String(item.id), title: item.title, date: formatDate(item.startTime) } : null;
}

/** CLB đang tuyển, loại trừ các CLB user đã vào. */
async function fetchFeaturedClubs(memberIds: Set<string>): Promise<FeaturedClub[]> {
  const query = toQuery({ active: true, recruiting: true });
  const list = await apiFetch<ClubDirectory[]>(`/api/clubs${query}`);
  return list.filter((club) => !memberIds.has(String(club.id))).slice(0, 3).map((club) => ({
    id: String(club.id),
    name: club.name,
    logoUrl: publicImageUrl(club.logoUrl),
    tag: (club.category || 'CLB').toUpperCase(),
    tagBg: '#E0F2F1',
    tagColor: '#0F766E',
    description: club.scheduleLabel ?? club.description ?? '',
  }));
}
