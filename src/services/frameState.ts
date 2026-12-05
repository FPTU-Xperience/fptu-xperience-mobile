// Read a previously selected built-in frame until the account has a server preference.
export async function loadLegacyAvatarFrame(userId: string): Promise<'none' | 'orange'> {
  try {
    const SecureStore = await import('expo-secure-store');
    const stored = await SecureStore.getItemAsync(`clubhub:m:profile:${userId}`);
    return stored && JSON.parse(stored)?.frame === 'orange' ? 'orange' : 'none';
  } catch {
    return 'none';
  }
}
