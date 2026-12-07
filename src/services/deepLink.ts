import * as Linking from 'expo-linking';

import { parsePublicClubHubQr } from '@/services/attendanceQr';

type PendingRoute = `/club/${string}` | `/event/${string}`;

let pendingRoute: PendingRoute | null = null;

export function capturePublicDeepLink(url: string | null | undefined): PendingRoute | null {
  if (!url) return null;
  try {
    const parsed = parsePublicClubHubQr(url);
    pendingRoute = parsed.kind === 'club' ? `/club/${parsed.id}` : `/event/${parsed.id}`;
    return pendingRoute;
  } catch {
    return null;
  }
}

export async function captureInitialPublicDeepLink(): Promise<PendingRoute | null> {
  return capturePublicDeepLink(await Linking.getInitialURL());
}

export function takePendingRoute(): PendingRoute | null {
  const route = pendingRoute;
  pendingRoute = null;
  return route;
}
