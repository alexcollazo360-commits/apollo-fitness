import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, AppState, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppearance } from '../../context/AppearanceContext';
import { useProfile } from '../../context/ProfileContext';
import type { ThemeColors } from '../../constants/theme';
import {
  deleteProgressPhoto, listProgressPhotos, localPhotoDate, PHOTO_PAGE_SIZE, PHOTO_URL_TTL,
  type ProgressPhoto, uploadProgressPhoto, validPhotoDate,
} from '../../lib/progressPhotos';

export default function ProgressPhotosScreen() {
  const { session } = useProfile();
  const userId = session?.user.id;
  if (!userId) return null;
  return <ProgressPhotosGallery key={userId} userId={userId} />;
}

function ProgressPhotosGallery({ userId }: { userId: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [count, setCount] = useState(PHOTO_PAGE_SIZE);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<'pick' | 'upload' | 'delete' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [date, setDate] = useState(localPhotoDate);
  const [selected, setSelected] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<ProgressPhoto | null>(null);
  const mounted = useRef(false);
  const sequence = useRef(0);
  const mutation = useRef(false);
  const scroll = useRef<ScrollView | null>(null);
  const comparisonY = useRef(0);

  const refresh = useCallback(async (showLoading = true) => {
    const id = ++sequence.current;
    if (showLoading) setLoading(true);
    try {
      const result = await listProgressPhotos(userId, count);
      if (!mounted.current || id !== sequence.current) return;
      setPhotos(result.photos);
      setHasMore(result.hasMore);
      setSelected(previous => previous.filter(path => result.photos.some(photo => photo.path === path)));
    } catch {
      if (mounted.current && id === sequence.current) {
        setError('Unable to load photos. Check your connection and try refreshing.');
      }
    } finally {
      if (mounted.current && id === sequence.current) setLoading(false);
    }
  }, [userId, count]);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    const timer = setInterval(() => { if (!mutation.current) void refresh(false); }, (PHOTO_URL_TTL - 60) * 1000);
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active' && !mutation.current) void refresh(false);
    });
    return () => {
      mounted.current = false;
      ++sequence.current;
      clearInterval(timer);
      listener.remove();
    };
  }, [refresh]);

  async function pick(camera: boolean) {
    if (mutation.current) return;
    mutation.current = true;
    setBusy('pick');
    setError('');
    setNotice('');
    try {
      if (camera && Platform.OS !== 'web') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) throw new Error('Camera permission was denied. You can choose a photo instead.');
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: false, quality: 0.85, exif: false };
      const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (!mounted.current || result.canceled || !result.assets?.[0]) return;
      setAsset(result.assets[0]);
      setDate(localPhotoDate());
    } catch (err) {
      if (mounted.current) setError(err instanceof Error ? err.message : 'Unable to select a photo.');
    } finally {
      mutation.current = false;
      if (mounted.current) setBusy(null);
    }
  }

  async function upload() {
    if (!asset || mutation.current) return;
    if (!validPhotoDate(date)) { setError('Enter a valid date in YYYY-MM-DD format, no later than today.'); return; }
    mutation.current = true;
    setBusy('upload');
    setError('');
    setNotice('');
    // Invalidate outstanding reads before mutating the object list.
    ++sequence.current;
    try {
      await uploadProgressPhoto(userId, asset, date);
      if (!mounted.current) return;
      setAsset(null);
      setNotice('Photo saved.');
      await refresh();
    } catch {
      if (mounted.current) setError('Unable to save the photo. Check your connection or try a smaller image.');
    } finally {
      mutation.current = false;
      if (mounted.current) { setBusy(null); setLoading(false); }
    }
  }

  async function remove() {
    if (!deleteTarget || mutation.current) return;
    const target = deleteTarget;
    mutation.current = true;
    setBusy('delete');
    setError('');
    setNotice('');
    ++sequence.current;
    try {
      await deleteProgressPhoto(userId, target);
      if (!mounted.current) return;
      setPhotos(previous => previous.filter(photo => photo.path !== target.path));
      setSelected(previous => previous.filter(path => path !== target.path));
      setDeleteTarget(null);
      setNotice('Photo deleted.');
      await refresh();
    } catch {
      if (mounted.current) setError('Unable to delete the photo. Please try again.');
    } finally {
      mutation.current = false;
      if (mounted.current) { setBusy(null); setLoading(false); }
    }
  }

  function toggle(photo: ProgressPhoto) {
    setSelected(previous => previous.includes(photo.path)
      ? previous.filter(path => path !== photo.path)
      : [...previous.slice(-1), photo.path]);
  }

  const comparison = photos.filter(photo => selected.includes(photo.path)).sort((a, b) => a.name.localeCompare(b.name));

  useEffect(() => {
    if (selected.length === 2) scroll.current?.scrollTo({ y: Math.max(0, comparisonY.current - 12), animated: true });
  }, [selected.length]);

  function photoImage(photo: ProgressPhoto, comparisonView = false) {
    return photo.url ? (
      <Image source={{ uri: photo.url }} cachePolicy="none" contentFit={comparisonView ? 'contain' : 'cover'} style={comparisonView ? styles.compareImage : styles.image} accessibilityLabel={`Progress photo, ${photo.date}`} />
    ) : <View style={[styles.placeholder, comparisonView ? styles.compareImage : styles.image]}><Ionicons name="image-outline" size={24} color={colors.textSecondary} /><Text style={styles.caption}>Refresh to view</Text></View>;
  }

  return (
    <View style={styles.screen}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={!!busy} onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/profile')} style={styles.iconButton}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={styles.heading}>Progress Photos</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Refresh photos" disabled={!!busy} onPress={() => { setError(''); void refresh(); }} style={styles.iconButton}>
            <Ionicons name="refresh" size={20} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.privateRow}><Ionicons name="lock-closed-outline" size={17} color={colors.primary} /><Text style={styles.caption}>Private gallery linked to your account.</Text></View>

        <View style={styles.row}>
          <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => void pick(true)} style={[styles.primary, styles.flex, !!busy && styles.inactive]}>
            <Ionicons name="camera-outline" size={20} color={colors.background} /><Text style={styles.primaryText}>Take photo</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => void pick(false)} style={[styles.secondary, styles.flex, !!busy && styles.inactive]}>
            <Ionicons name="images-outline" size={20} color={colors.text} /><Text style={styles.secondaryText}>Choose photo</Text>
          </Pressable>
        </View>

        {asset && (
          <View style={styles.card}>
            <Image source={{ uri: asset.uri }} cachePolicy="none" contentFit="contain" style={styles.preview} accessibilityLabel="Selected photo preview" />
            <Text style={styles.label}>Photo date</Text>
            <TextInput value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" placeholderTextColor={colors.textSecondary} accessibilityLabel="Photo date YYYY-MM-DD" editable={!busy} autoCorrect={false} style={styles.input} />
            <View style={styles.row}>
              <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => setAsset(null)} style={[styles.secondary, styles.flex]}><Text style={styles.secondaryText}>Cancel</Text></Pressable>
              <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => void upload()} style={[styles.primary, styles.flex, !!busy && styles.inactive]}>
                {busy === 'upload' ? <ActivityIndicator color={colors.background} /> : <Text style={styles.primaryText}>Save photo</Text>}
              </Pressable>
            </View>
          </View>
        )}

        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {!!notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}

        <Modal visible={!!deleteTarget} transparent animationType="fade" onRequestClose={() => { if (!busy) setDeleteTarget(null); }}>
          <View style={styles.modalBackdrop}>
            <View accessibilityViewIsModal style={[styles.card, styles.confirmCard]}>
              <Text style={styles.sectionTitle}>Delete this photo?</Text>
              <Text style={styles.caption}>The saved copy dated {deleteTarget?.date} will be removed from your gallery.</Text>
              {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              <View style={styles.row}>
                <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => setDeleteTarget(null)} style={[styles.secondary, styles.flex]}><Text style={styles.secondaryText}>Cancel</Text></Pressable>
                <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => void remove()} style={[styles.secondary, styles.flex]}>
                  {busy === 'delete' ? <ActivityIndicator color={colors.danger} /> : <Text style={styles.error}>Delete photo</Text>}
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        <View onLayout={event => { comparisonY.current = event.nativeEvent.layout.y; }} style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Compare photos</Text>
          {!!selected.length && <Pressable accessibilityRole="button" onPress={() => setSelected([])}><Text style={styles.link}>Clear</Text></Pressable>}
        </View>
        {comparison.length === 2 ? (
          <View style={[styles.card, styles.row]}>
            {comparison.map(photo => <View key={photo.path} style={styles.flex}>{photoImage(photo, true)}<Text style={styles.date}>{photo.date}</Text></View>)}
          </View>
        ) : <Text style={styles.caption}>{comparison.length === 1 ? 'Select one more photo to compare.' : 'Select two saved photos to view them side by side.'}</Text>}

        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Your gallery</Text><Text style={styles.caption}>{photos.length}{hasMore ? '+' : ''} photos</Text></View>
        {loading && <ActivityIndicator color={colors.primary} />}
        {!loading && !photos.length && <View style={styles.card}><Ionicons name="images-outline" size={30} color={colors.textSecondary} /><Text style={styles.sectionTitle}>No photos yet</Text><Text style={styles.caption}>Add a photo when you want to record a personal milestone.</Text></View>}
        <View style={styles.grid}>
          {photos.map(photo => (
            <View key={photo.path} style={[styles.tile, selected.includes(photo.path) && { borderColor: colors.primary, borderWidth: 2 }]}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Compare photo from ${photo.date}`} accessibilityState={{ selected: selected.includes(photo.path) }} onPress={() => toggle(photo)} style={styles.photoButton}>
                {photoImage(photo)}
                {selected.includes(photo.path) && <View style={styles.check}><Ionicons name="checkmark-circle" size={24} color={colors.primary} /></View>}
              </Pressable>
              <View style={styles.tileFooter}>
                <Text style={styles.date}>{photo.date}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={`Delete photo from ${photo.date}`} disabled={!!busy} hitSlop={7} onPress={() => { setError(''); setDeleteTarget(photo); }}><Ionicons name="trash-outline" size={19} color={colors.danger} /></Pressable>
              </View>
            </View>
          ))}
        </View>
        {hasMore && <Pressable accessibilityRole="button" disabled={loading || !!busy} onPress={() => setCount(value => value + PHOTO_PAGE_SIZE)} style={styles.secondary}><Text style={styles.secondaryText}>Load more photos</Text></Pressable>}
      </ScrollView>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { paddingHorizontal: 16, gap: 14 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    heading: { flex: 1, color: colors.text, fontSize: 23, fontWeight: '800', textAlign: 'center' },
    iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 22, backgroundColor: colors.surface },
    privateRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    caption: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
    row: { flexDirection: 'row', gap: 10 },
    flex: { flex: 1 },
    primary: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 10, gap: 6, backgroundColor: colors.primary, borderRadius: 12 },
    primaryText: { color: colors.background, fontWeight: '800', fontSize: 14 },
    secondary: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 10, gap: 6, backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
    secondaryText: { color: colors.text, fontWeight: '700', fontSize: 14 },
    inactive: { opacity: 0.5 },
    card: { backgroundColor: colors.surface, borderRadius: 15, borderColor: colors.border, borderWidth: 1, padding: 12, gap: 10 },
    modalBackdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.55)', padding: 24 },
    confirmCard: { width: '100%', maxWidth: 400 },
    preview: { height: 240, width: '100%', borderRadius: 10, backgroundColor: colors.background },
    input: { backgroundColor: colors.background, color: colors.text, borderWidth: 1, borderColor: colors.border, padding: 12, borderRadius: 10, fontSize: 16 },
    label: { fontSize: 13, color: colors.text, fontWeight: '700' },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
    sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
    link: { color: colors.primary, fontWeight: '700' },
    error: { color: colors.danger, fontWeight: '600', fontSize: 13 },
    notice: { color: colors.primary, fontWeight: '600', fontSize: 13 },
    compareImage: { width: '100%', aspectRatio: 2 / 3, borderRadius: 8, backgroundColor: colors.background },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
    tile: { width: '49%', borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
    photoButton: { position: 'relative' },
    image: { width: '100%', aspectRatio: 3 / 4, backgroundColor: colors.background },
    placeholder: { alignItems: 'center', justifyContent: 'center', gap: 5 },
    check: { position: 'absolute', top: 7, right: 7, borderRadius: 15, backgroundColor: colors.surface },
    tileFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 9, gap: 4 },
    date: { color: colors.text, fontSize: 12, fontWeight: '700', marginTop: 3 },
  });
}
