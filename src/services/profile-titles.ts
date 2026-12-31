type ProfileRow = { id: string; axis: string; label: string };

const ROWS: ProfileRow[] = [
  { id: 'Academic', axis: 'Học tập', label: 'Người ham học hỏi' },
  { id: 'Research', axis: 'Nghiên cứu', label: 'Nhà nghiên cứu' },
  { id: 'Global', axis: 'Quốc tế', label: 'Công dân toàn cầu' },
  { id: 'CultureSports', axis: 'Thể thao & văn hóa', label: 'Người sống năng động' },
  { id: 'Community', axis: 'Cộng đồng', label: 'Người của Cộng đồng' },
  { id: 'Entrepreneurship', axis: 'Khởi nghiệp', label: 'Nhà khởi nghiệp' },
];

const ALIASES: Record<string, string> = {
  'Chưa khám phá': 'Người mới bắt đầu',
  'Người Toàn Diện': 'Người toàn diện',
};

const LABELS: Record<string, string> = {};

for (const row of ROWS) {
  LABELS['Thế mạnh ' + row.id] = row.label;
  LABELS['Thế mạnh ' + row.axis] = row.label;
}

export function formatProfileTitle(title: unknown): string {
  if (typeof title !== 'string') return '';
  const trimmed = title.trim();
  if (trimmed.length === 0) return '';
  if (Object.prototype.hasOwnProperty.call(ALIASES, trimmed)) return ALIASES[trimmed];
  if (Object.prototype.hasOwnProperty.call(LABELS, trimmed)) return LABELS[trimmed];
  return trimmed;
}
