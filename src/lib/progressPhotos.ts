import * as Crypto from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ImagePickerAsset } from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { supabase } from './supabase';
import { removeGeneratedPhoto } from './deleteDeviceData';

export const PHOTO_URL_TTL = 300;
const BUCKET = 'apollo-progress-photos';
const MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_PAGE_SIZE = 40;

export type ProgressPhoto = { name: string; path: string; date: string; url: string | null };

export function localPhotoDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function validPhotoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isFinite(parsed.getTime()) && localPhotoDate(parsed) === value && value <= localPhotoDate();
}

async function requireAccount(userId: string) {
  const { data, error } = await supabase.auth.getSession();
  if (error || data.session?.user.id !== userId) throw new Error('Your session has changed. Sign in again.');
}

export async function listProgressPhotos(userId: string, count: number) {
  await requireAccount(userId);
  const storage = supabase.storage.from(BUCKET);
  const files: { name: string }[] = [];
  // Request one extra to decide whether to show a Load More action.
  const target = count + 1;
  for (let offset = 0; files.length < target;) {
    const limit = Math.min(target - files.length, 100);
    const { data, error } = await storage.list(userId, { limit, offset, sortBy: { column: 'name', order: 'desc' } });
    if (error) throw error;
    files.push(...(data ?? []).filter(f => /^\d{4}-\d{2}-\d{2}_\d+_[a-f0-9-]+\.jpg$/i.test(f.name)));
    if (!data || data.length < limit) break;
    offset += data.length;
  }
  const photos = files.slice(0, count).map(f => ({
    name: f.name, date: f.name.slice(0, 10), path: `${userId}/${f.name}`, url: null as string | null,
  }));
  for (let start = 0; start < photos.length; start += 40) {
    const batch = photos.slice(start, start + 40);
    const { data, error } = await storage.createSignedUrls(batch.map(photo => photo.path), PHOTO_URL_TTL);
    if (error) throw error;
    for (const photo of batch) photo.url = data?.find(item => item.path === photo.path)?.signedUrl || null;
  }
  return { photos, hasMore: files.length > count };
}

export async function uploadProgressPhoto(userId: string, asset: ImagePickerAsset, date: string) {
  if (!validPhotoDate(date)) throw new Error('Choose a valid date, no later than today.');
  await requireAccount(userId);
  // Re-encode the selected image as a size-limited JPEG, without requesting EXIF data.
  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > 1600 || asset.height > 1600) {
    context.resize(asset.width >= asset.height ? { width: 1600, height: null } : { height: 1600, width: null });
  }
  const image = await context.renderAsync();
  const result = await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG, base64: true });
  try {
    if (!result.base64) throw new Error('Could not prepare the photo.');
    const bytes = decode(result.base64);
    if (!bytes.byteLength || bytes.byteLength > MAX_BYTES) throw new Error('The processed photo is too large. Please choose a smaller image.');
    await requireAccount(userId);
    const path = `${userId}/${date}_${Date.now()}_${Crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, {
      contentType: 'image/jpeg', cacheControl: '0', upsert: false,
    });
    if (error) throw error;
  } finally {
    if (result.uri !== asset.uri) await removeGeneratedPhoto(result.uri).catch(() => {});
  }
}

export async function deleteProgressPhoto(userId: string, photo: ProgressPhoto) {
  if (photo.path !== `${userId}/${photo.name}`) throw new Error('Invalid photo.');
  await requireAccount(userId);
  const { data, error } = await supabase.storage.from(BUCKET).remove([photo.path]);
  if (error) throw error;
  if (!data?.length) throw new Error('Photo could not be deleted.');
}
