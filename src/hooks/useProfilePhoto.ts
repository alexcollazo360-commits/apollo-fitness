import { useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { loadProfilePhoto, removeProfilePhoto, uploadProfilePhoto } from '../lib/profilePhoto';

export function useProfilePhoto(userId: string | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const operation = useRef(false);
  const generation = useRef(0);
  const focused = useRef(false);
  const refresh = useCallback(async () => {
    if (!userId || operation.current) return;
    const token = ++generation.current;
    try {
      const next = await loadProfilePhoto(userId);
      if (focused.current && generation.current === token) {
        setUrl(next); setError(null);
      }
    } catch {
      if (focused.current && generation.current === token) {
        setUrl(null); setError('Could not load your profile photo. Try again.');
      }
    } finally {
      if (focused.current && generation.current === token) setChecking(false);
    }
  }, [userId]);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    void refresh();
    const timer = setInterval(() => void refresh(), 240_000);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') void refresh();
    });
    return () => { focused.current = false; generation.current++; clearInterval(timer); sub.remove(); };
  }, [refresh]));
  const change = useCallback(async () => {
    if (!userId || operation.current) return;
    operation.current = true; generation.current++; setBusy(true); setError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1, exif: false,
      });
      if (result.canceled || !result.assets[0]) return;
      const next = await uploadProfilePhoto(userId, result.assets[0]);
      setUrl(next.url);
      if (next.cleanupFailed) setError('Photo changed, but an older copy could not be removed. Try changing or removing the photo again.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your profile photo. Try again.');
    } finally { operation.current = false; setBusy(false); setChecking(false); }
  }, [userId]);
  const remove = useCallback(async () => {
    if (!userId || operation.current) return;
    operation.current = true; generation.current++; setBusy(true); setError(null);
    try { await removeProfilePhoto(userId); setUrl(null); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not remove your profile photo. Try again.'); }
    finally { operation.current = false; setBusy(false); setChecking(false); }
  }, [userId]);
  return { url, busy, checking, error, change, remove, refresh };
}
