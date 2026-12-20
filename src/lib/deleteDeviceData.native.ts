import { Image } from 'expo-image';
import * as FileSystem from 'expo-file-system/legacy';

export async function removeGeneratedPhoto(uri: string) {
  const root = FileSystem.cacheDirectory;
  if (!root || !uri.startsWith(root) || uri.includes('..')) return;
  await FileSystem.deleteAsync(uri, { idempotent: true });
}
export async function clearDevicePhotoCaches() {
  const results = await Promise.all([Image.clearDiskCache(), Image.clearMemoryCache()]);
  const root = FileSystem.cacheDirectory;
  if (root) {
    const entries = await FileSystem.readDirectoryAsync(root);
    for (const entry of entries) {
      if (/^(imagepicker|imagemanipulator)$/i.test(entry)) {
        await FileSystem.deleteAsync(root + entry, { idempotent: true });
      }
    }
  }
  if (results.some(result => !result)) throw new Error('Image cache cleanup incomplete.');
}
