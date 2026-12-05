import { Alert, Linking, Share } from 'react-native';

const configuredOrigin = process.env.EXPO_PUBLIC_CLUBHUB_URL?.trim();
const origin = configuredOrigin && /^https:\/\/[a-z\d.-]+(?::\d+)?\/?$/i.test(configuredOrigin)
  ? configuredOrigin.replace(/\/$/, '') : 'https://fptux-clubhub-ui.pages.dev';

export function openClubHub(path: string): void {
  void Linking.openURL(origin + path).catch(() => Alert.alert('Không mở được ClubHub', 'Vui lòng thử lại.'));
}

export function shareClubHub(kind: 'activity' | 'club', id: string, title: string): void {
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) return;
  void Share.share({ message: `${title}\n${origin}/${kind}/${id}` })
    .catch(() => Alert.alert('Không thể chia sẻ', 'Vui lòng thử lại.'));
}
