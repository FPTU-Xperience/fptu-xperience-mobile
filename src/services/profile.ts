// services/profile.ts
//
// Nguồn dữ liệu thật cho màn Hồ sơ (profile).
//
// - Người dùng:   GET /api/users/me                        → UserSummary
// - Hồ sơ chuẩn:  GET /api/users/me/profile                 → SelfProfileResponse
// - Trải nghiệm:   GET /api/users/me/experience-summary     → ExperienceSummary
// - Radar 6 trục:  GET /api/v1/declarations/me/radar        → StudentRadar
// - CLB:          GET /api/clubs/me/memberships             → filter APPROVED
//
// Quy tắc Phase 1: mọi nguồn TRỪ `/api/users/me` đều được `.catch` riêng —
// một nguồn lỗi không làm hỏng cả màn (radar/summary/clb/hồ sơ chuẩn),
// để phần thông tin cơ bản vẫn hiển thị.

import { randomUUID } from 'expo-crypto';

import { apiFetch, toQuery } from '@/services/apiClient';
import { campusInfo } from '@/services/campus';
import { initialsOf } from '@/services/uiDerive';
import { isVersionConflict } from '@/services/profile-media';
import type {
  ClubMembershipResponse,
  Contribution,
  ExperienceSummary,
  LegacyContributionItem,
  PillarRadarItem,
  SelfProfileResponse,
  StudentContributionPage,
  StudentRadar,
  UserSummary,
} from '@/types/api';
import type {
  Competency,
  Evidence,
  ProfileClub,
  ProfileFeed,
  ProfileStat,
  ProfileUser,
} from '@/types/profile';

/**
 * 9 ngành cho phép — mirror backend `StudentOnboardingRules.Majors`
 * (AuthService/Endpoints/StudentOnboardingRules.cs, `StringComparer.Ordinal`).
 * Backend KHÔNG có endpoint nào lộ danh sách ⇒ dùng hằng tĩnh. Nếu backend đổi
 * danh sách, mobile phải đồng bộ thủ công (rủi ro đã ghi trong plan).
 */
export const MAJORS: readonly string[] = [
  'Kỹ thuật phần mềm',
  'Trí tuệ nhân tạo',
  'An toàn thông tin',
  'Thiết kế mỹ thuật số',
  'Truyền thông đa phương tiện',
  'Kinh doanh quốc tế',
  'Digital Marketing',
  'Ngôn ngữ Anh',
  'Ngôn ngữ Nhật',
];

/** Một field trong `editableFields` (vd "profile.displayName", "academic.major"). */
function isEditable(editableFields: string[] | null, path: string): boolean {
  return editableFields === null || editableFields.includes(path);
}

/** Nhãn tiếng Việt cho 6 trục radar (CoreSix). */
const PILLAR_LABEL: Record<string, string> = {
  Academic: '1. Học tập',
  Research: '2. Nghiên cứu',
  Global: '3. Quốc tế',
  CultureSports: '4. Thể thao & VH',
  Community: '5. Cộng đồng',
  Entrepreneurship: '6. Khởi nghiệp',
};

const UNKNOWN = '--';

/**
 * GET /api/users/me/profile — hồ sơ chuẩn (displayName, about, skills, interests,
 * headline, major, editableFields, version).
 *
 * Đứng riêng để `fetchProfile` có thể `.catch` nguồn này: lỗi hồ sơ chuẩn
 * không làm mất tên/điểm/radar của user (vẫn lấy từ `/api/users/me`).
 */
export async function fetchSelfProfile(): Promise<SelfProfileResponse | null> {
  try {
    return await apiFetch<SelfProfileResponse>('/api/users/me/profile');
  } catch {
    return null;
  }
}

/**
 * GET /api/clubs/me/memberships → lọc APPROVED → danh sách CLB user đang sinh hoạt.
 * Pattern reuse từ `myClubs.ts:classify` (lowercase/trim → 'approved').
 */
export async function fetchApprovedClubs(): Promise<ProfileClub[]> {
  const memberships = await apiFetch<ClubMembershipResponse[]>('/api/clubs/me/memberships');
  return memberships.filter((m) => m.status.trim().toUpperCase() === 'APPROVED').map((m) => ({
    id: String(m.clubId),
    name: m.clubName,
    field: m.clubCategory || 'CLB',
    badge: (m.role || 'MEMBER').toUpperCase(),
  }));
}

// ---------------------------------------------------------------------------
// PATCH /api/users/me/profile (Phase 4 — chỉnh sửa hồ sơ)
//
// Wire (backend CanonicalProfileEndpoints.PatchAsync):
//   { expectedVersion (GUID), profile?, personal?, academic?, onboarding? }
//   — mỗi section chỉ chứa field BỊĐỔI (backend bỏ qua section rỗng).
//   — bắt buộc header `Idempotency-Key` (thiếu → 400 IDEMPOTENCY_KEY_REQUIRED).
//   — 409 STALE_PROFILE khi version lệch → refetch + retry 1 lần (đúng web).
//
// `editableFields` gate phía client (mirror web use-server-profile-images.js):
//   server vẫn enforce whitelist, nhưng chặn sớm ở UI để user thấy nhãn
//   "Chỉ đọc" thay vì lỗi.
// ---------------------------------------------------------------------------

/** Field chỉnh sửa (bằng draft đã validate ở UI) — chỉ section bị đổi. */
export interface SelfProfilePatch {
  profile?: {
    displayName?: string;
    about?: string;
    skills?: string[];
    interests?: string[];
    headline?: string | null;
  };
  personal?: {
    dateOfBirth?: string | null;
    phoneNumber?: string | null;
    address?: string | null;
  };
  academic?: {
    major?: string;
  };
}

export interface PatchSelfProfileInput {
  /** Draft từ form (chỉ section bị đổi). */
  patch: SelfProfilePatch;
  /** `version` hiện tại (GUID string). null → refetch trước. */
  version: string | null;
  /** `editableFields` hiện tại; null → không gate client (server enforce). */
  editableFields: string[] | null;
}

/**
 * PATCH /api/users/me/profile. Trả SelfProfileResponse MỚI (version mới)
 * để UI cập nhật state — KHÔNG tự refetch feed (màn gọi retry riêng).
 */
export async function patchSelfProfile(
  input: PatchSelfProfileInput,
): Promise<SelfProfileResponse> {
  const { patch, version, editableFields } = input;

  // Gate client: field nào ngoài editableFields thì chặn ngay.
  // (Server trả 403 PROFILE_FIELD_FORBIDDEN nếu bỏ qua bước này.)
  const sections: [string, Record<string, unknown> | undefined][] = [
    ['profile', patch.profile],
    ['personal', patch.personal],
    ['academic', patch.academic],
  ];
  for (const [section, data] of sections) {
    if (data === undefined) continue;
    for (const field of Object.keys(data)) {
      if (!isEditable(editableFields, `${section}.${field}`)) {
        throw new Error(`Máy chủ không cho phép sửa "${field}". Hãy tải lại hồ sơ rồi thử lại.`);
      }
    }
  }

  const doPatch = (v: string) =>
    apiFetch<SelfProfileResponse>('/api/users/me/profile', {
      method: 'PATCH',
      body: {
        expectedVersion: v,
        ...(patch.profile ? { profile: patch.profile } : {}),
        ...(patch.personal ? { personal: patch.personal } : {}),
        ...(patch.academic ? { academic: patch.academic } : {}),
      },
      headers: { 'Idempotency-Key': randomUUID() },
    });

  let v = version;
  if (!v) {
    const fresh = await fetchSelfProfile();
    if (!fresh) throw new Error('Không tải được hồ sơ để lưu thay đổi. Vui lòng thử lại.');
    v = fresh.version;
  }

  try {
    return await doPatch(v);
  } catch (err) {
    if (!isVersionConflict(err)) throw err;
    // Hồ sơ bị ai đó sửa (vd web) trong lúc điền form → lấy version mới, retry MỘT lần.
    const fresh = await fetchSelfProfile();
    if (!fresh) throw err;
    return doPatch(fresh.version);
  }
}

/** Format số thập phân 1 chữ số (ERI). */
function formatDecimal(value: number): string {
  if (!Number.isFinite(value)) return '0.0';
  return value.toFixed(1);
}

function authoritativeRadar(radar: StudentRadar | null, userId: number) {
  if (!radar?.isAuthoritative || radar.studentId !== userId) return null;
  const valid = (value: number, min: number, max: number) =>
    Number.isFinite(value) && value >= min && value <= max;
  const axesValid = Object.keys(PILLAR_LABEL).every(pillar => {
    const row = radar.radarAxes?.find(item => item.pillar === pillar);
    return row && valid(row.saturatedScore, 0, 100);
  });
  return axesValid && valid(radar.d, 0, 100) && valid(radar.j, 0, 1) &&
    valid(radar.m, 1, 1.3) && valid(radar.eri, 0, 130) ? radar : null;
}

function deriveCompetency(radar: StudentRadar | null): Competency {
  const axes = (radar ? Object.keys(PILLAR_LABEL).map(pillar => radar.radarAxes.find(row => row.pillar === pillar)!) : []).map((p: PillarRadarItem) => ({
    label: PILLAR_LABEL[p.pillar].replace(/^\d\. /, ''),
    value: p.saturatedScore,
  }));
  return {
    quote: 'Hành trình của bạn không chỉ được đo bằng điểm số',
    axes,
    depth: radar?.d ?? null,
    evenness: radar?.j ?? null,
    factor: radar?.m ?? null,
    note: radar ? 'Chỉ số ERI được tính từ các trải nghiệm đã xác minh.' : 'Chưa tải được chỉ số đã xác minh. Hãy tải lại hồ sơ để thử lại.',
    realWorldScore: radar?.plusOne?.saturatedScore ?? null,
    profileTitle: radar?.profileTitle?.replace(/Thế mạnh (\w+)/, (match, pillar: string) => PILLAR_LABEL[pillar] ? `Thế mạnh ${PILLAR_LABEL[pillar].replace(/^\d\. /, '')}` : match) ?? null,
    semester: radar?.semesterCode ?? null,
  };
}

// ---------------------------------------------------------------------------
// GET /api/users/me/contributions (Phase 5 — tab Minh chứng thật)
//
// Endpoint (AdminService / VerifiedContributionEndpoints.ListSelfAsync):
//   ?semesterId&status&pillar&page&pageSize  (pageSize mặc định 20, clamp 1–100)
//   → StudentContributionPage { items, page, pageSize, total, totalItems, totalPages }
// `items` là UNION của 2 record (backend UNION canonical + legacy kê khai cũ):
//   - ContributionResponse        (sourceNamespace "CONTRIBUTION", có rawPoints)
//   - LegacyContributionItem      (sourceNamespace "LEGACY_DECLARATION",
//                                  rawPoints ở `legacyRawPointsPreview`, nullable)
// Sắp giảm theo CreatedAtUtc. Sờ lại: 400 INVALID_PAGINATION / INVALID_STATUS /
// INVALID_PILLAR / INVALID_SEMESTER khi param ngoài bảng.
// ---------------------------------------------------------------------------

export interface FetchContributionsParams {
  page?: number;
  pageSize?: number;
  /** SUBMITTED | APPROVED | REJECTED | REVISION_REQUESTED | REVOKED (null = tất cả). */
  status?: string | null;
  /** Trụ cột (vd "Academic"). null = tất cả. */
  pillar?: string | null;
  /** Học kỳ (GUID hoặc mã, vd "2025-HK1"). null = tất cả. */
  semesterId?: string | null;
}

export interface ContributionsPage {
  items: Evidence[];
  page: number;
  totalPages: number;
  totalItems: number;
  /** `page < totalPages` — UI dùng để hiện/ẩn nút "Xem thêm". */
  hasMore: boolean;
}

/** Nhãn tiếng Việt cho trạng thái contribution (mirror web EXPERIENCE_STATES). */
export const CONTRIBUTION_STATUS_LABEL: Record<string, string> = {
  SUBMITTED: 'Chờ xét duyệt',
  APPROVED: 'Đã ghi nhận',
  REJECTED: 'Không thông qua',
  REVISION_REQUESTED: 'Cần bổ sung minh chứng',
  REVOKED: 'Đã thu hồi',
};

/** Nhãn nguồn minh chứng (SourceType backend → tiếng Việt). */
const CONTRIBUTION_SOURCE_LABEL: Record<string, string> = {
  CLUB: 'Câu lạc bộ',
  EXTERNAL: 'Ngoại CLB',
  CLOSING_DUTY: 'Trực kết thúc sự kiện',
};

/** ISO → DD/MM/YYYY (giờ local) — mirror cách `uiDerive.formatTimes` dùng `new Date`. */
function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/**
 * Map union Contribution (canonical + legacy) → Evidence UI.
 * `rawPoints` chỉ có nghĩa khi APPROVED (backend `recognitionStatus`); giữ nguyên
 * giá trị, UI quyết định chỉ hiện điểm khi status = APPROVED.
 */
function mapContributionToEvidence(
  item: Contribution | LegacyContributionItem,
): Evidence {
  const status = (item.status ?? '').trim().toUpperCase();
  const isLegacy = 'legacyRawPointsPreview' in item;
  const rawPoints: number | null = isLegacy
    ? item.legacyRawPointsPreview
    : item.rawPoints;
  const source = item.sourceType || 'MINH_CHUNG';

  const evidence: Evidence = {
    id: item.id,
    sourceType: source,
    legacy: isLegacy,
    title: item.title,
    issuer: CONTRIBUTION_SOURCE_LABEL[source] ?? source,
    date: formatDate(item.occurredAt),
    occurredAt: item.occurredAt,
    semesterId: item.semesterId,
    status,
    rawPoints: typeof rawPoints === 'number' && Number.isFinite(rawPoints) ? rawPoints : null,
  };
  // Chỉ record canonical có `clubId` (legacy không có trường này).
  if (!isLegacy) evidence.clubId = item.clubId ?? null;
  return evidence;
}

/**
 * GET /api/users/me/contributions (phân trang). Lỗi → throw (UI tab tự hiện
 * ErrorState + retry + load-more) — không `.catch` nuốt như các nguồn feed.
 */
export async function fetchContributions(
  params: FetchContributionsParams = {},
): Promise<ContributionsPage> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));

  const data = await apiFetch<StudentContributionPage>(
    `/api/users/me/contributions${toQuery({
      status: params.status,
      pillar: params.pillar,
      semesterId: params.semesterId,
      page,
      pageSize,
    })}`,
  );

  const items = (data?.items ?? []).map(mapContributionToEvidence);
  const totalPages = Math.max(1, data?.totalPages ?? 1);

  return {
    items,
    page,
    totalPages,
    totalItems: data?.totalItems ?? items.length,
    hasMore: page < totalPages,
  };
}

/**
 * GET /api/users/me + /api/users/me/profile + /api/users/me/experience-summary
 * + /api/v1/declarations/me/radar + /api/clubs/me/memberships (approved)
 *
 * Chỉ `/api/users/me` là nguồn bắt buộc (lỗi → cả feed lỗi). Các nguồn còn lại
 * tự `.catch` về null/[] để hồ sơ vẫn hiện được phần thông tin cơ bản thay vì
 * trắng toàn bộ khi radar/summary/clb/hồ sơ chuẩn chưa có dữ liệu.
 */
export async function fetchProfile(campusOverride = ''): Promise<ProfileFeed> {
  const [me, selfProfile, summary, rawRadar, clubs] = await Promise.all([
    apiFetch<UserSummary>('/api/users/me'),
    fetchSelfProfile(),
    apiFetch<ExperienceSummary>('/api/users/me/experience-summary').catch(() => null),
    apiFetch<StudentRadar>('/api/v1/declarations/me/radar?scope=PERIOD').catch(() => null),
    fetchApprovedClubs().catch(() => null),
  ]);

  const radar = authoritativeRadar(rawRadar, me.id);
  const displayName = selfProfile?.profile.displayName || me.fullName || me.username;
  const campus = campusInfo(me.campusCode);
  const user: ProfileUser = {
    name: displayName,
    accountName: me.fullName || me.username,
    headline: selfProfile?.profile.headline ?? '',
    interests: selfProfile?.profile.interests ?? [],
    initials: initialsOf(displayName),
    statusLabel: radar?.profileTitle ?? UNKNOWN,
    major: selfProfile?.academic.major ?? UNKNOWN,
    cohort: radar?.semesterCode ?? UNKNOWN,
    campusCode: me.campusCode ?? 'HAN',
    university: campus.university,
    campusName: campus.name,
    bio: selfProfile?.profile.about ?? '',
    coverImageUrl: selfProfile?.profile.coverImageUrl ?? null,
    avatarUrl: selfProfile?.profile.avatarUrl ?? null,
    coverText: 'Make your time\nmean something.',
  };

  const stats: ProfileStat[] = [
    {
      id: 'eri',
      label: 'Chỉ số ERI',
      value: radar ? formatDecimal(radar.eri) : '—',
      hint: deriveCompetency(radar).profileTitle ?? UNKNOWN,
      iconKind: 'zap',
    },
    {
      id: 'xp',
      label: 'Xperience Point',
      value: summary ? String(summary.rawExperiencePoints) : '—',
      hint: 'Điểm tích lũy đã xác minh',
      iconKind: 'star',
    },
    {
      id: 'attendance',
      label: 'Lượt điểm danh',
      value: summary ? String(summary.verifiedAttendanceCount) : '—',
      hint: 'Qua quét mã QR',
      iconKind: 'check',
    },
    {
      id: 'clubs',
      label: 'CLB tham gia',
      // Cùng nguồn với menu m1 (danh sách membership approved) → nhất quán.
      value: clubs ? String(clubs.length) : '—',
      hint: 'Đang sinh hoạt',
      iconKind: 'users',
    },
  ];

  // skills thật từ hồ sơ chuẩn (fallback interests — 2 nguồn cùng từ profile).
  const skills =
    selfProfile?.profile.skills?.length
      ? selfProfile.profile.skills
      : (selfProfile?.profile.interests ?? []);

  // Số CLB trong menu theo danh sách membership thật (không phải summary).
  const clubsCount = clubs?.length;

  return {
    campus: campusOverride || campus.display,
    user,
    stats,
    competency: deriveCompetency(radar),
    skills,
    clubs: clubs ?? [],
    clubsAvailable: clubs !== null,
    menu: [
      { id: 'm1', label: 'Câu lạc bộ của tôi', count: clubsCount, iconKind: 'flag' },
      { id: 'm2', label: 'Lịch học & Sự kiện đã lưu', iconKind: 'calendar' },
      { id: 'm3', label: 'Trải nghiệm cá nhân & Minh chứng', iconKind: 'trophy' },
    ],
    selfProfile,
  };
}
