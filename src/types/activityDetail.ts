// types/activityDetail.ts
import type { ActivityStatus } from './activity';

export type DetailTabKey = 'overview' | 'rewards' | 'documents' | 'media' | 'assignments' | 'recruitment' | 'contest' | 'attendance';

export interface DetailDateTime {
  /** vd: "14:00:00" */
  time: string;
  /** vd: "12/11/2026" */
  date: string;
}

export interface RecruitmentRole {
  id: string;
  title: string;
  kind: string;
  approved: number;
  capacity: number;
  note: string;
}

export interface Recruitment {
  open: boolean;
  description: string;
  notice: string;
  visibility: string;
  roles: RecruitmentRole[];
}

export interface Assignment {
  id: string;
  name: string;
  initials: string;
  roleLabel: string;
  duty: string;
  avatarBg: string;
  avatarColor: string;
}

export interface DocumentItem {
  id: string;
  name: string;
  url: string;
  provider: string;
  fileName?: string | null;
  mimeType?: string | null;
}

export interface MediaItem {
  id: string;
  title: string;
  kind: 'image' | 'video';
  url: string;
  fileName?: string | null;
  mimeType?: string | null;
}

export interface AttendanceItem {
  id: string;
  sessionId: number | null;
  attendanceDate: string;
  checkedInAtUtc: string | null;
  status: string;
  verificationStatus: string;
}

export interface AttendanceInfo {
  count: number;
  emptyText: string;
  sessionHint: string;
  items: AttendanceItem[];
}

export interface ActivityDetail {
  clubId: number;
  semesterId?: string;
  organizerCampusCode?: string | null;
  discoveryTags?: { id: string; label: string; kind: string }[];
  sourceStatus?: string;
  canRegister: boolean;
  isEligible: boolean;
  id: string;
  title: string;
  status: ActivityStatus;
  bannerColor: string;
  coverImageUrl: string | null;
  hubLabel: string;
  day: string;
  /** Số tháng, vd: "11" */
  month: string;
  clubName: string;
  /** vd: "14:00 12/11/2026" */
  timeSummary: string;
  startAt: DetailDateTime;
  endAt: DetailDateTime;
  registrationOpensAt?: string | null;
  registrationClosesAt?: string | null;
  location: string;
  organizer: string;
  about: string;
  contactNote: string;
  recruitment: Recruitment;
  assignmentsNote: string;
  assignments: Assignment[];
  attendance: AttendanceInfo;
  documents: DocumentItem[];
  media: MediaItem[];
  /** Người dùng đã đăng ký (từ API — đọc khi mở màn, không chỉ local state). */
  isRegistered: boolean;
  /** GUID phiên bản đăng ký — bắt buộc gởi lại khi hủy (expectedVersion). */
  registrationVersion: string | null;
  /** BE cho phép hủy (chưa bắt đầu, chưa có attendance, còn scheduled). */
  canCancelRegistration: boolean;
}

export interface RegisterState {
  registered: boolean;
  loading: boolean;
  disabled: boolean;
  /** Đang gọi API hủy đăng ký. */
  cancelling: boolean;
  /** Được phép hủy: canCancelRegistration + có registrationVersion (GUID). */
  canCancel: boolean;
}
