import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs, useRouter, type Href } from 'expo-router';
import { useEffect, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import TutorialPanel from '../../components/TutorialPanel';
import { spacing } from '../../constants/theme';
import { useAppearance } from '../../context/AppearanceContext';
import { useProfile } from '../../context/ProfileContext';
import { useProgress } from '../../context/ProgressContext';
import { TutorialProvider, useTutorial } from '../../context/TutorialContext';
import { useWorkout } from '../../context/WorkoutContext';

const TAB_ICONS = {
  index: { active: 'home', inactive: 'home-outline' },
  food: { active: 'restaurant', inactive: 'restaurant-outline' },
  workout: { active: 'barbell', inactive: 'barbell-outline' },
  profile: { active: 'person', inactive: 'person-outline' },
} as const;

type TabRouteName = keyof typeof TAB_ICONS;

type ApolloTabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>['tabBar']>
>[0];

function ApolloTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: ApolloTabBarProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { colors, resolvedAppearance } = useAppearance();
  const { advance, registerTarget, setSuspended } = useTutorial();

  const [quickActionsVisible, setQuickActionsVisible] =
    useState(false);

  const { addWeightEntry } = useProgress();
  const { activeWorkout } = useWorkout();
  const [weightVisible, setWeightVisible] = useState(false);
  const [weight, setWeight] = useState('');
  const [savingWeight, setSavingWeight] = useState(false);
  const [weightError, setWeightError] = useState('');

  // The native quick-actions/weight sheet should remain unobstructed by the tour.
  useEffect(() => {
    setSuspended(quickActionsVisible || weightVisible);
    return () => setSuspended(false);
  }, [quickActionsVisible, weightVisible, setSuspended]);

  const openQuickActions = () => {
    setQuickActionsVisible(true);
    advance('add');
  };

  async function saveWeight() {
    if (savingWeight) return;
    const value = Number(weight.trim());
    if (!Number.isFinite(value) || value <= 0) {
      setWeightError('Enter a valid weight greater than zero.');
      return;
    }
    setSavingWeight(true);
    setWeightError('');
    try {
      await addWeightEntry(value);
      setWeightVisible(false);
      setWeight('');
    } catch {
      setWeightError('Unable to save weight. Please try again.');
    } finally {
      setSavingWeight(false);
    }
  }

  const capsuleWidth = Math.min(screenWidth * 0.94, 480);

  const hasActiveWorkout = !!activeWorkout && !activeWorkout.completedAt;
  const quickActions = [
    {
      label: hasActiveWorkout ? 'Resume Workout' : 'Start Workout',
      icon: 'barbell-outline',
      onPress: () => router.push(hasActiveWorkout ? '/workout/strength' : '/workout/start'),
    },
    {
      label: 'Log Meal',
      icon: 'restaurant-outline',
      onPress: () => router.push('/food/add'),
    },
    {
      label: 'Log Weight',
      icon: 'scale-outline',
      onPress: () => {
        setWeight('');
        setWeightError('');
        setWeightVisible(true);
      },
    },
    {
      label: 'Progress Photo',
      icon: 'camera-outline',
      onPress: () => router.push('/profile/progress-photos' as Href),
    },
  ] as const;

  const renderTab = (routeName: TabRouteName) => {
    const index = state.routes.findIndex(
      (route) => route.name === routeName,
    );

    if (index === -1) return null;

    const route = state.routes[index];
    const { options } = descriptors[route.key];
    const isFocused = state.index === index;
    const icons = TAB_ICONS[routeName];
    const tutorialTarget = routeName === 'index' ? 'home' : routeName;

    const label =
      typeof options.title === 'string'
        ? options.title
        : route.name;

    const color = isFocused
      ? colors.primary
      : colors.textSecondary;

    const onPress = () => {
      const event = emitter.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });

      if (event.defaultPrevented) return;
      if (!isFocused) navigateToTab(route.key);
      advance(tutorialTarget);
    };

    const onLongPress = () => {
      emitter.emit({
        type: 'tabLongPress',
        target: route.key,
      });
    };

    return (
      <Pressable
        key={route.key}
        ref={(node) => { registerTarget(tutorialTarget, node, onPress); }}
        collapsable={false}
        accessibilityRole="button"
        accessibilityState={{ selected: isFocused }}
        accessibilityLabel={
          options.tabBarAccessibilityLabel ?? label
        }
        testID={options.tabBarButtonTestID}
        onPress={onPress}
        onLongPress={onLongPress}
        style={styles.tabItem}
      >
        <Ionicons
          name={isFocused ? icons.active : icons.inactive}
          size={22}
          color={color}
        />

        <Text
          numberOfLines={1}
          style={[styles.tabLabel, { color }]}
        >
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <>
      <View
        pointerEvents="box-none"
        style={[
          styles.tabBarLayer,
          {
            paddingBottom: Math.max(insets.bottom, 10),
          },
        ]}
      >
        <View
          style={[
            styles.capsule,
            {
              width: capsuleWidth,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              shadowOpacity:
                resolvedAppearance === 'dark' ? 0.28 : 0.13,
            },
          ]}
        >
          {renderTab('index')}
          {renderTab('food')}

          <View style={styles.addSlot}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open quick actions"
              accessibilityState={{
                expanded: quickActionsVisible,
              }}
              ref={(node) => { registerTarget('add', node, openQuickActions); }}
              collapsable={false}
              onPress={openQuickActions}
              style={({ pressed }) => [
                styles.addButton,
                {
                  backgroundColor: colors.primary,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Ionicons
                name="add"
                size={32}
                color={colors.background}
              />
            </Pressable>
          </View>

          {renderTab('workout')}
          {renderTab('profile')}
        </View>
      </View>

      <Modal
        visible={quickActionsVisible || weightVisible}
        transparent
        animationType="fade"
        onRequestClose={() => { if (!savingWeight) { setQuickActionsVisible(false); setWeightVisible(false); } }}
      >
        <KeyboardAvoidingView style={styles.modalContainer} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close quick actions"
            style={styles.modalBackdrop}
            onPress={() => { if (!savingWeight) { setQuickActionsVisible(false); setWeightVisible(false); } }}
          />

          <View
            accessibilityViewIsModal
            style={[
              styles.quickActionsSheet,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                paddingBottom: Math.max(insets.bottom, 24),
              },
            ]}
          >
            <View
              style={[
                styles.sheetHandle,
                { backgroundColor: colors.border },
              ]}
            />

            <View style={styles.sheetHeader}>
              <Text
                style={[
                  styles.sheetTitle,
                  { color: colors.text },
                ]}
              >
                {weightVisible ? 'Log Weight' : 'Quick Actions'}
              </Text>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close quick actions"
                hitSlop={12}
                onPress={() => { if (!savingWeight) { setQuickActionsVisible(false); setWeightVisible(false); } }}
              >
                <Ionicons
                  name="close"
                  size={24}
                  color={colors.textSecondary}
                />
              </Pressable>
            </View>

            {weightVisible ? (
              <View style={{ gap: 12 }}>
                <Text style={{ color: colors.textSecondary }}>Today's weight (lbs)</Text>
                <TextInput
                  accessibilityLabel="Weight in pounds"
                  value={weight}
                  onChangeText={(value) => { setWeight(value); setWeightError(''); }}
                  keyboardType="decimal-pad"
                  placeholder="Enter weight"
                  placeholderTextColor={colors.textSecondary}
                  editable={!savingWeight}
                  style={{ color: colors.text, backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1, borderRadius: 12, padding: 16, fontSize: 22 }}
                />
                {!!weightError && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{weightError}</Text>}
                <Pressable accessibilityRole="button" disabled={savingWeight} onPress={() => void saveWeight()} style={{ backgroundColor: colors.primary, borderRadius: 12, padding: 16, alignItems: 'center', opacity: savingWeight ? 0.6 : 1 }}>
                  {savingWeight ? <ActivityIndicator color={colors.background} /> : <Text style={{ color: colors.background, fontWeight: '700' }}>Save Weight</Text>}
                </Pressable>
              </View>
            ) : (
            <View style={styles.actionGrid}>
              {quickActions.map((action) => (
                <Pressable
                  key={action.label}
                  accessibilityRole="button"
                  accessibilityLabel={action.label}
                  onPress={() => {
                    setQuickActionsVisible(false);
                    action.onPress();
                  }}
                  style={({ pressed }) => [
                    styles.actionCard,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.actionIcon,
                      { backgroundColor: colors.surface },
                    ]}
                  >
                    <Ionicons
                      name={action.icon}
                      size={26}
                      color={colors.primary}
                    />
                  </View>

                  <Text
                    style={[
                      styles.actionLabel,
                      { color: colors.text },
                    ]}
                  >
                    {action.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

export default function TabsLayout() {
  const { session } = useProfile();
  const userId = session?.user.id;
  if (!userId) return null;
  return <TutorialProvider key={userId} userId={userId}><TabsContent /></TutorialProvider>;
}

function TabsContent() {
  const insets = useSafeAreaInsets();
  const { colors } = useAppearance();
  const { step, suspended } = useTutorial();
  const tourVisible = !!step && !suspended;

  return (
    <View style={[styles.layout, { backgroundColor: colors.background }]}>
      <View
        style={styles.layout}
        accessibilityElementsHidden={tourVisible}
        importantForAccessibility={tourVisible ? 'no-hide-descendants' : 'auto'}
      >
      <View
        style={[
          styles.appHeader,
          {
            paddingTop: insets.top + spacing.xs,
            paddingHorizontal: Math.max(insets.left, insets.right) + spacing.md,
            backgroundColor: colors.background,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.brandLockup} accessible accessibilityLabel="Apollo Ultra">
          <Text style={[styles.brandName, { color: colors.text, textAlign: 'right' }]}>Apollo</Text>
          <Image
            source={require('../../../assets/images/apollo-ultra-header.png')}
            style={styles.brandMark}
            resizeMode="contain"
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
          <Text style={[styles.brandName, { color: colors.text, textAlign: 'left' }]}>Ultra</Text>
        </View>
      </View>

      <Tabs
        tabBar={(props) => <ApolloTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: {
            backgroundColor: colors.background,
          },
          tabBarHideOnKeyboard: true,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{ title: 'Home' }}
        />

        <Tabs.Screen
          name="food"
          options={{ title: 'Food' }}
        />

        <Tabs.Screen
          name="workout"
          options={{ title: 'Workouts' }}
        />

        <Tabs.Screen
          name="progress"
          options={{
            title: 'Progress',
            href: null,
          }}
        />

        <Tabs.Screen
          name="profile"
          options={{ title: 'Profile' }}
        />
      </Tabs>
      </View>
      <TutorialPanel />
    </View>
  );
}

const styles = StyleSheet.create({
  layout: {
    flex: 1,
  },
  appHeader: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingBottom: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brandLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: '100%',
  },
  brandMark: {
    width: 28,
    height: 28,
    borderRadius: 6,
  },
  brandName: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.4,
    flex: 1,
  },

  tabBarLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
  },

  capsule: {
    height: 68,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 34,
    elevation: 12,
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowRadius: 14,
  },

  tabItem: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },

  tabLabel: {
    marginTop: 4,
    fontSize: 10,
    fontWeight: '700',
  },

  addSlot: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },

  addButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },

  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },

  modalBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },

  quickActionsSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
  },

  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },

  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },

  sheetTitle: {
    fontSize: 22,
    fontWeight: '700',
  },

  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },

  actionCard: {
    width: '47%',
    minHeight: 112,
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: 12,
  },

  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  actionLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
});
