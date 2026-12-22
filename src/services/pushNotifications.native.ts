import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { AppState, Platform } from 'react-native';

import { apiFetch, currentSessionGeneration } from '@/services/apiClient';
import { updateInbox } from '@/services/notifications';

const installationKey = 'clubhub.push.installation';
const userKey = 'clubhub.push.user';
const channelId = 'clubhub-updates';
export const supportsPushNotifications = Constants.executionEnvironment !== 'storeClient';

if (supportsPushNotifications) Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

let operations: Promise<void> = Promise.resolve();
function serialize(operation: () => Promise<void>) {
  const result = operations.then(operation);
  operations = result.catch(() => {});
  return result;
}

const installationPath = (installationId: string) => `/api/notifications/mobile-devices/${installationId}`;
const granted = (permission: Notifications.NotificationPermissionsStatus) => permission.granted
  || permission.ios?.status === IosAuthorizationStatus.PROVISIONAL;

export async function isPushEnabled(userId: string) {
  return supportsPushNotifications && await SecureStore.getItemAsync(userKey) === userId
    && granted(await Notifications.getPermissionsAsync());
}

async function register(generation: ReturnType<typeof currentSessionGeneration>, installationId: string) {
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) throw new Error('Bản cài chưa được cấu hình để nhận thông báo đẩy.');
  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  if (generation !== currentSessionGeneration()) return;
  await apiFetch(installationPath(installationId), { method: 'PUT', body: { token: token.data } });
}

export function setPushEnabled(userId: string, enabled: boolean) {
  const generation = currentSessionGeneration();
  return serialize(async () => {
    if (!supportsPushNotifications || generation !== currentSessionGeneration()) return;
    let installationId = await SecureStore.getItemAsync(installationKey);
    if (!enabled) {
      if (installationId) await apiFetch(installationPath(installationId), { method: 'DELETE' });
      await SecureStore.deleteItemAsync(userKey);
      return;
    }
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(channelId, {
      name: 'Thông báo ClubHub', importance: AndroidImportance.DEFAULT,
    });
    const current = await Notifications.getPermissionsAsync();
    const permission = granted(current) ? current : await Notifications.requestPermissionsAsync();
    if (!granted(permission)) throw new Error('Hãy cho phép thông báo ClubHub trong cài đặt thiết bị.');
    if (generation !== currentSessionGeneration()) return;
    if (!installationId) {
      installationId = randomUUID();
      await SecureStore.setItemAsync(installationKey, installationId);
    }
    await register(generation, installationId);
    if (generation === currentSessionGeneration()) await SecureStore.setItemAsync(userKey, userId);
  });
}

export function revokePushRegistration(accessToken: string) {
  return serialize(async () => {
    if (!supportsPushNotifications) return;
    const installationId = await SecureStore.getItemAsync(installationKey);
    if (installationId) await apiFetch(installationPath(installationId), {
      method: 'DELETE', auth: false, headers: { Authorization: `Bearer ${accessToken}` }, timeoutMs: 2500,
    });
  });
}

export function listenToPush(userId: string, onOpen: (id: number) => void) {
  if (!supportsPushNotifications) return () => {};
  const generation = currentSessionGeneration();
  let active = true;
  let syncing = false;
  const sync = async () => {
    if (syncing) return;
    syncing = true;
    await serialize(async () => {
      if (!active || currentSessionGeneration() !== generation || await SecureStore.getItemAsync(userKey) !== userId) return;
      const installationId = await SecureStore.getItemAsync(installationKey);
      if (!installationId) return;
      if (granted(await Notifications.getPermissionsAsync())) await register(generation, installationId);
      else await apiFetch(installationPath(installationId), { method: 'DELETE' });
    }).catch(() => {});
    syncing = false;
  };
  const visit = (response?: Notifications.NotificationResponse | null) => {
    if (!active || !response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = response.notification.request.content.data?.notificationId;
    if (typeof id === 'number' && Number.isSafeInteger(id) && id > 0) onOpen(id);
    Notifications.clearLastNotificationResponse();
  };
  const opened = Notifications.addNotificationResponseReceivedListener(visit);
  const received = Notifications.addNotificationReceivedListener(updateInbox);
  const tokenChanged = Notifications.addPushTokenListener(() => void sync());
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') { updateInbox(); void sync(); }
  });
  visit(Notifications.getLastNotificationResponse());
  void sync();
  return () => { active = false; opened.remove(); received.remove(); tokenChanged.remove(); appState.remove(); };
}
