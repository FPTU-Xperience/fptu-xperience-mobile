// services/schedule.ts
//
// Nguồn dữ liệu thật cho màn Lịch trình.
//
// - Sắp diễn ra: GET /api/v2/activities/feed?status=UPCOMING&pageSize=
//   (phân trang theo page, API trả sắp theo thời gian bắt đầu)
// - Đang diễn ra: GET /api/v2/activities/feed?status=LIVE (giới hạn hiển thị)
// - Đã tham gia: GET /api/users/me/activity-history (cùng source với web
//   "Lịch trình của tôi" — PersonalPages/MySchedulePage). Lỗi riêng,
//   không làm hỏng tab sắp tới / đang diễn ra.

import { apiFetch, getApiErrorMessage, toQuery } from '@/services/apiClient';
import { decorFor } from '@/services/uiDerive';
import type { ScheduleEvent, ScheduleFeed } from '@/types/schedule';
import type {
  StudentActivityItem,
  StudentActivityPage,
  UserActivityHistoryItem,
  UserActivityHistoryPage,
} from '@/types/api';

const CAMPUS_FALLBACK = 'FPTU HÀ NỘI - HOLA';

/** Số hoạt động "đang diễn ra" tối đa hiển thị (LIVE không cần cuộn dài). */
const LIVE_LIMIT = 5;

/** Thứ trong tuần (vi) — dùng cho nhãn "TH 11" (ngày). */
const WEEKDAY_VN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

const pad = (n: number) => String(n).padStart(2, '0');

/** StudentActivityItem → ScheduleEvent của UI. */
function toScheduleEvent(item: StudentActivityItem): ScheduleEvent {
  const decor = decorFor(item.clubCode || item.clubName || String(item.id));
  const start = new Date(item.startTime);
  const end = new Date(item.endTime);
  const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

  return {
    id: String(item.id),
    day: pad(start.getDate()),
    // "TH 11" = thứ trong tuần + ngày trong tháng.
    month: `${WEEKDAY_VN[start.getDay()]} ${start.getDate()}`,
    dateBoxBg: decor.dateBoxBg,
    dateBoxColor: decor.dateBoxColor,
    club: item.clubName || item.clubCode || '',
    category: item.clubCode || 'Hoạt động',
    name: item.title,
    time: `${hhmm(start)} - ${hhmm(end)}`,
    venue: item.location || '',
    // Đã đăng ký → vé đã xác nhận; chưa đăng ký → chờ check-in.
    // `isRegistered` là cờ authoritative từ backend. `nextAction=CHECK_IN`
    // cũng là tín hiệu tương thích cho các response cũ.
    isRegistered: item.isRegistered === true || item.nextAction === 'CHECK_IN',
    status: item.isRegistered || item.nextAction === 'CHECK_IN' ? 'confirmed' : 'pending',
    action: item.isRegistered || item.nextAction === 'CHECK_IN' ? 'qr' : 'ticket',
    registrationVersion: item.registrationVersion ?? null,
    canCancelRegistration: item.canCancelRegistration,
  };
}

/** Item LIVE → ScheduleEvent: status 'live' (đang diễn ra, sẵn sàng check-in). */
function toLiveEvent(item: StudentActivityItem): ScheduleEvent {
  return {
    ...toScheduleEvent(item),
    status: 'live',
    action: 'qr',
  };
}

// ---------------------------------------------------------------------------
// Tab "Đã tham gia" — GET /api/users/me/activity-history (cùng nguồn với web
// "Lịch trình của tôi"). Khác web: web lọc phiên SẮP TỚI (endTime > now); tab
// này lọc PHIÊN ĐÃ XẢY RA (endTime ≤ now hoặc COMPLETED, loại CANCELLED).
// ---------------------------------------------------------------------------

const HISTORY_PAGE_SIZE = 100;
const MAX_HISTORY_PAGES = 3;
const ATTENDED_LIMIT = 30;

/** Row activity-history → ScheduleEvent của tab "Đã tham gia". */
function toAttendedEvent(row: UserActivityHistoryItem): ScheduleEvent {
  const decor = decorFor(row.clubName || String(row.clubId));
  const start = new Date(row.startTime);
  const end = new Date(row.endTime);
  const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

  return {
    id: String(row.activityId),
    day: pad(start.getDate()),
    month: `${WEEKDAY_VN[start.getDay()]} ${start.getDate()}`,
    dateBoxBg: decor.dateBoxBg,
    dateBoxColor: decor.dateBoxColor,
    club: row.clubName || String(row.clubId),
    category: 'Hoạt động',
    name: row.title,
    time: `${hhmm(start)} - ${hhmm(end)}`,
    venue: row.location || '',
    status: 'attended',
    action: 'qr',
    isRegistered: true,
    registrationVersion: null,
    canCancelRegistration: false,
  };
}

const isUpper = (v: string | null | undefined, target: string) =>
  (v ?? '').trim().toUpperCase() === target;

/**
 * Chỉ coi row là "đã tham gia" khi activity-history có bằng chứng điểm danh
 * của chính user. Việc activity đã COMPLETED hoặc endTime đã qua chỉ nói rằng
 * buổi đã kết thúc, không nói user đã tham dự.
 */
function isAttendedRow(row: UserActivityHistoryItem): boolean {
  if (isUpper(row.activityStatus, 'CANCELLED') || isUpper(row.sessionStatus, 'CANCELLED')) return false;

  const attendanceStatus = (row.attendanceStatus ?? '').trim().toUpperCase();
  const verificationStatus = (row.verificationStatus ?? '').trim().toUpperCase();
  const hasAttendanceRecord = row.attendanceId !== null || Boolean(row.checkedInAt);
  if (!hasAttendanceRecord) return false;

  // Absent/revoked không phải là điểm danh hợp lệ. Pending cũng không được
  // đưa vào tab đã tham gia cho tới khi backend xác nhận lượt điểm danh.
  if (['ABSENT', 'REVOKED', 'CANCELLED', 'PENDING'].includes(attendanceStatus)) return false;
  if (['REVOKED', 'CANCELLED', 'PENDING'].includes(verificationStatus)) return false;

  // Backend dùng Present/Late cho attendance và VERIFIED cho lượt đã xác nhận.
  // Chấp nhận một trong hai tín hiệu hợp lệ để tương thích các row legacy.
  return (
    ['PRESENT', 'LATE', 'ATTENDED'].includes(attendanceStatus) ||
    verificationStatus === 'VERIFIED'
  );
}

/**
 * GET /api/users/me/activity-history (chạy tới khi hết trang, giới hạn
 * MAX_HISTORY_PAGES) → list "đã tham gia", mới nhất trước, loại trùng theo
 * activityId, tối đa ATTENDED_LIMIT.
 */
async function fetchAttended(): Promise<ScheduleEvent[]> {
  const all: UserActivityHistoryItem[] = [];
  let page = 1;
  let total = 1;
  do {
    const data = await apiFetch<UserActivityHistoryPage>(
      `/api/users/me/activity-history${toQuery({ page, pageSize: HISTORY_PAGE_SIZE })}`,
    );
    for (const row of data.items ?? []) all.push(row);
    total = data.totalPages ?? 1;
    page += 1;
  } while (page - 1 < total && page - 1 < MAX_HISTORY_PAGES);

  const seen = new Set<string>();
  return all
    .filter(isAttendedRow)
    .sort((a, b) => Date.parse(b.startTime) - Date.parse(a.startTime))
    .filter((row) => {
      const key = String(row.activityId);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, ATTENDED_LIMIT)
    .map(toAttendedEvent);
}

/**
 * GET /api/v2/activities/feed — màn Lịch trình (tab "Sắp tới").
 *
 * @param cursor số trang (1-based); null = trang đầu.
 * @param limit số hoạt động mỗi trang (pageSize); bỏ trống = 10.
 *
 * "Đang diễn ra" (LIVE) và "Đã tham gia" (activity-history) không phân trang:
 * chỉ trang đầu mới tải — LIVE giới hạn LIVE_LIMIT, attended tối đa
 * ATTENDED_LIMIT. Lỗi của hai nguồn này không làm hỏng "sắp tới".
 */
export async function fetchSchedule(params: {
  campus?: string;
  cursor?: string | number | null;
  limit?: number;
} = {}): Promise<ScheduleFeed> {
  const { campus = '', cursor = null, limit } = params;
  const pageSize = limit ?? 10;
  const page = cursor === null ? 1 : Number(cursor);

  const [upcomingPage, liveResult, attendedResult] = await Promise.all([
    apiFetch<StudentActivityPage>(
      `/api/v2/activities/feed${toQuery({ status: 'UPCOMING', page, pageSize })}`,
    ),
    page === 1
      ? Promise.allSettled([apiFetch<StudentActivityPage>(
          `/api/v2/activities/feed${toQuery({ status: 'LIVE', page: 1, pageSize: LIVE_LIMIT })}`,
        )]).then(([result]) => result)
      : null,
    page === 1 ? Promise.allSettled([fetchAttended()]).then(([result]) => result) : null,
  ]);
  const sourceErrors: ScheduleFeed['sourceErrors'] = {};
  if (liveResult?.status === 'rejected') sourceErrors.live = getApiErrorMessage(liveResult.reason);
  if (attendedResult?.status === 'rejected') sourceErrors.attended = getApiErrorMessage(attendedResult.reason);
  const livePage = liveResult?.status === 'fulfilled' ? liveResult.value : null;
  const attended = attendedResult?.status === 'fulfilled' ? attendedResult.value : [];

  // API trả sắp theo giờ bắt đầu; bỏ qua item đã bắt đầu (khung giờ trôi qua).
  const now = Date.now();
  const isRegistered = (item: StudentActivityItem) =>
    item.isRegistered === true || item.nextAction === 'CHECK_IN';

  // Đây là lịch trình cá nhân, nên chỉ hiển thị hoạt động user đã đăng ký.
  // Feed UPCOMING/LIVE cũng trả các hoạt động khám phá chưa đăng ký; nếu đưa
  // chúng vào đây sẽ làm UI gán nhãn sai "Chờ check-in".
  const upcomingThisWeek = (upcomingPage.items ?? [])
    .filter((item) => new Date(item.startTime).getTime() > now && isRegistered(item))
    .map(toScheduleEvent);

  // LIVE: chỉ giữ các hoạt động user đã đăng ký; hoạt động chưa đăng ký thuộc
  // tab Activity, không thuộc lịch trình cá nhân.
  const live = livePage
    ? (livePage.items ?? []).filter(isRegistered).map(toLiveEvent)
    : [];

  const totalPages = upcomingPage.totalPages ?? 1;

  return {
    campus: campus || CAMPUS_FALLBACK,
    upcomingThisWeek,
    live,
    attended,
    sourceErrors,
    total: upcomingPage.totalItems ?? upcomingThisWeek.length,
    // Còn trang tiếp theo → cuộn; không thì null (đã hết).
    nextCursor: page < totalPages ? page + 1 : null,
  };
}
