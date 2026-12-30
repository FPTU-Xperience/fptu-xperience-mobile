import { Platform } from "react-native";

export const PROFILE_PALETTES = [
  {
    id: "orange",
    label: "Cam trải nghiệm",
    background: "#FFF0DA",
    secondary: "#FED7AA",
    accent: "#F97316",
    ink: "#7C2D12",
  },
  {
    id: "ocean",
    label: "Đại dương",
    background: "#DBEAFE",
    secondary: "#93C5FD",
    accent: "#2563EB",
    ink: "#1E3A8A",
  },
  {
    id: "forest",
    label: "Rừng xanh",
    background: "#DCFCE7",
    secondary: "#86EFAC",
    accent: "#16A34A",
    ink: "#14532D",
  },
  {
    id: "violet",
    label: "Tím sáng tạo",
    background: "#EDE9FE",
    secondary: "#C4B5FD",
    accent: "#8B5CF6",
    ink: "#4C1D95",
  },
] as const;
export type ProfileAppearance = {
  avatarMode: "photo" | "initials";
  avatarColor: string;
  avatarInk: string;
  avatarShape: "circle" | "rounded";
  avatarFont: "sans" | "serif" | "mono";
  avatarFrameUsePalette: boolean;
  coverPalette: string;
  coverMode: "photo" | "design";
  coverShape: "stripes" | "petals" | "circles" | "none";
  coverColor: string;
  coverInk: string;
  coverAccent: string;
  coverShapeAsset: string | null;
  coverShapeUsePalette: boolean;
  coverEyebrow: string;
  coverTitle: string;
  coverSubtitle: string;
  coverTextVisible: boolean;
  coverTextSize: number;
  coverFont: "sans" | "serif" | "mono";
  textX: number;
  textY: number;
  shapeX: number;
  shapeY: number;
  shapeScale: number;
  shapeRotation: number;
};
export const DEFAULT_PROFILE_APPEARANCE: ProfileAppearance = {
  avatarMode: "photo",
  avatarColor: "#F97316",
  avatarInk: "#FFFFFF",
  avatarShape: "circle",
  avatarFont: "sans",
  avatarFrameUsePalette: false,
  coverPalette: "orange",
  coverMode: "photo",
  coverShape: "stripes",
  coverColor: "#FFF0DA",
  coverInk: "#7C2D12",
  coverAccent: "#F97316",
  coverShapeAsset: null,
  coverShapeUsePalette: false,
  coverEyebrow: "THE EXPERIENCE IS YOURS.",
  coverTitle: "Make your time",
  coverSubtitle: "mean something.",
  coverTextVisible: true,
  coverTextSize: 25,
  coverFont: "sans",
  textX: 0,
  textY: 0,
  shapeX: 0,
  shapeY: 0,
  shapeScale: 100,
  shapeRotation: 0,
};
export function normalizeAppearance(
  value: Partial<ProfileAppearance>,
): ProfileAppearance {
  const data = { ...DEFAULT_PROFILE_APPEARANCE, ...value };
  if (
    !["photo", "initials"].includes(data.avatarMode) ||
    !["circle", "rounded"].includes(data.avatarShape) ||
    !["photo", "design"].includes(data.coverMode) ||
    !["stripes", "petals", "circles", "none"].includes(data.coverShape) ||
    !["sans", "serif", "mono"].includes(data.coverFont)
  )
    throw new Error("Kiểu trang trí không hợp lệ.");
  if (
    data.coverShapeAsset !== null &&
    (typeof data.coverShapeAsset !== "string" ||
      !/^[\w.:-]{1,120}$/.test(data.coverShapeAsset))
  )
    throw new Error("Họa tiết không hợp lệ.");
  for (const color of [
    data.avatarColor,
    data.avatarInk,
    data.coverColor,
    data.coverInk,
    data.coverAccent,
  ]) {
    if (!/^#[0-9a-f]{6}$/i.test(color))
      throw new Error("Màu phải có dạng #RRGGBB.");
  }
  for (const [field, min, max] of [
    ["coverTextSize", 14, 40],
    ["shapeX", -100, 100],
    ["shapeY", -100, 100],
    ["shapeScale", 10, 200],
    ["shapeRotation", -180, 180],
    ["textX", -100, 100],
    ["textY", -100, 100],
  ] as const) {
    if (!Number.isFinite(data[field]) || data[field] < min || data[field] > max)
      throw new Error("Vị trí hoặc kích thước không hợp lệ.");
  }
  for (const text of [data.coverEyebrow, data.coverTitle, data.coverSubtitle]) {
    if (typeof text !== "string" || text.length > 80)
      throw new Error("Mỗi dòng ảnh bìa tối đa 80 ký tự.");
  }
  if (
    !["sans", "serif", "mono"].includes(data.avatarFont) ||
    typeof data.avatarFrameUsePalette !== "boolean" ||
    typeof data.coverTextVisible !== "boolean" ||
    typeof data.coverShapeUsePalette !== "boolean"
  )
    throw new Error("Trạng thái trang trí không hợp lệ.");
  return data;
}

const keyFor = (userId: string, section: string) => {
  const account = /^\d+$/.test(userId)
    ? userId
    : `u${Array.from(userId, (character) => character.codePointAt(0)!.toString(16)).join("-")}`;
  return `clubhub.profile.${account}.${section}`;
};
export async function readProfilePreference<T>(
  userId: string,
  section: string,
  fallback: T,
): Promise<T> {
  const key = keyFor(userId, section);
  const raw =
    Platform.OS === "web"
      ? globalThis.localStorage?.getItem(key)
      : await (await import("expo-secure-store")).getItemAsync(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
export async function writeProfilePreference(
  userId: string,
  section: string,
  value: unknown,
): Promise<void> {
  const raw = JSON.stringify(value);
  if (raw.length > 1800)
    throw new Error("Tùy chỉnh quá lớn để lưu trên thiết bị.");
  const key = keyFor(userId, section);
  if (Platform.OS === "web") globalThis.localStorage.setItem(key, raw);
  else await (await import("expo-secure-store")).setItemAsync(key, raw);
}
