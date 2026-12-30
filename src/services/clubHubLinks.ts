import { Linking, Share } from 'react-native';

const configuredOrigin = process.env.EXPO_PUBLIC_CLUBHUB_URL?.trim();
const origin = configuredOrigin && /^https:\/\/[a-z\d.-]+(?::\d+)?\/?$/i.test(configuredOrigin)
  ? configuredOrigin.replace(/\/$/, '') : 'https://fptux-clubhub-ui.pages.dev';

export function openClubHub(path: string) {
  return Linking.openURL(origin + path);
}

export async function shareClubHub(kind: 'activity' | 'club', id: string, title: string): Promise<void> {
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) return;
  await Share.share({ message: `${title}\n${origin}/${kind}/${id}` });
}
