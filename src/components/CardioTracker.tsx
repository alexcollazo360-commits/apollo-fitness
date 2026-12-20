import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, AppState, BackHandler, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import RunMap, { type RunMapHandle } from './RunMap';
import { useProfile } from '../context/ProfileContext';
import { useAppearance } from '../context/AppearanceContext';
import { useRun, type CardioActivity, type RunMode, type RunRoutePoint } from '../context/RunContext';
import type { ThemeColors } from '../constants/theme';

type Status = 'ready' | 'running' | 'paused' | 'finished';
const METERS_PER_MILE = 1609.344;

function formatTime(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor(total % 3600 / 60);
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${String(m).padStart(2, '0')}:${s}`;
}

function formatPace(seconds: number | null) {
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) return '--:--';
  const value = Math.round(seconds);
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}

function distanceBetween(a: RunRoutePoint, b: RunRoutePoint) {
  const radians = (n: number) => n * Math.PI / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}

function parseMiles(value: string) {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(normalized)) return null;
  const n = Number(normalized);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export default function CardioTracker({ activityType }: { activityType: CardioActivity }) {
  const { ageBand } = useProfile();
  const teen = ageBand !== 'adult';
  const cycling = activityType === 'cycling';
  const activityName = cycling ? 'ride' : 'run';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { saveRun, savingRun } = useRun();
  const [mode, setMode] = useState<RunMode>(teen ? 'indoor' : 'outdoor');
  const [status, setStatus] = useState<Status>('ready');
  const statusRef = useRef<Status>('ready');
  const [elapsed, setElapsed] = useState(0);
  const [distance, setDistance] = useState(0);
  const [manualMiles, setManualMiles] = useState('');
  const [speed, setSpeed] = useState(0);
  const [gpsReady, setGpsReady] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('Not connected');
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [locationError, setLocationError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [currentPoint, setCurrentPoint] = useState<RunRoutePoint | null>(null);
  const [routePoints, setRoutePoints] = useState<RunRoutePoint[]>([]);
  const routeRef = useRef<RunRoutePoint[]>([]);
  const distanceRef = useRef(0);
  const previous = useRef<RunRoutePoint | null>(null);
  const mapRef = useRef<RunMapHandle | null>(null);
  const watch = useRef<Location.LocationSubscription | null>(null);
  const request = useRef(0);
  const watchGeneration = useRef(0);
  const accumulatedMs = useRef(0);
  const activeSince = useRef<number | null>(null);
  const startedAt = useRef<string | null>(null);
  const finishedAt = useRef<string | null>(null);
  const saveLock = useRef(false);
  const foreground = useRef(true);

  const indoor = mode === 'indoor';
  const active = status === 'running' || status === 'paused';
  const parsedMiles = parseMiles(manualMiles);
  const miles = indoor ? (parsedMiles ?? 0) : distance / METERS_PER_MILE;
  const pace = miles > 0 && elapsed > 0 ? elapsed / miles : null;
  const averageSpeed = elapsed > 0 ? miles / (elapsed / 3600) : 0;
  const currentMph = speed * 3600 / METERS_PER_MILE;
  // Retain the existing rough 100 kcal/mile estimator, explicitly labeled as an estimate.
  const estimatedCalories = Math.round(miles * 100);
  const busy = savingRun || saveLock.current;

  function changeStatus(next: Status) {
    statusRef.current = next;
    setStatus(next);
  }

  function elapsedNow() {
    return Math.floor((accumulatedMs.current + (activeSince.current === null ? 0 : Math.max(0, Date.now() - activeSince.current))) / 1000);
  }

  function stopClock() {
    if (activeSince.current !== null) {
      accumulatedMs.current += Math.max(0, Date.now() - activeSince.current);
      activeSince.current = null;
    }
    const seconds = elapsedNow();
    setElapsed(seconds);
    return seconds;
  }

  function stopWatch() {
    ++watchGeneration.current;
    watch.current?.remove();
    watch.current = null;
    previous.current = null;
  }

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      foreground.current = state === 'active';
      previous.current = null;
      setSpeed(0);
      if (state === 'active') setElapsed(elapsedNow());
    });
    return () => {
      subscription.remove();
      ++request.current;
      stopWatch();
    };
  }, []);

  useEffect(() => {
    if (status !== 'running') return;
    const timer = setInterval(() => setElapsed(elapsedNow()), 250);
    return () => clearInterval(timer);
  }, [status]);

  useEffect(() => {
    if (mode !== 'outdoor' || status !== 'running' || !gpsReady) return;
    const generation = ++watchGeneration.current;
    const stillTracking = () => generation === watchGeneration.current && statusRef.current === 'running';
    previous.current = null;
    setGpsStatus('Tracking');
    setLocationError('');
    void (async () => {
      try {
        const subscription = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: 1000, distanceInterval: 3 },
          (location) => {
            if (!stillTracking() || !foreground.current) return;
            const coords = location.coords;
            const timestamp = location.timestamp;
            setGpsAccuracy(coords.accuracy);
            if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude) ||
                !Number.isFinite(timestamp) || coords.accuracy === null || coords.accuracy > 35) {
              setGpsStatus('Weak GPS');
              previous.current = null;
              setSpeed(0);
              return;
            }
            setGpsStatus('Tracking');
            const point = { latitude: coords.latitude, longitude: coords.longitude, timestamp };
            const last = previous.current;
            if (last && last.timestamp !== undefined && timestamp <= last.timestamp) return;
            setCurrentPoint(point);
            mapRef.current?.animateToRegion({ latitude: point.latitude, longitude: point.longitude, latitudeDelta: 0.006, longitudeDelta: 0.006 }, 400);
            setSpeed(coords.speed !== null && coords.speed >= 0 ? coords.speed : 0);
            if (!last) {
              previous.current = point;
              routeRef.current = [...routeRef.current, point];
              setRoutePoints(routeRef.current);
              return;
            }
            const segment = distanceBetween(last, point);
            const seconds = (timestamp - (last.timestamp ?? timestamp)) / 1000;
            const speedLimit = cycling ? 35 : 12;
            const maxSegment = cycling ? Math.max(100, seconds * speedLimit) : 100;
            if (seconds > 30 || segment > maxSegment || (seconds > 0 && segment / seconds > speedLimit)) {
              previous.current = null;
              return;
            }
            // Do not accumulate tiny movements or count paused/background distance.
            if (segment < 3) return;
            previous.current = point;
            distanceRef.current += segment;
            setDistance(distanceRef.current);
            routeRef.current = [...routeRef.current, point];
            setRoutePoints(routeRef.current);
          }
        );
        if (!stillTracking()) subscription.remove();
        else watch.current = subscription;
      } catch {
        if (!stillTracking()) return;
        stopWatch();
        stopClock();
        changeStatus('paused');
        setGpsReady(false);
        setSpeed(0);
        setGpsStatus('Disconnected');
        setLocationError('GPS tracking stopped. Reconnect before resuming, or finish with the recorded distance.');
      }
    })();
    return () => {
      if (watchGeneration.current === generation) stopWatch();
    };
  }, [mode, status, gpsReady, cycling]);

  function selectMode(next: RunMode) {
    if (teen && next !== 'indoor') return;
    if (statusRef.current !== 'ready' || next === mode) return;
    ++request.current;
    stopWatch();
    setMode(next);
    setConnecting(false);
    setGpsReady(false);
    setGpsStatus('Not connected');
    setGpsAccuracy(null);
    setCurrentPoint(null);
    routeRef.current = [];
    setRoutePoints([]);
    setLocationError('');
    setSaveError('');
    setManualMiles('');
  }

  async function connectGps() {
    if (teen) return;
    if (connecting || mode !== 'outdoor') return false;
    const token = ++request.current;
    const current = () => token === request.current;
    setConnecting(true);
    setGpsReady(false);
    setGpsStatus('Connecting…');
    setLocationError('');
    try {
      if (!await Location.hasServicesEnabledAsync()) throw new Error('Turn on Location Services to track this outdoor activity.');
      if (!current()) return false;
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!current()) return false;
      if (permission.status !== 'granted') throw new Error('Allow location access in your device settings, or choose Indoor.');
      const fix = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      if (!current()) return false;
      const { latitude, longitude, accuracy } = fix.coords;
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) throw new Error('Could not get a valid GPS position.');
      setCurrentPoint({ latitude, longitude, timestamp: fix.timestamp });
      setGpsAccuracy(accuracy);
      setGpsReady(true);
      setGpsStatus(accuracy !== null && accuracy <= 35 ? 'GPS ready' : 'GPS signal weak');
      return true;
    } catch (error) {
      if (current()) {
        setGpsStatus('Not connected');
        setLocationError(error instanceof Error ? error.message : 'Could not connect to GPS.');
      }
      return false;
    } finally {
      if (current()) setConnecting(false);
    }
  }

  function start() {
    if (statusRef.current !== 'ready' || (!indoor && !gpsReady)) return;
    accumulatedMs.current = 0;
    activeSince.current = Date.now();
    startedAt.current = new Date().toISOString();
    finishedAt.current = null;
    distanceRef.current = 0;
    routeRef.current = [];
    previous.current = null;
    setRoutePoints([]);
    setDistance(0);
    setElapsed(0);
    setSaveError('');
    changeStatus('running');
  }

  function pause() {
    if (statusRef.current !== 'running') return;
    stopClock();
    stopWatch();
    setSpeed(0);
    if (!indoor) setGpsStatus('Paused');
    changeStatus('paused');
  }

  function resume() {
    if (statusRef.current !== 'paused' || saveLock.current) return;
    if (!indoor && !gpsReady) { void connectGps(); return; }
    finishedAt.current = null;
    setSaveError('');
    activeSince.current = Date.now();
    changeStatus('running');
  }

  async function finish() {
    if (!active || saveLock.current || savingRun) return;
    // Freeze the session before taking its final snapshot or attempting a write.
    const seconds = stopClock();
    stopWatch();
    setSpeed(0);
    changeStatus('paused');
    finishedAt.current = finishedAt.current ?? new Date().toISOString();
    if (!indoor) setGpsStatus('Paused');
    if (seconds <= 0) { setSaveError('Record at least one second before saving.'); return; }
    if (indoor && (parsedMiles === null || parsedMiles <= 0)) {
      setSaveError(teen ? 'Enter your total distance in miles before saving.' : cycling ? 'Enter the total stationary bike distance in miles before saving.' : 'Enter the total treadmill or indoor distance in miles before saving.');
      return;
    }
    const finalMeters = indoor ? parsedMiles! * METERS_PER_MILE : distanceRef.current;
    const finalMiles = finalMeters / METERS_PER_MILE;
    if (!Number.isFinite(finalMeters)) { setSaveError('Enter a valid distance.'); return; }
    const completedAt = finishedAt.current;
    if (!startedAt.current || !completedAt) return;
    saveLock.current = true;
    setSaveError('');
    try {
      const saved = await saveRun({
        activityType,
        runMode: mode,
        startedAt: startedAt.current,
        completedAt,
        durationSeconds: seconds,
        distanceMeters: finalMeters,
        averagePaceSecondsPerMile: !cycling && finalMiles > 0 ? seconds / finalMiles : null,
        caloriesBurned: teen || cycling ? 0 : Math.round(finalMiles * 100),
        routePoints: indoor ? [] : [...routeRef.current],
      });
      if (saved) changeStatus('finished');
      else setSaveError('Could not save your activity. Your session is paused; try Finish again.');
    } catch {
      setSaveError('Could not save your activity. Your session is paused; try Finish again.');
    } finally {
      saveLock.current = false;
    }
  }

  function reset() {
    ++request.current;
    stopWatch();
    accumulatedMs.current = 0;
    activeSince.current = null;
    startedAt.current = null;
    finishedAt.current = null;
    distanceRef.current = 0;
    routeRef.current = [];
    setElapsed(0);
    setDistance(0);
    setManualMiles('');
    setSpeed(0);
    setRoutePoints([]);
    setGpsReady(false);
    setGpsStatus('Not connected');
    setCurrentPoint(null);
    setGpsAccuracy(null);
    setSaveError('');
    setLocationError('');
    setConnecting(false);
    changeStatus('ready');
  }

  function leave() {
    if (saveLock.current) return;
    ++request.current;
    stopWatch();
    if (router.canGoBack()) router.back();
    else router.replace(teen ? '/teen' as import('expo-router').Href : '/(tabs)/workout');
  }

  function back() {
    if (saveLock.current || savingRun) return;
    if (statusRef.current === 'running' || statusRef.current === 'paused') {
      setConfirmLeave(true);
    } else leave();
  }

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (statusRef.current === 'running' || statusRef.current === 'paused' || saveLock.current) {
        if (!saveLock.current) setConfirmLeave(true);
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, []);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ gestureEnabled: !active && !busy }} />
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={back} style={styles.back}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={styles.heading}>{teen ? 'Manual' : indoor ? 'Indoor' : 'Outdoor'} {cycling ? 'Cycling' : 'Run'}</Text>
          <View style={styles.backSpacer} />
        </View>

        {status === 'ready' && (
          <View style={styles.modeRow}>
            {(['outdoor', 'indoor'] as const).filter(item => !teen || item === 'indoor').map((item) => (
              <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: mode === item }}
                onPress={() => selectMode(item)} style={[styles.modeButton, mode === item && styles.selected]}>
                <Ionicons name={cycling ? 'bicycle-outline' : item === 'outdoor' ? 'location-outline' : 'walk-outline'} size={23} color={mode === item ? colors.primary : colors.textSecondary} />
                <Text style={styles.modeTitle}>{item === 'outdoor' ? 'Outdoor' : teen ? 'Manual' : 'Indoor'}</Text>
                <Text style={styles.caption}>{item === 'outdoor' ? 'GPS tracking' : teen ? 'Manual entry · no GPS' : cycling ? 'Stationary bike' : 'Treadmill / track'}</Text>
              </Pressable>
            ))}
          </View>
        )}

        <View style={styles.statusRow}>
          <View style={[styles.dot, status === 'running' && { backgroundColor: colors.primary }]} />
          <Text style={styles.caption}>{status === 'finished' ? 'SAVED' : status.toUpperCase()}</Text>
        </View>

        {!indoor ? (
          <View style={styles.card}>
            {currentPoint ? <View style={styles.mapFrame}><RunMap ref={mapRef} style={styles.map} currentCoordinate={currentPoint} routePoints={routePoints} /></View> :
              <View style={styles.mapPlaceholder}><Ionicons name="location-outline" size={34} color={colors.primary} /><Text style={styles.cardTitle}>GPS route</Text><Text style={styles.caption}>Connect GPS to track your outdoor distance.</Text></View>}
            <View style={styles.gpsRow}><Text style={styles.cardTitle}>{gpsStatus}</Text>
              {gpsAccuracy !== null && <Text style={styles.caption}>±{Math.round(gpsAccuracy)} m</Text>}
            </View>
            {!!locationError && <Text accessibilityRole="alert" style={styles.error}>{locationError}</Text>}
            {!gpsReady && status !== 'running' && status !== 'finished' && (
              <Pressable disabled={connecting || busy} accessibilityRole="button" onPress={() => void connectGps()} style={[styles.secondary, connecting && styles.disabled]}>
                {connecting ? <ActivityIndicator color={colors.primary} /> : <Text style={styles.secondaryText}>Connect GPS</Text>}
              </Pressable>
            )}
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{teen ? 'Manual distance' : 'Indoor distance'}</Text>
            <Text style={styles.caption}>{teen ? 'Enter your distance manually. Your location is not tracked.' : cycling ? 'Enter your total distance from the stationary bike. No GPS is used.' : 'Enter your total distance from the treadmill or indoor track. No GPS is used.'}</Text>
            <View style={styles.inputRow}>
              <TextInput value={manualMiles} onChangeText={(v) => { setManualMiles(v); setSaveError(''); }}
                accessibilityLabel="Total indoor distance in miles" editable={status !== 'finished' && !busy}
                keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={colors.textSecondary}
                style={styles.input} />
              <Text style={styles.cardTitle}>mi</Text>
            </View>
          </View>
        )}

        <View style={[styles.card, styles.metrics]}>
          <View style={styles.metric}><Text style={styles.caption}>DISTANCE</Text><Text style={styles.big}>{miles.toFixed(2)}<Text style={styles.unit}> mi</Text></Text></View>
          <View style={styles.metric}><Text style={styles.caption}>TIME</Text><Text style={styles.big}>{formatTime(elapsed)}</Text></View>
        </View>
        <View style={styles.metricRow}>
          <View style={[styles.card, styles.smallMetric]}><Text style={styles.caption}>{cycling ? 'AVG SPEED' : 'AVG PACE'}</Text><Text style={styles.value}>{cycling ? averageSpeed.toFixed(1) : formatPace(pace)}</Text><Text style={styles.caption}>{cycling ? 'mph' : '/mi'}</Text></View>
          {!indoor && <View style={[styles.card, styles.smallMetric]}><Text style={styles.caption}>{cycling ? 'CURRENT SPEED' : 'CURRENT PACE'}</Text><Text style={styles.value}>{cycling ? currentMph.toFixed(1) : formatPace(speed > 0.5 ? METERS_PER_MILE / speed : null)}</Text><Text style={styles.caption}>{cycling ? 'mph' : '/mi'}</Text></View>}
          {!teen && !cycling && <View style={[styles.card, styles.smallMetric]}><Text style={styles.caption}>EST. CALORIES</Text><Text style={styles.value}>{estimatedCalories}</Text><Text style={styles.caption}>kcal</Text></View>}
        </View>
        {!!saveError && <Text accessibilityRole="alert" style={styles.error}>{saveError}</Text>}
        {confirmLeave && (
          <View style={styles.card}><Text style={styles.cardTitle}>Discard this unsaved {activityName}?</Text><Text style={styles.caption}>Its current time and distance will not be saved.</Text>
            <View style={styles.modeRow}>
              <Pressable accessibilityRole="button" onPress={() => setConfirmLeave(false)} style={[styles.secondary, styles.flex]}><Text style={styles.secondaryText}>Keep {activityName}</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={leave} style={[styles.secondary, styles.flex]}><Text style={styles.error}>Discard</Text></Pressable>
            </View>
          </View>
        )}
        {status === 'ready' && <Pressable accessibilityRole="button" onPress={start} disabled={!indoor && !gpsReady} style={[styles.primary, !indoor && !gpsReady && styles.disabled]}><Text style={styles.primaryText}>Start {activityName}</Text></Pressable>}
        {active && (
          <View style={styles.modeRow}>
            <Pressable accessibilityRole="button" disabled={busy || connecting} onPress={status === 'running' ? pause : resume} style={[styles.secondary, styles.flex, (busy || connecting) && styles.disabled]}><Text style={styles.secondaryText}>{status === 'running' ? 'Pause' : 'Resume'}</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={busy || connecting} onPress={() => void finish()} style={[styles.primary, styles.flex, (busy || connecting) && styles.disabled]}>{busy ? <ActivityIndicator color={colors.background} /> : <Text style={styles.primaryText}>Finish {activityName}</Text>}</Pressable>
          </View>
        )}
        {status === 'finished' && (
          <View style={styles.card}><Text style={styles.cardTitle}>{cycling ? 'Ride saved' : 'Run saved'}</Text><Text style={styles.caption}>Your session is included in workout history.</Text><Pressable accessibilityRole="button" onPress={reset} style={styles.primary}><Text style={styles.primaryText}>Start new {activityName}</Text></Pressable></View>
        )}
        {!indoor && active && <Text style={styles.caption}>Keep Apollo Ultra open during your activity. GPS distance is recorded only in the foreground.</Text>}
      </ScrollView>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { paddingHorizontal: 18, gap: 14 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    heading: { flex: 1, color: colors.text, fontSize: 24, fontWeight: '800', textAlign: 'center' },
    back: { width: 44, height: 44, borderWidth: 1, borderColor: colors.border, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
    backSpacer: { width: 44 },
    modeRow: { flexDirection: 'row', gap: 10 },
    modeButton: { flex: 1, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 14, gap: 4 },
    selected: { borderColor: colors.primary, borderWidth: 2 },
    modeTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
    statusRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.textSecondary },
    card: { padding: 15, borderWidth: 1, borderColor: colors.border, borderRadius: 18, backgroundColor: colors.surface, gap: 10 },
    cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
    caption: { color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
    mapFrame: { height: 220, overflow: 'hidden', borderRadius: 12 },
    map: { flex: 1 },
    mapPlaceholder: { minHeight: 145, alignItems: 'center', justifyContent: 'center', gap: 8 },
    gpsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    inputRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
    input: { flex: 1, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, color: colors.text, fontSize: 28, fontWeight: '700', padding: 12, borderRadius: 12 },
    metrics: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    metric: { flex: 1, gap: 4 },
    big: { color: colors.text, fontSize: 32, fontWeight: '800', fontVariant: ['tabular-nums'] },
    unit: { fontSize: 15, color: colors.textSecondary },
    metricRow: { flexDirection: 'row', gap: 8 },
    smallMetric: { flex: 1, padding: 10, gap: 3 },
    value: { color: colors.text, fontSize: 21, fontWeight: '800', fontVariant: ['tabular-nums'] },
    primary: { backgroundColor: colors.primary, borderRadius: 14, padding: 16, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
    primaryText: { color: colors.background, fontWeight: '800', fontSize: 16 },
    secondary: { borderColor: colors.border, borderWidth: 1, borderRadius: 14, minHeight: 48, padding: 12, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
    secondaryText: { color: colors.text, fontWeight: '700', fontSize: 15 },
    flex: { flex: 1 },
    disabled: { opacity: 0.45 },
    error: { color: colors.danger, fontSize: 13, fontWeight: '600' },
  });
}
