import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter, useSegments } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppearance } from '../context/AppearanceContext';
import { TUTORIAL_STEPS, type TutorialStep, useTutorial } from '../context/TutorialContext';

type Rect = { x: number; y: number; width: number; height: number };
type Size = { width: number; height: number };
type Measured = { step: TutorialStep; rect: Rect };

const content: Record<TutorialStep, { title: string; description: string; action: string }> = {
  home: { title: 'Welcome to Apollo Ultra', description: 'Home brings your daily activity, nutrition and progress together.', action: 'Open Home' },
  food: { title: 'Track your nutrition', description: 'Food shows your meal log, recipes and daily nutrition overview.', action: 'Open Food' },
  add: { title: 'Quick actions', description: 'The plus button opens Start Workout, Log Meal, Log Weight and Progress Photo. No entries are required during the tour.', action: 'Open quick actions' },
  workout: { title: 'Your workout space', description: 'Find strength sessions, runs, rides and workout history here.', action: 'Open Workouts' },
  profile: { title: 'Make Apollo Ultra yours', description: 'Your profile summary stays above Overview and Progress, with personal information and account settings below.', action: 'Open Profile' },
  progress: { title: 'Explore your progress', description: 'Switch to Progress to see your activity history and trends.', action: 'Open Progress' },
  overview: { title: 'Your account overview', description: 'Return to Overview to find Fitness Goals, Nutrition Settings and other preferences.', action: 'Open Overview' },
  finish: { title: 'You’re ready to go', description: 'Come back to this tour anytime in Profile → Settings → App Tutorial.', action: 'Finish tour' },
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function sameRect(a: Rect, b: Rect) {
  return Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 &&
    Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1;
}

export default function TutorialPanel() {
  const { colors, resolvedAppearance } = useAppearance();
  const { step, advance, back, dismiss, suspended, getTarget } = useTutorial();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const segments = useSegments();
  const overlay = useRef<import('react-native').ViewInstance>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [measured, setMeasured] = useState<Measured | null>(null);
  const [cardHeight, setCardHeight] = useState(0);

  const currentSection = segments[1];
  const needsProfile = step === 'progress' || step === 'overview';

  // The two Profile-specific anchors only exist when Profile is visible.
  useEffect(() => {
    if (!suspended && needsProfile && currentSection !== 'profile') {
      router.navigate('/(tabs)/profile');
    }
  }, [needsProfile, suspended, currentSection, router]);

  useEffect(() => {
    setMeasured(null);
    if (!step || step === 'finish' || suspended || !size.width || !size.height || (needsProfile && currentSection !== 'profile')) return;
    let active = true;
    const measure = () => {
      const layer = overlay.current;
      const target = getTarget(step);
      if (!layer || !target) {
        setMeasured((previous) => previous?.step === step ? null : previous);
        return;
      }
      // Both views are measured in the same window, so the relative coordinates
      // include the header, safe areas and custom floating tab bar.
      layer.measureInWindow((rootX, rootY) => {
        if (!active || getTarget(step)?.node !== target.node) return;
        target.node.measureInWindow((x, y, width, height) => {
          if (!active || getTarget(step)?.node !== target.node) return;
          const values = [x, y, width, height, rootX, rootY];
          const left = x - rootX;
          const top = y - rootY;
          const valid = values.every(Number.isFinite) && width > 0 && height > 0 &&
            left < size.width && top < size.height && left + width > 0 && top + height > 0;
          if (!valid) {
            setMeasured((previous) => previous?.step === step ? null : previous);
            return;
          }
          const rect = { x: left, y: top, width, height };
          setMeasured((previous) => previous?.step === step && sameRect(previous.rect, rect)
            ? previous : { step, rect });
        });
      });
    };
    measure();
    // Recheck while this step is visible to follow tab transitions, layout
    // changes and rotation. The polling stops whenever the overlay is hidden.
    const timer = setInterval(measure, 180);
    return () => { active = false; clearInterval(timer); };
  }, [step, suspended, size.width, size.height, getTarget, needsProfile, currentSection]);

  if (!step || suspended) return null;
  const index = TUTORIAL_STEPS.indexOf(step);
  const item = content[step];
  const rect = measured?.step === step ? measured.rect : null;
  const insetX = Math.max(insets.left, insets.right) + 12;
  const safeTop = insets.top + 12;
  const safeBottom = size.height - insets.bottom - 12;
  const cardWidth = Math.max(0, Math.min(400, size.width - insetX * 2));
  const cardLeft = (size.width - cardWidth) / 2;

  const hole = rect ? {
    left: clamp(rect.x - 4, 0, size.width),
    top: clamp(rect.y - 4, 0, size.height),
    right: clamp(rect.x + rect.width + 4, 0, size.width),
    bottom: clamp(rect.y + rect.height + 4, 0, size.height),
  } : null;
  const spaceAbove = hole ? hole.top - safeTop - 12 : 0;
  const spaceBelow = hole ? safeBottom - hole.bottom - 12 : 0;
  const above = spaceAbove >= spaceBelow;
  const available = hole ? Math.max(spaceAbove, spaceBelow) : safeBottom - safeTop;
  // On very short windows a centered scrollable card is safer than a clipped
  // tooltip. Continue still invokes the real control.
  const anchored = !!hole && available >= 160;
  const maxHeight = Math.max(0, anchored ? available : safeBottom - safeTop);
  const shownHeight = Math.min(cardHeight || 220, maxHeight);
  const cardTop = anchored && hole
    ? above ? Math.max(safeTop, hole.top - shownHeight - 12) : hole.bottom + 12
    : Math.max(safeTop, safeTop + (safeBottom - safeTop - shownHeight) / 2);

  const activate = () => {
    if (step === 'finish') { dismiss(); return; }
    if (needsProfile && currentSection !== 'profile') { router.navigate('/(tabs)/profile'); return; }
    const target = getTarget(step);
    if (target) target.activate();
    else advance(step);
  };

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((previous) => previous.width === width && previous.height === height ? previous : { width, height });
  };

  return (
    <View
      ref={overlay}
      collapsable={false}
      onLayout={onLayout}
      style={styles.overlay}
      accessibilityViewIsModal
    >
      {hole ? <>
        <View accessible={false} onStartShouldSetResponder={() => true} style={[styles.shade, { top: 0, left: 0, right: 0, height: hole.top }]} />
        <View accessible={false} onStartShouldSetResponder={() => true} style={[styles.shade, { top: hole.bottom, left: 0, right: 0, bottom: 0 }]} />
        <View accessible={false} onStartShouldSetResponder={() => true} style={[styles.shade, { left: 0, top: hole.top, width: hole.left, height: hole.bottom - hole.top }]} />
        <View accessible={false} onStartShouldSetResponder={() => true} style={[styles.shade, { right: 0, top: hole.top, width: size.width - hole.right, height: hole.bottom - hole.top }]} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={item.action}
          accessibilityHint="Continues the app tour"
          onPress={activate}
          style={[
            styles.spotlight,
            {
              top: hole.top, left: hole.left,
              width: hole.right - hole.left, height: hole.bottom - hole.top,
              borderColor: colors.primary,
            },
          ]}
        />
      </> : <View accessible={false} onStartShouldSetResponder={() => true} style={[StyleSheet.absoluteFill, styles.shade]} />}

      {size.width > 0 && maxHeight > 0 && (
        <View
          onLayout={(event) => {
            const height = event.nativeEvent.layout.height;
            setCardHeight((previous) => Math.abs(previous - height) < 1 ? previous : height);
          }}
          style={[
            styles.card,
            {
              left: cardLeft, top: cardTop, width: cardWidth, maxHeight,
              backgroundColor: colors.surface, borderColor: colors.border,
            },
          ]}
        >
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <View style={styles.top}>
              <View style={styles.count}>
                <Ionicons name="compass-outline" size={17} color={colors.primary} />
                <Text style={[styles.small, { color: colors.textSecondary }]}>{index + 1} of {TUTORIAL_STEPS.length}</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={dismiss} style={styles.textButton}>
                <Text style={[styles.small, { color: colors.primary }]}>Skip tour</Text>
              </Pressable>
            </View>
            <View style={styles.progress} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {TUTORIAL_STEPS.map((key, i) => (
                <View key={key} style={[styles.segment, { backgroundColor: i <= index ? colors.primary : colors.border }]} />
              ))}
            </View>
            <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.title, { color: colors.text }]}>{item.title}</Text>
            <Text style={[styles.description, { color: colors.textSecondary }]}>{item.description}</Text>
            <View style={styles.bottom}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: index === 0 }}
                disabled={index === 0}
                onPress={back}
                style={[styles.textButton, { opacity: index === 0 ? 0.4 : 1 }]}
              >
                <Text style={[styles.small, { color: colors.text }]}>Back</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={activate} style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
                <Text style={[styles.small, { color: resolvedAppearance === 'dark' ? '#08110B' : '#FFFFFF', textAlign: 'center' }]}>
                  {step === 'finish' ? 'Finish' : 'Continue'}
                </Text>
                {step !== 'finish' && <Ionicons name="arrow-forward" size={16} color={resolvedAppearance === 'dark' ? '#08110B' : '#FFFFFF'} />}
              </Pressable>
            </View>
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 100, elevation: 100 },
  shade: { position: 'absolute', backgroundColor: 'rgba(0, 0, 0, 0.67)' },
  spotlight: { position: 'absolute', borderWidth: 2, borderRadius: 18 },
  card: {
    position: 'absolute', borderWidth: 1, borderRadius: 20, overflow: 'hidden',
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 }, elevation: 8,
  },
  content: { padding: 16, gap: 12 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  small: { fontSize: 13, fontWeight: '700' },
  progress: { flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 3, borderRadius: 2 },
  title: { fontSize: 19, fontWeight: '800' },
  description: { fontSize: 14, lineHeight: 20 },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  textButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  primaryButton: {
    minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10, flexShrink: 1,
  },
});
