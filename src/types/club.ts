// types/club.ts
export type ClubFilterKey = 'all' | 'academic' | 'tech' | 'community' | 'arts' | 'sports' | 'business' | 'other';
export type ClubIconKind = 'presentation' | 'music' | 'megaphone';
export type TagTone = 'neutral' | 'success' | 'warning';

export interface ClubTag {
  label: string;
  tone: TagTone;
}

export interface Club {
  id: string;
  code: string;
  name: string;
  /** Nhãn danh mục trên banner, vd: "CÔNG NGHỆ & PHẦN MỀM" */
  categoryLabel: string;
  groups: ClubFilterKey[];
  bannerColor: string;
  coverImageUrl: string | null;
  logoUrl: string | null;
  quote: string;
  iconKind: ClubIconKind;
  iconBg: string;
  /** Chữ nhỏ dưới icon, vd: "BEAT" */
  iconLabel?: string;
  tags: ClubTag[];
  schedule: string;
  description: string;
  recruiting: boolean;
}

export interface ClubFilter {
  key: ClubFilterKey;
  label: string;
}

export interface ClubFeed {
  campus: string;
  total: number;
  clubs: Club[];
  filters: ClubFilter[];
  nextCursor?: number | null;
}

export interface FetchClubsParams {
  keyword?: string;
  filter?: ClubFilterKey;
  recruitingOnly?: boolean;
}