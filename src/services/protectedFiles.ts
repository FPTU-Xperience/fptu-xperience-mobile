import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { Linking, Platform } from 'react-native';

import { apiFetch, type BinaryResponse } from '@/services/apiClient';
import { publicImageUrl } from '@/services/publicMedia';

const privatePath = /^\/api\/(?:activities\/\d+\/resources|contributions\/evidence)\/[0-9a-f-]{36}\/download$/i;
const allowedMime = /^(?:image\/(?:jpeg|png|webp)|video\/(?:mp4|webm)|application\/(?:pdf|msword|vnd\.ms-excel|vnd\.openxmlformats-officedocument\.(?:wordprocessingml\.document|spreadsheetml\.sheet)|octet-stream))$/i;
const extensions: Record<string, string> = {
  'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png',
  'image/webp': '.webp', 'video/mp4': '.mp4', 'video/webm': '.webm',
};

export async function resolveImagePreview(url: string): Promise<{ uri: string; dispose?: () => void }> {
  const publicUrl = publicImageUrl(url);
  if (publicUrl) return { uri: publicUrl };
  if (!privatePath.test(url) && !/^\/api\/activities\/editorial\/(?:club|activity)\/\d+\/files\/[0-9a-f-]{36}\/download$/i.test(url)) {
    throw new Error('Liên kết ảnh không hợp lệ.');
  }
  const result = await apiFetch<BinaryResponse>(url, { binary: true, timeoutMs: 30_000 });
  const type = result.mimeType;
  if (!type || !/^image\/(jpeg|png|webp|gif|avif)$/i.test(type)) throw new Error('Định dạng ảnh không hợp lệ.');
  if (Platform.OS === 'web') {
    const uri = URL.createObjectURL(new Blob([result.bytes], { type }));
    return { uri, dispose: () => URL.revokeObjectURL(uri) };
  }
  const file = new File(Paths.cache, `preview-${randomUUID()}.${type.split('/')[1]}`);
  file.create();
  try {
    file.write(new Uint8Array(result.bytes));
  } catch (error) {
    file.delete();
    throw error;
  }
  return { uri: file.uri, dispose: () => { if (file.exists) file.delete(); } };
}

export async function openResource(url: string, title: string, fileName?: string | null, mimeType?: string | null) {
  if (!privatePath.test(url)) {
    if (!/^https:\/\//i.test(url)) throw new Error('Liên kết tài nguyên không hợp lệ.');
    await Linking.openURL(url);
    return;
  }
  const result = await apiFetch<BinaryResponse>(url, { binary: true, timeoutMs: 120_000 });
  const type = result.mimeType || mimeType || 'application/octet-stream';
  if (!allowedMime.test(type) || (mimeType && result.mimeType && type !== mimeType && type !== 'application/octet-stream')) {
    throw new Error('Định dạng tệp nhận được không hợp lệ.');
  }
  const safeName = (fileName || title).replace(/[^\p{L}\p{N}. _-]/gu, '_').replace(/^\.+/, '').slice(-150) || 'Tai-lieu';
  const name = /\.[a-z0-9]{2,5}$/i.test(safeName) ? safeName : `${safeName}${extensions[type] ?? ''}`;
  if (Platform.OS === 'web') {
    const href = URL.createObjectURL(new Blob([result.bytes], { type }));
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    return;
  }
  if (!await isAvailableAsync()) throw new Error('Thiết bị chưa hỗ trợ mở tệp này.');
  const folder = new Directory(Paths.cache, `protected-${randomUUID()}`);
  folder.create();
  try {
    const file = new File(folder, name);
    file.write(new Uint8Array(result.bytes));
    await shareAsync(file.uri, { mimeType: type, dialogTitle: title });
  } finally {
    // The app only keeps an ephemeral copy of the authenticated download.
    try { folder.delete(); } catch { /* Native cache cleanup may take place later. */ }
  }
}
