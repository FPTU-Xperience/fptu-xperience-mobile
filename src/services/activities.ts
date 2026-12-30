// services/activities.ts
//
// Nguồn dữ liệu thật cho hoạt động (activities) qua FPTU ClubHub API Gateway.
//
// - Feed:  GET  /api/v2/activities/feed?search=&status=&pageSize=
// - Detail:GET  /api/v2/activities/{id}
// - Tài liệu/Media: GET /api/activities/{id}/resources
// - Điểm danh của tôi: GET /api/activities/{id}/my-attendance
// - Đăng ký: POST /api/activities/{id}/participants   (body {} → dùng actor)
// - Hủy đăng ký: POST /api/activities/{id}/registration/cancel
//
// Service trả về ĐÚNG kiểu UI trong `types/activity.ts` + `types/activityDetail.ts`
// để component không phải đổi. Phần field API không trả (màu banner, icon…)
// được sinh deterministic trong `uiDerive.ts`.

import { randomUUID } from 'expo-crypto';

import { apiFetch, toQuery } from '@/services/apiClient';
import { publicImageUrl } from '@/services/publicMedia';
import {
  decorFor,
  formatTimes,
  toActivityStatus,
  type DecorPalette,
} from '@/services/uiDerive';
import type {
  ActivityEvent,
  ActivityFeed,
  ActivityFilter,
  ActivityStatus,
  FetchActivitiesParams,
  FilterKey,
} from '@/types/activity';
import type {
  ActivityDetail,
  AttendanceInfo,
  AttendanceItem,
  DocumentItem,
  MediaItem,
} from '@/types/activityDetail';
import type {
  ActivityResourceGallery,
  MyAttendancePage,
  ParticipantResult,
  StudentActivityItem,
  StudentActivityPage,
} from '@/types/api';

const CAMPUS_FALLBACK = 'FPTU HÀ NỘI - HOLA';

/** Filter tĩnh — API không có trường "workshop" nên bỏ nhóm đó. */
const FILTERS: ActivityFilter[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'upcoming', label: 'Sắp diễn ra' },
  { key: 'ongoing', label: 'Đang diễn ra' },
];

/** Map filter UI → status API (feed chỉ hỗ trợ UPCOMING | LIVE). */
function statusForFilter(filter: FilterKey): 'UPCOMING' | 'LIVE' | null {
  if (filter === 'upcoming') return 'UPCOMING';
  if (filter === 'ongoing') return 'LIVE';
  return null;
}

/** Chuyển 1 item API → ActivityEvent của UI. */
function toActivityEvent(item: StudentActivityItem): ActivityEvent {
  const decor: DecorPalette = decorFor(item.clubCode || item.clubName || String(item.id));
  const t = formatTimes(item.startTime, item.endTime);
  const status: ActivityStatus = toActivityStatus(item.status);

  return {
    id: String(item.id),
    clubId: item.clubId,
    canRegister: item.canRegister === true,
    isEligible: item.isEligible === true,
    club: item.clubName || item.clubCode || (item.clubId === 0 ? 'Công tác sinh viên' : 'CLB'),
    status,
    categoryLabel: item.discoveryTags?.find((tag) => tag.kind === 'category')?.label,
    category: 'hackathon',
    title: item.title,
    bannerLocation: item.location || '',
    bannerColor: decor.banner,
    coverImageUrl: publicImageUrl(item.coverImageUrl),
    day: t.day,
    month: t.monthLabel,
    dateBoxBg: decor.dateBoxBg,
    dateBoxColor: decor.dateBoxColor,
    organizer: item.clubName || item.clubCode || (item.clubId === 0 ? 'Công tác sinh viên' : ''),
    name: item.title,
    time: t.time,
    venue: { kind: 'pin', label: item.location || '' },
    footer: {
      kind: 'attendees',
      label: item.isRegistered ? 'Bạn đã đăng ký' : item.canRegister ? 'Mở đăng ký' : 'Chưa thể đăng ký',
    },
    isRegistered: item.isRegistered,
    registrationVersion: item.registrationVersion ?? null,
    canCancelRegistration: item.canCancelRegistration,
  };
}

/**
 * GET /api/v2/activities/feed — phân trang theo page (1-based), khớp API.
 * @param keyword từ khoá tìm kiếm (title/description)
 * @param filter all | upcoming | ongoing
 * @param cursor số trang (1-based); null = trang đầu.
 * @param limit số hoạt động mỗi trang (pageSize); bỏ trống = 10.
 */
export async function fetchActivities(params: FetchActivitiesParams = {}): Promise<ActivityFeed> {
  const { keyword = '', filter = 'all', scope = 'all', clubId, cursor = null, limit, recruitmentOnly = false } = params;
  const pageSize = scope === 'all' && !recruitmentOnly ? limit ?? 10 : Math.max(24, limit ?? 10);
  const path = recruitmentOnly ? '/api/activities/recruitment-directory' : '/api/v2/activities/feed';
  const search = keyword.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd');
  let page = cursor === null ? 1 : Number(cursor);
  let scopeVersion: string | undefined;

  // The feed already applies access rules. Skip empty filtered pages until a match or the end.
  for (;;) {
    const query = toQuery(recruitmentOnly ? { page, pageSize } : {
      clubId, search: keyword.trim() || null, status: statusForFilter(filter), page, pageSize,
    });
    const data = await apiFetch<StudentActivityPage>(path + query);
    if (!Array.isArray(data.items) || data.page !== page || !Number.isInteger(data.totalPages)
      || data.totalPages < 0 || data.totalPages > 1000 || typeof data.scopeVersion !== 'string') {
      throw new Error('Danh sách hoạt động không hợp lệ.');
    }
    if (scopeVersion !== undefined && data.scopeVersion !== scopeVersion) {
      throw new Error('Quyền xem hoạt động đã thay đổi. Hãy tải lại danh sách.');
    }
    scopeVersion = data.scopeVersion;
    const scoped = data.items.filter((item) => scope === 'all'
      || (scope === 'campus' ? item.clubId === 0 || Boolean(item.organizerCampusCode?.trim())
        : item.clubId > 0 && (scope !== 'internal' || item.isInternal === true)));
    const matching = recruitmentOnly ? scoped.filter((item) => {
      const label = [item.title, item.location, item.clubName, item.clubCode].join(' ')
        .normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd');
      return (!clubId || item.clubId === clubId)
        && (!statusForFilter(filter) || item.status === statusForFilter(filter))
        && label.includes(search);
    }) : scoped;
    const nextCursor = page < data.totalPages ? page + 1 : null;
    if (matching.length || nextCursor === null) {
      return {
        campus: CAMPUS_FALLBACK,
        semester: matching[0]?.semesterId ?? '',
        scope,
        events: matching.map(toActivityEvent),
        filters: FILTERS,
        total: scope === 'all' && (!recruitmentOnly || (!search && !clubId && filter === 'all')) ? data.totalItems : undefined,
        nextCursor,
      };
    }
    page = nextCursor;
  }
}

/**
 * GET /api/v2/activities/{id}
 *
 * Tuyển nhân sự và phân công được đọc riêng theo loại hoạt động.
 */
export async function fetchActivityDetail(id: string): Promise<ActivityDetail | null> {
  const activityId = Number(id);
  if (!Number.isFinite(activityId)) return null;

  const item = await apiFetch<StudentActivityItem>(`/api/v2/activities/${activityId}`);
  const decor = decorFor(item.clubCode || item.clubName || String(item.id));
  const t = formatTimes(item.startTime, item.endTime);

  return {
    id: String(item.id),
    clubId: item.clubId,
    semesterId: item.semesterId ?? undefined,
    organizerCampusCode: item.organizerCampusCode,
    discoveryTags: item.discoveryTags,
    sourceStatus: item.status,
    canRegister: item.canRegister === true,
    isEligible: item.isEligible === true,
    title: item.title,
    status: toActivityStatus(item.status),
    bannerColor: decor.banner,
    coverImageUrl: publicImageUrl(item.coverImageUrl),
    hubLabel: item.clubName || item.clubCode || 'CLUBHUB',
    day: t.day,
    month: t.month,
    clubName: item.clubName || item.clubCode || '',
    timeSummary: t.timeSummary,
    startAt: { time: t.startTime, date: t.startDate },
    endAt: { time: t.endTime, date: t.endDate },
    registrationOpensAt: item.registrationOpensAt,
    registrationClosesAt: item.registrationClosesAt,
    location: item.location || '',
    organizer: item.clubName || item.clubCode || (item.clubId === 0 ? 'Công tác sinh viên' : ''),
    about: item.description || '',
    contactNote: '',
    recruitment: {
      open: false,
      description: '',
      notice: '',
      visibility: '',
      roles: [],
    },
    assignmentsNote: '',
    assignments: [],
    attendance: {
      count: 0,
      emptyText: 'Bạn chưa có lượt điểm danh trong hoạt động này.',
      sessionHint: 'Nguồn phiên chỉ dành cho người đã đăng ký và còn đủ điều kiện tham gia.',
      items: [],
    },
    documents: [],
    media: [],
    // Trạng thái đăng ký hiện tại của user (endpoint detail trả sẵn theo
    // actor) — để màn chi tiết mở lại ở đúng trạng thái "đã đăng ký".
    isRegistered: item.isRegistered === true,
    registrationVersion: item.registrationVersion ?? null,
    canCancelRegistration: item.canCancelRegistration === true,
  };
}

/**
 * GET /api/activities/{id}/resources → tách tài liệu và media.
 * `kind` của API: IMAGE | VIDEO | DOCUMENT | EMBED | LINK.
 */
export async function fetchActivityResources(
  id: string,
): Promise<{ documents: DocumentItem[]; media: MediaItem[] }> {
  const activityId = Number(id);
  if (!Number.isFinite(activityId)) return { documents: [], media: [] };

  const gallery = await apiFetch<ActivityResourceGallery>(
    `/api/activities/${activityId}/resources`,
  );

  const documents: DocumentItem[] = [];
  const media: MediaItem[] = [];

  for (const r of gallery.items ?? []) {
    const kind = (r.kind ?? '').toUpperCase();
    const url = r.url?.trim();
    if (!url) continue;
    const mimeType = r.mimeType?.toLowerCase();
    const file = { url, mimeType, fileName: r.fileName };
    if (kind === 'DOCUMENT' || kind === 'EMBED' || kind === 'LINK') {
      documents.push({ ...file, id: r.id, name: r.title, provider: r.provider });
    } else if (kind === 'IMAGE' || kind === 'VIDEO' || kind === 'MEDIA') {
      media.push({ ...file, id: r.id, title: r.title, kind: kind === 'VIDEO' || mimeType?.startsWith('video/') ? 'video' : 'image' });
    }
  }

  return { documents, media };
}

/** GET /api/activities/{id}/my-attendance → thông tin điểm danh của tôi. */
export async function fetchMyAttendance(id: string): Promise<AttendanceInfo> {
  const activityId = Number(id);
  if (!Number.isFinite(activityId)) {
    return {
      count: 0,
      emptyText: 'Bạn chưa có lượt điểm danh trong hoạt động này.',
      sessionHint: 'Nguồn phiên chỉ dành cho người đã đăng ký và còn đủ điều kiện tham gia.',
      items: [],
    };
  }

  const page = await apiFetch<MyAttendancePage>(
    `/api/activities/${activityId}/my-attendance?page=1&pageSize=50`,
  );

  const items: AttendanceItem[] = (page.items ?? []).map((item) => ({
    id: String(item.id),
    sessionId: item.sessionId ?? null,
    attendanceDate: item.attendanceDate,
    checkedInAtUtc: item.checkedInAtUtc ?? null,
    status: item.status,
    verificationStatus: item.verificationStatus,
  }));
  const count = page.total ?? items.length;

  return {
    count,
    emptyText:
      count > 0
        ? 'Danh sách lượt điểm danh của bạn trong hoạt động này.'
        : 'Bạn chưa có lượt điểm danh trong hoạt động này.',
    sessionHint: 'Nguồn phiên chỉ dành cho người đã đăng ký và còn đủ điều kiện tham gia.',
    items,
  };
}

/**
 * POST /api/activities/{id}/participants
 * Body rỗng → BE tự lấy actor (user đang đăng nhập).
 */
export async function registerForActivity(
  id: string,
): Promise<{ success: boolean; message: string }> {
  const activityId = Number(id);
  if (!Number.isFinite(activityId)) {
    return { success: false, message: 'Hoạt động không hợp lệ.' };
  }

  // Không catch: apiFetch đã chuẩn hóa lỗi tiếng Việt (ApiError) — để UI
  // hiển thị đúng thông điệp qua getApiErrorMessage.
  const result = await apiFetch<ParticipantResult>(
    `/api/activities/${activityId}/participants`,
    {
      method: 'POST',
      body: {},
      // BE bắt buộc Idempotency-Key cho thao tác ghi (ApiOperationReceipt) —
      // thiếu → 400 IDEMPOTENCY_KEY_REQUIRED ("Provide Idempotency-Key.").
      // UUID mới mỗi lần gọi, đồng bộ pattern với profile-media.ts / profile.ts.
      headers: { 'Idempotency-Key': randomUUID() },
    },
  );
  return {
    success: result.success !== false,
    message:
      result.success !== false
        ? 'Bạn đã đăng ký tham gia hoạt động thành công.'
        : 'Không thể đăng ký hoạt động này.',
  };
}

/**
 * POST /api/activities/{id}/registration/cancel
 *
 * BE yêu cầu body CHỨA ĐÚNG 1 property `expectedVersion` (GUID string) —
 * phiên bản đăng ký hiện tại, nhận từ `StudentActivityItem.registrationVersion`.
 * Thiếu / sai / kèm property khác → 400 INVALID_CANCELLATION.
 */
export async function cancelRegistration(
  id: string,
  expectedVersion: string | null,
): Promise<{ success: boolean; message: string }> {
  const activityId = Number(id);
  if (!Number.isFinite(activityId)) {
    return { success: false, message: 'Hoạt động không hợp lệ.' };
  }
  if (typeof expectedVersion !== 'string' || expectedVersion.trim() === '') {
    return { success: false, message: 'Thiếu phiên bản đăng ký để hủy. Vui lòng tải lại hoạt động.' };
  }

  const result = await apiFetch<ParticipantResult>(
    `/api/activities/${activityId}/registration/cancel`,
    {
      method: 'POST',
      body: { expectedVersion },
      headers: { 'Idempotency-Key': randomUUID() },
    },
  );
  return {
    success: result.success !== false,
    message:
      result.success !== false
        ? 'Đã hủy đăng ký hoạt động.'
        : 'Không thể hủy đăng ký.',
  };
}
