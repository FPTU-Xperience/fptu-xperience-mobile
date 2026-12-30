// types/activity.ts
export type ActivityStatus = 'upcoming' | 'ongoing' | 'ended';
export type ActivityCategory = 'hackathon' | 'music' | 'workshop';
export type VenueKind = 'pin' | 'music' | 'users';
export type FooterKind = 'attendees' | 'likes' | 'perk';
export type FilterKey = 'all' | 'upcoming' | 'ongoing' | 'workshop';
export type ActivityScope = 'all' | 'campus' | 'club' | 'internal';

export interface ActivityEvent {
  clubId: number;
  canRegister: boolean;
  isEligible: boolean;
  id: string;
  club: string;
  status: ActivityStatus;
  category: ActivityCategory;
  categoryLabel?: string;
  title: string;
  /** Dòng địa điểm nhỏ ở banner, vd: "HAN - Sảnh Innovation & Tòa Gamma" */
  bannerLocation: string;
  bannerColor: string;
  coverImageUrl: string | null;
  day: string;
  month: string;
  dateBoxBg: string;
  dateBoxColor: string;
  organizer: string;
  name: string;
  time: string;
  venue: { kind: VenueKind; label: string };
  footer: { kind: FooterKind; label: string };
  isRegistered: boolean;
  registrationVersion: string | null;
  canCancelRegistration: boolean;
}

export interface ActivityFilter {
  key: FilterKey;
  label: string;
}

export interface ActivityFeed {
  campus: string;
  semester: string;
  scope: ActivityScope;
  events: ActivityEvent[];
  filters: ActivityFilter[];
  /** Tổng số hoạt động khớp bộ lọc (từ API). */
  total?: number;
  /** Offset tiếp theo cho cuộn vô hạn; null = đã hết. */
  nextCursor?: string | number | null;
}

export interface FetchActivitiesParams {
  recruitmentOnly?: boolean;
  clubId?: number;
  keyword?: string;
  filter?: FilterKey;
  scope?: ActivityScope;
  /** Vị trí bắt đầu trang (null = trang đầu). */
  cursor?: string | number | null;
  /** Số hoạt động mỗi trang (bỏ trống = tất cả). */
  limit?: number;
}
