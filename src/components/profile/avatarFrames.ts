import type { CosmeticInventoryPage } from '@/types/api';

export type FramePattern = 'ring' | 'circuit' | 'orbit' | 'pixel';

export interface FrameItem {
  id: string;
  label: string;
  color?: string;
  accent?: string;
  pattern?: FramePattern;
  assetUrl?: string;
}

const freeFrames: FrameItem[] = [
  { id: 'none', label: 'Không dùng khung' },
  { id: 'orange', label: 'Cam trải nghiệm', color: '#f97316', accent: '#fed7aa', pattern: 'ring' },
];

export function availableAvatarFrames(inventory: CosmeticInventoryPage | null): FrameItem[] {
  const frames = new Map(freeFrames.map((frame) => [frame.id, frame]));
  for (const { cosmetic } of inventory?.items ?? []) {
    const url = cosmetic.definition?.assetUrl;
    if (cosmetic.kind === 'FRAME' && typeof url === 'string' && /^https:\/\/[^/\s?#]+\//i.test(url))
      frames.set(cosmetic.cosmeticId, { id: cosmetic.cosmeticId, label: cosmetic.label, assetUrl: url });
  }
  return [...frames.values()];
}
