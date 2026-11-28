export interface CampusInfo {
  code: string;
  university: string;
  name: string;
  display: string;
  heroEyebrow: string;
  heroDescription: string;
}

const CAMPUSES: Record<string, CampusInfo> = {
  HAN: {
    code: 'HAN',
    university: 'FPTU Hà Nội',
    name: 'Campus Hòa Lạc',
    display: 'FPTU HÀ NỘI - HOLA',
    heroEyebrow: 'FPTU HOLA CAMPUS',
    heroDescription: 'Khám phá hoạt động, câu lạc bộ và cơ hội mới mỗi ngày tại FPTU Hola Campus.',
  },
  HCM: {
    code: 'HCM',
    university: 'FPTU Hồ Chí Minh',
    name: 'Campus Hồ Chí Minh',
    display: 'FPTU HỒ CHÍ MINH',
    heroEyebrow: 'FPTU HỒ CHÍ MINH CAMPUS',
    heroDescription: 'Khám phá hoạt động, câu lạc bộ và cơ hội mới mỗi ngày tại FPTU Hồ Chí Minh.',
  },
  DAN: {
    code: 'DAN',
    university: 'FPTU Đà Nẵng',
    name: 'Campus Đà Nẵng',
    display: 'FPTU ĐÀ NẴNG',
    heroEyebrow: 'FPTU ĐÀ NẴNG CAMPUS',
    heroDescription: 'Khám phá hoạt động, câu lạc bộ và cơ hội mới mỗi ngày tại FPTU Đà Nẵng.',
  },
  QNH: {
    code: 'QNH', university: 'FPTU Quy Nhơn', name: 'Campus Quy Nhơn', display: 'FPTU QUY NHƠN',
    heroEyebrow: 'FPTU QUY NHƠN CAMPUS', heroDescription: 'Khám phá hoạt động, câu lạc bộ và cơ hội mới mỗi ngày tại FPTU Quy Nhơn.',
  },
  CTO: {
    code: 'CTO', university: 'FPTU Cần Thơ', name: 'Campus Cần Thơ', display: 'FPTU CẦN THƠ',
    heroEyebrow: 'FPTU CẦN THƠ CAMPUS', heroDescription: 'Khám phá hoạt động, câu lạc bộ và cơ hội mới mỗi ngày tại FPTU Cần Thơ.',
  },
};

export function campusInfo(code?: string | null): CampusInfo {
  return CAMPUSES[code?.trim().toUpperCase() ?? ''] ?? CAMPUSES.HAN;
}
