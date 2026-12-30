import { randomUUID } from "expo-crypto";
import { apiFetch } from "@/services/apiClient";

export type ProfileCertificate = {
  id: string;
  activityId: number;
  activityTitle: string;
  title: string;
  recipientName: string;
  issuerName: string;
  issuedAtUtc: string;
  role: string;
  badgePng: string | null;
  framePng: string | null;
};
export type CertificatePage = { items: ProfileCertificate[]; hasMore: boolean };
export type CertificateDisplay = {
  version: string;
  badgeId: string | null;
  frameId: string | null;
  badgeX: number;
  badgeY: number;
  badgeSize: number;
  badgePng: string | null;
  framePng: string | null;
};
export type DisplayChanges = Partial<
  Pick<
    CertificateDisplay,
    "badgeId" | "frameId" | "badgeX" | "badgeY" | "badgeSize"
  >
>;
const displayPath = "/api/activities/certificates/me/display";
export async function fetchCertificates(page = 1): Promise<CertificatePage> {
  if (!Number.isInteger(page) || page < 1 || page > 10000)
    throw new Error("Trang chứng chỉ không hợp lệ.");
  const result = await apiFetch<CertificatePage>(
    `/api/activities/certificates/me?page=${page}`,
  );
  if (!Array.isArray(result.items) || typeof result.hasMore !== "boolean")
    throw new Error("Không thể đọc danh sách chứng chỉ.");
  return result;
}
export function fetchCertificateDisplay() {
  return apiFetch<CertificateDisplay>(displayPath);
}
export function saveCertificateDisplay(
  current: CertificateDisplay,
  changes: DisplayChanges,
) {
  const next = { ...current, ...changes };
  if (
    !Number.isInteger(next.badgeX) ||
    !Number.isInteger(next.badgeY) ||
    !Number.isInteger(next.badgeSize) ||
    next.badgeX < 0 ||
    next.badgeX > 100 ||
    next.badgeY < 0 ||
    next.badgeY > 100 ||
    next.badgeSize < 5 ||
    next.badgeSize > 40
  ) {
    throw new Error("Vị trí hoặc kích thước huy hiệu không hợp lệ.");
  }
  return apiFetch<CertificateDisplay>(displayPath, {
    method: "PUT",
    headers: { "Idempotency-Key": randomUUID() },
    body: {
      expectedVersion: current.version,
      badgeId: next.badgeId,
      frameId: next.frameId,
      badgeX: next.badgeX,
      badgeY: next.badgeY,
      badgeSize: next.badgeSize,
    },
  });
}
export async function fetchReminderPreference(): Promise<15 | 30> {
  const result = await apiFetch<{ leadMinutes: number }>(
    "/api/activities/me/reminder-preference",
  );
  if (result.leadMinutes !== 15 && result.leadMinutes !== 30)
    throw new Error("Mốc nhắc hoạt động không hợp lệ.");
  return result.leadMinutes;
}
export async function saveReminderPreference(leadMinutes: 15 | 30) {
  if (leadMinutes !== 15 && leadMinutes !== 30)
    throw new Error("Mốc nhắc hoạt động không hợp lệ.");
  const result = await apiFetch<{ leadMinutes: number }>(
    "/api/activities/me/reminder-preference",
    { method: "PUT", body: { leadMinutes } },
  );
  if (result.leadMinutes !== leadMinutes)
    throw new Error("Máy chủ chưa xác nhận mốc nhắc mới.");
  return result.leadMinutes;
}
