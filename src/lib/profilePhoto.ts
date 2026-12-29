import * as Crypto from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ImagePickerAsset } from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { supabase } from './supabase';
import { removeGeneratedPhoto } from './deleteDeviceData';

// Keep account images in the existing private, per-user storage directory.
// Avatar names are distinct from dated gallery photos and are never shown there.
const BUCKET = 'apollo-progress-photos';
const PREFIX = '0000-avatar-';
const AVATAR_NAME = /^0000-avatar-\d{13}-[a-f0-9-]+\.jpg$/i;
const TTL = 300;

async function requireAccount(userId: string) {
  const { data, error } = await supabase.auth.getSession();
  if (error || data.session?.user.id !== userId) throw new Error('Your session has changed. Sign in again.');
}

async function listAvatars(userId: string) {
  await requireAccount(userId);
  const names: string[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await supabase.storage.from(BUCKET).list(userId, {
      search: PREFIX, limit: 100, offset, sortBy: { column: 'name', order: 'desc' },
    });
    if (error) throw error;
    names.push(...(data ?? []).map(file => file.name).filter(name => AVATAR_NAME.test(name)));
    if (!data || data.length < 100) break;
  }
  return names.sort().reverse();
}

async function signedPhoto(userId: string, name: string) {
  await requireAccount(userId);
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(`${userId}/${name}`, TTL);
  if (error || !data?.signedUrl) throw error ?? new Error('Unable to load profile photo.');
  return data.signedUrl;
}

export async function loadProfilePhoto(userId: string) {
  const [name] = await listAvatars(userId);
  return name ? signedPhoto(userId, name) : null;
}

export async function uploadProfilePhoto(userId: string, asset: ImagePickerAsset) {
  const previous = await listAvatars(userId);
  if (!asset.width || !asset.height) throw new Error('Unable to read the selected image.');
  // Center crop on platforms where the system picker does not crop.
  const side = Math.min(asset.width, asset.height);
  const context = ImageManipulator.manipulate(asset.uri);
  context.crop({ originX: Math.floor((asset.width - side) / 2), originY: Math.floor((asset.height - side) / 2), width: side, height: side });
  if (side > 512) context.resize({ width: 512, height: 512 });
  const image = await context.renderAsync();
  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  try {
    if (!result.base64) throw new Error('Could not prepare the photo.');
    const bytes = decode(result.base64);
    if (!bytes.byteLength || bytes.byteLength > 5 * 1024 * 1024) throw new Error('The selected photo is too large.');
    await requireAccount(userId);
    const name = `${PREFIX}${Date.now()}-${Crypto.randomUUID()}.jpg`;
    const storage = supabase.storage.from(BUCKET);
    const { error } = await storage.upload(`${userId}/${name}`, bytes, {
      contentType: 'image/jpeg', cacheControl: '0', upsert: false,
    });
    if (error) throw error;
    // Do not remove the old photo until the replacement has been uploaded.
    let cleanupFailed = false;
    if (previous.length) {
      await requireAccount(userId);
      const { data, error: cleanupError } = await storage.remove(previous.map(old => `${userId}/${old}`));
      cleanupFailed = !!cleanupError || (data?.length ?? 0) < previous.length;
    }
    return { url: await signedPhoto(userId, name), cleanupFailed };
  } finally {
    if (result.uri !== asset.uri) await removeGeneratedPhoto(result.uri).catch(() => {});
  }
}

export async function removeProfilePhoto(userId: string) {
  const names = await listAvatars(userId);
  if (!names.length) return;
  await requireAccount(userId);
  const { data, error } = await supabase.storage.from(BUCKET).remove(names.map(name => `${userId}/${name}`));
  if (error) throw error;
  if ((data?.length ?? 0) < names.length) throw new Error('Unable to remove all profile photo files. Please try again.');
}
