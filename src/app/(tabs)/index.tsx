import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import AppCard from '../../components/AppCard';
import PlannerCard from '../../components/PlannerCard';
import AchievementCard from '../../components/AchievementCard';
import {
  borderRadius,
  fontSize,
  spacing,
  type ThemeColors,
} from '../../constants/theme';
import { useAppearance } from '../../context/AppearanceContext';
import { useFood } from '../../context/FoodContext';
import { useProfile } from '../../context/ProfileContext';
import { useProgress } from '../../context/ProgressContext';
import { useWorkout } from '../../context/WorkoutContext';
import { useDailySteps } from '../../hooks/useDailySteps';
import { activityName, activitySummary, useCompletedActivities } from '../../hooks/useCompletedActivities';

type Meal =
  | 'Breakfast'
  | 'Lunch'
  | 'Dinner'
  | 'Snacks';

const MEALS: Meal[] = [
  'Breakfast',
  'Lunch',
  'Dinner',
  'Snacks',
];

function getLocalDateString(date: Date) {
  const year = date.getFullYear();

  const month = String(
    date.getMonth() + 1
  ).padStart(2, '0');

  const day = String(
    date.getDate()
  ).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function getProgress(
  current: number,
  target: number
) {
  if (target <= 0) {
    return 0;
  }

  return Math.min(
    (current / target) * 100,
    100
  );
}

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const { foodEntries } = useFood();
  const { steps, goal, status: stepsStatus, error: stepsError, connect, refresh, loading: stepsLoading } = useDailySteps();

  const {
    profile,
    loading: profileLoading,
  } = useProfile();

  const {
    currentWeight,
    loading: progressLoading,
    addWeightEntry,
  } = useProgress();

  const { activeWorkout } = useWorkout();
  const { activities, historyLoading } = useCompletedActivities();

  const [
    weightModalVisible,
    setWeightModalVisible,
  ] = useState(false);

  const [
    savingWeight,
    setSavingWeight,
  ] = useState(false);

  const [
    quickWeight,
    setQuickWeight,
  ] = useState('');

  const calorieTarget =
    profile?.dailyCalorieTarget ??
    2200;

  const proteinTarget =
    profile?.proteinTarget ??
    180;

  const carbTarget =
    profile?.carbTarget ??
    190;

  const fatTarget =
    profile?.fatTarget ??
    80;

  const goalWeight =
    profile?.goalWeight ??
    null;

  const totalCalories =
    foodEntries.reduce(
      (total, entry) =>
        total + entry.calories,
      0
    );

  const totalProtein =
    foodEntries.reduce(
      (total, entry) =>
        total + entry.protein,
      0
    );

  const totalCarbs =
    foodEntries.reduce(
      (total, entry) =>
        total + entry.carbs,
      0
    );

  const totalFat =
    foodEntries.reduce(
      (total, entry) =>
        total + entry.fat,
      0
    );

  const calorieDifference =
    calorieTarget -
    totalCalories;

  const isOverCalories =
    calorieDifference < 0;

  const calorieStatusAmount =
    Math.abs(
      calorieDifference
    );

  const calorieProgress =
    getProgress(
      totalCalories,
      calorieTarget
    );

  const proteinProgress =
    getProgress(
      totalProtein,
      proteinTarget
    );

  const carbProgress =
    getProgress(
      totalCarbs,
      carbTarget
    );

  const fatProgress =
    getProgress(
      totalFat,
      fatTarget
    );

  const mealSummaries =
    MEALS.map((meal) => {
      const entries =
        foodEntries.filter(
          (entry) =>
            entry.meal === meal
        );

      const mealCalories =
        entries.reduce(
          (total, entry) =>
            total +
            entry.calories,
          0
        );

      return {
        meal,
        entries,
        entryCount:
          entries.length,
        calories:
          mealCalories,
      };
    });

  const todayDate =
    getLocalDateString(
      new Date()
    );

  const now = new Date();

  const formattedDate =
    now
      .toLocaleDateString(
        undefined,
        {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }
      )
      .toUpperCase();

  const currentHour =
    now.getHours();

  const greeting =
  currentHour < 12
    ? 'Good Morning'
    : currentHour < 18
      ? 'Good Afternoon'
      : 'Good Evening';

  const firstName =
    profile?.displayName
      ?.trim()
      .split(/\s+/)[0] ??
    null;

  const todaysCompletedWorkouts = activities.filter((activity) => activity.date === todayDate);

  const todaysCompletedWorkout =
    todaysCompletedWorkouts[0] ??
    null;

  const activeWorkoutIsToday =
    activeWorkout?.workoutDate === todayDate && !activeWorkout.completedAt;

  const activeExerciseCount =
    activeWorkoutIsToday
      ? activeWorkout?.exercises
          .length ?? 0
      : 0;

  const activeSetCount =
    activeWorkoutIsToday
      ? activeWorkout?.exercises.reduce(
          (
            total,
            exercise
          ) =>
            total +
            exercise.sets.length,
          0
        ) ?? 0
      : 0;

  const weightToGoal =
    currentWeight !== null &&
    goalWeight !== null
      ? Math.abs(
          currentWeight -
            goalWeight
        )
      : null;

  function showMessage(
    title: string,
    message: string
  ) {
    if (
      Platform.OS === 'web'
    ) {
      window.alert(
        `${title}\n\n${message}`
      );

      return;
    }

    Alert.alert(
      title,
      message
    );
  }

  function goToFood() {
    router.push(
      '/(tabs)/food'
    );
  }

  function goToWorkout() {
    router.push(
      '/(tabs)/workout'
    );
  }

  function goToProgress() {
    router.navigate({
      pathname: '/(tabs)/profile',
      params: { section: 'progress' },
    });
  }

  function goToAddFood(meal?: Meal) {
    router.push({
      pathname: '/food/add',
      params: meal
        ? { meal }
        : {},
    });
  }

  function goToStartWorkout() {
    if (activeWorkout && !activeWorkout.completedAt) {
      router.push('/workout/strength');
      return;
    }

    router.push('/workout/start');
  }

  function openWeightModal() {
    setQuickWeight('');

    setWeightModalVisible(
      true
    );
  }

  function closeWeightModal() {
    if (savingWeight) {
      return;
    }

    setQuickWeight('');

    setWeightModalVisible(
      false
    );
  }

  async function handleSaveWeight() {
    if (savingWeight) return;
    const parsedWeight =
      Number(quickWeight);

    if (
      quickWeight.trim() ===
        '' ||
      !Number.isFinite(parsedWeight) ||
      parsedWeight <= 0
    ) {
      showMessage(
        'Invalid weight',
        'Enter a valid weight greater than 0.'
      );

      return;
    }

    setSavingWeight(true);

    try {
      await addWeightEntry(
        parsedWeight
      );

      setQuickWeight('');

      setWeightModalVisible(
        false
      );
    } catch {
      showMessage('Unable to save weight', 'Your entry could not be saved. Please try again.');
    } finally {
      setSavingWeight(false);
    }
  }

  return (
    <View
      style={
        styles.root
      }
    >
      <ScrollView
        style={
          styles.screen
        }
        showsVerticalScrollIndicator={
          false
        }
        contentContainerStyle={[
          styles.container,
          { paddingBottom: Math.max(insets.bottom, 10) + 100 },
        ]}
      >
        <View
          style={
            styles.header
          }
        >
          <View
            style={
              styles.greetingBlock
            }
          >
            <Text
              style={
                styles.dateText
              }
            >
              {formattedDate}
            </Text>

            <Text
              style={
                styles.greetingText
              }
            >
              {greeting},
            </Text>

            {firstName ? (
              <Text
                style={
                  styles.greetingName
                }
              >
                {firstName}.
              </Text>
            ) : null}
          </View>
        </View>

        <PlannerCard />

        <AchievementCard compact onOpen={goToProgress} />

        <AppCard>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>Daily Steps</Text>
              <Text style={styles.cardSubtitle}>Activity from Apple Health or Health Connect</Text>
            </View>
            <Ionicons name="footsteps-outline" size={22} color={colors.primary} />
          </View>
          {stepsStatus === 'connected' && steps !== null ? (
            <View style={styles.stepsBody}>
              <View style={styles.stepsNumbers}>
                <Text style={styles.stepsValue}>{steps.toLocaleString()}</Text>
                <Text style={styles.stepsGoal}>of {goal.toLocaleString()} steps</Text>
              </View>
              <View style={styles.stepsTrack}>
                <View style={[styles.stepsFill, { width: `${getProgress(steps, goal)}%` }]} />
              </View>
              <View style={styles.stepsFooter}>
                <Text style={styles.stepsMeta}>{Math.max(goal - steps, 0).toLocaleString()} remaining</Text>
                <Pressable onPress={() => void refresh()} disabled={stepsLoading} hitSlop={10}>
                  <Text style={styles.accentText}>{stepsLoading ? 'SYNCING' : 'REFRESH'}</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.stepsBody}>
              <Text style={styles.stepsMessage}>
                {stepsStatus === 'unsupported'
                  ? 'Step tracking is available in an iOS or Android development build.'
                  : stepsStatus === 'error'
                    ? (stepsError ?? 'Unable to read step data. Check health permissions.')
                    : 'Connect your device health app to see your real daily steps.'}
              </Text>
              {stepsStatus !== 'unsupported' && (
                <Pressable onPress={() => void connect()} disabled={stepsLoading} style={styles.stepsConnect}>
                  {stepsLoading ? <ActivityIndicator color={colors.background} size="small" /> :
                    <Text style={styles.stepsConnectText}>{stepsStatus === 'error' ? 'TRY AGAIN' : 'CONNECT HEALTH'}</Text>}
                </Pressable>
              )}
            </View>
          )}
        </AppCard>

        <AppCard>
          <View
            style={
              styles.cardHeader
            }
          >
            <Text
              style={
                styles.cardTitle
              }
            >
              Daily Nutrition
            </Text>

            <Pressable
              onPress={
                goToFood
              }
              hitSlop={12}
            >
              <Text
                style={
                  styles.accentText
                }
              >
                FOOD
              </Text>
            </Pressable>
          </View>

          <View
            style={
              styles.nutritionDashboard
            }
          >
            <View
              style={
                styles.calorieRingWrap
              }
            >
              <Svg
                width={124}
                height={124}
                viewBox="0 0 150 150"
              >
                <Circle
                  cx="75"
                  cy="75"
                  r="61"
                  fill="none"
                  stroke={
                    colors.surfaceSecondary
                  }
                  strokeWidth="13"
                />

                <Circle
                  cx="75"
                  cy="75"
                  r="61"
                  fill="none"
                  stroke={
                    isOverCalories
                      ? colors.warning
                      : colors.primary
                  }
                  strokeWidth="13"
                  strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 61}`}
                  strokeDashoffset={`${
                    2 *
                    Math.PI *
                    61 *
                    (1 -
                      calorieProgress /
                        100)
                  }`}
                  transform="rotate(-90 75 75)"
                />
              </Svg>

              <View
                style={
                  styles.calorieRingContent
                }
              >
                <Text
                  style={
                    styles.calorieRingValue
                  }
                >
                  {totalCalories.toLocaleString()}
                </Text>

                <Text
                  style={
                    styles.calorieRingTarget
                  }
                >
                  of {calorieTarget.toLocaleString()}
                </Text>

                <Text
                  style={
                    styles.calorieRingUnit
                  }
                >
                  kcal
                </Text>
              </View>
            </View>

            <View
              style={
                styles.macroPanel
              }
            >
              <View
                style={
                  styles.macroItem
                }
              >
                <View
                  style={
                    styles.macroLabelRow
                  }
                >
                  <Text
                    style={
                      styles.macroName
                    }
                  >
                    Protein
                  </Text>

                  <Text
                    style={
                      styles.macroNumbers
                    }
                  >
                    {totalProtein} /{' '}
                    {proteinTarget} g
                  </Text>
                </View>

                <View
                  style={
                    styles.macroTrack
                  }
                >
                  <View
                    style={[
                      styles.macroFill,
                      {
                        width: `${proteinProgress}%`,
                      },
                    ]}
                  />
                </View>
              </View>

              <View
                style={
                  styles.macroItem
                }
              >
                <View
                  style={
                    styles.macroLabelRow
                  }
                >
                  <Text
                    style={
                      styles.macroName
                    }
                  >
                    Carbs
                  </Text>

                  <Text
                    style={
                      styles.macroNumbers
                    }
                  >
                    {totalCarbs} /{' '}
                    {carbTarget} g
                  </Text>
                </View>

                <View
                  style={
                    styles.macroTrack
                  }
                >
                  <View
                    style={[
                      styles.macroFill,
                      {
                        width: `${carbProgress}%`,
                      },
                    ]}
                  />
                </View>
              </View>

              <View
                style={
                  styles.macroItem
                }
              >
                <View
                  style={
                    styles.macroLabelRow
                  }
                >
                  <Text
                    style={
                      styles.macroName
                    }
                  >
                    Fat
                  </Text>

                  <Text
                    style={
                      styles.macroNumbers
                    }
                  >
                    {totalFat} /{' '}
                    {fatTarget} g
                  </Text>
                </View>

                <View
                  style={
                    styles.macroTrack
                  }
                >
                  <View
                    style={[
                      styles.macroFill,
                      {
                        width: `${fatProgress}%`,
                      },
                    ]}
                  />
                </View>
              </View>
            </View>
          </View>

          <View
            style={
              styles.calorieFooter
            }
          >
            <View
              style={
                styles.calorieStatus
              }
            >
              <Ionicons
                name={
                  isOverCalories
                    ? 'alert-circle-outline'
                    : 'flame-outline'
                }
                size={15}
                color={
                  isOverCalories
                    ? colors.warning
                    : colors.primary
                }
              />

              <Text
                style={[
                  styles.calorieStatusText,

                  isOverCalories &&
                    styles.calorieStatusOver,
                ]}
              >
                {calorieStatusAmount.toLocaleString()}{' '}
                kcal{' '}
                {isOverCalories
                  ? 'over target'
                  : 'remaining'}
              </Text>
            </View>

            <Text
              style={
                styles.caloriePercent
              }
            >
              {Math.round(
                (totalCalories /
                  Math.max(
                    calorieTarget,
                    1
                  )) *
                  100
              )}
              %
            </Text>
          </View>
        </AppCard>

        <AppCard>
          <View
            style={
              styles.cardHeader
            }
          >
            <View>
              <Text
                style={
                  styles.cardTitle
                }
              >
                Today's Meals
              </Text>

              <Text
                style={
                  styles.cardSubtitle
                }
              >
                Tap a meal to add food
              </Text>
            </View>

            <Pressable
              onPress={
                goToFood
              }
              hitSlop={12}
            >
              <Text
                style={
                  styles.accentText
                }
              >
                SEE ALL
              </Text>
            </Pressable>
          </View>

          <View
            style={
              styles.mealSummaryList
            }
          >
            {mealSummaries.map(
              ({
                meal,
                calories:
                  mealCalories,
                entryCount,
              }) => (
                <Pressable
                  key={meal}
                  onPress={() =>
                    goToAddFood(
                      meal
                    )
                  }
                  style={({
                    pressed,
                  }) => [
                    styles.mealSummaryRow,

                    pressed &&
                      styles.mealSummaryPressed,
                  ]}
                >
                  <View
                    style={
                      styles.mealIcon
                    }
                  >
                    <Ionicons
                      name={
                        meal ===
                        'Breakfast'
                          ? 'sunny-outline'
                          : meal ===
                              'Lunch'
                            ? 'restaurant-outline'
                            : meal ===
                                'Dinner'
                              ? 'moon-outline'
                              : 'cafe-outline'
                      }
                      size={17}
                      color={
                        entryCount >
                        0
                          ? colors.primary
                          : colors.textSecondary
                      }
                    />
                  </View>

                  <View
                    style={
                      styles.mealSummaryCenter
                    }
                  >
                    <Text
                      style={
                        styles.mealSummaryName
                      }
                    >
                      {meal}
                    </Text>

                    <Text
                      style={
                        styles.mealSummaryItems
                      }
                    >
                      {entryCount >
                      0
                        ? `${entryCount} ${
                            entryCount ===
                            1
                              ? 'item'
                              : 'items'
                          } logged`
                        : 'Nothing logged'}
                    </Text>
                  </View>

                  <View
                    style={
                      styles.mealSummaryRight
                    }
                  >
                    <Text
                      style={
                        styles.mealSummaryCalories
                      }
                    >
                      {
                        mealCalories
                      }
                    </Text>

                    <Text
                      style={
                        styles.mealSummaryUnit
                      }
                    >
                      kcal
                    </Text>
                  </View>

                  <Ionicons
                    name="chevron-forward"
                    size={15}
                    color={
                      colors.textSecondary
                    }
                  />
                </Pressable>
              )
            )}
          </View>
        </AppCard>

        <AppCard>
          <View
            style={
              styles.cardHeader
            }
          >
            <View>
              <Text
                style={
                  styles.cardTitle
                }
              >
                Today's Workout
              </Text>

              <Text
                style={
                  styles.cardSubtitle
                }
              >
                Move with purpose
              </Text>
            </View>

            <Pressable
              onPress={
                goToWorkout
              }
              hitSlop={12}
            >
              <Text
                style={
                  styles.accentText
                }
              >
                WORKOUT
              </Text>
            </Pressable>
          </View>

          {historyLoading ? (
            <ActivityIndicator
              color={
                colors.primary
              }
            />
          ) : activeWorkoutIsToday &&
            activeWorkout ? (
            <Pressable
              onPress={
                goToStartWorkout
              }
              style={({
                pressed,
              }) => [
                styles.workoutFeature,

                pressed &&
                  styles.featurePressed,
              ]}
            >
              <View
                style={
                  styles.workoutIconBox
                }
              >
                <Ionicons
                  name="barbell-outline"
                  size={23}
                  color={
                    colors.background
                  }
                />
              </View>

              <View
                style={
                  styles.workoutFeatureContent
                }
              >
                <View
                  style={
                    styles.statusRow
                  }
                >
                  <View
                    style={
                      styles.statusIndicator
                    }
                  />

                  <Text
                    style={
                      styles.statusText
                    }
                  >
                    IN PROGRESS{todaysCompletedWorkouts.length > 0 ? ` · ${todaysCompletedWorkouts.length} DONE TODAY` : ''}
                  </Text>
                </View>

                <Text
                  style={
                    styles.workoutName
                  }
                  numberOfLines={
                    1
                  }
                >
                  {
                    activeWorkout.name
                  }
                </Text>

                <Text
                  style={
                    styles.workoutMeta
                  }
                >
                  {
                    activeExerciseCount
                  }{' '}
                  exercises ·{' '}
                  {
                    activeSetCount
                  }{' '}
                  sets
                </Text>
              </View>

              <View
                style={
                  styles.chevronCircle
                }
              >
                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color={
                    colors.text
                  }
                />
              </View>
            </Pressable>
          ) : todaysCompletedWorkout ? (
            <Pressable
              onPress={
                goToWorkout
              }
              style={({
                pressed,
              }) => [
                styles.workoutFeature,

                pressed &&
                  styles.featurePressed,
              ]}
            >
              <View
                style={[
                  styles.workoutIconBox,
                  styles.workoutIconBoxComplete,
                ]}
              >
                <Ionicons
                  name="checkmark"
                  size={24}
                  color={
                    colors.background
                  }
                />
              </View>

              <View
                style={
                  styles.workoutFeatureContent
                }
              >
                <View
                  style={
                    styles.statusRow
                  }
                >
                  <View
                    style={
                      styles.statusIndicator
                    }
                  />

                  <Text
                    style={
                      styles.statusText
                    }
                  >
                    {todaysCompletedWorkouts.length === 1 ? 'COMPLETED' : `${todaysCompletedWorkouts.length} COMPLETED TODAY`}
                  </Text>
                </View>

                <Text
                  style={
                    styles.workoutName
                  }
                  numberOfLines={
                    1
                  }
                >
                  {
                    todaysCompletedWorkouts.length === 1
                      ? activityName(todaysCompletedWorkout)
                      : `${todaysCompletedWorkouts.length} Workouts`
                  }
                </Text>

                <Text
                  style={
                    styles.workoutMeta
                  }
                >
                  {todaysCompletedWorkouts.length > 1 ? 'Latest: ' : ''}{activitySummary(todaysCompletedWorkout)}
                </Text>
              </View>

              <View
                style={
                  styles.chevronCircle
                }
              >
                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color={
                    colors.text
                  }
                />
              </View>
            </Pressable>
          ) : (
            <Pressable
              onPress={
                goToStartWorkout
              }
              style={({
                pressed,
              }) => [
                styles.workoutFeature,
                styles.workoutFeatureEmpty,

                pressed &&
                  styles.featurePressed,
              ]}
            >
              <View
                style={
                  styles.workoutIconBox
                }
              >
                <Ionicons
                  name="barbell-outline"
                  size={23}
                  color={
                    colors.background
                  }
                />
              </View>

              <View
                style={
                  styles.workoutFeatureContent
                }
              >
                <Text
                  style={
                    styles.workoutName
                  }
                >
                  Start workout
                </Text>

                <Text
                  style={
                    styles.workoutMeta
                  }
                >
                  Track your training
                  session
                </Text>
              </View>

              <View
                style={
                  styles.chevronCircle
                }
              >
                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color={
                    colors.text
                  }
                />
              </View>
            </Pressable>
          )}
        </AppCard>

        <AppCard>
          <View
            style={
              styles.cardHeader
            }
          >
            <View>
              <Text
                style={
                  styles.cardTitle
                }
              >
                Weight
              </Text>

              <Text
                style={
                  styles.cardSubtitle
                }
              >
                Keep moving toward your
                goal
              </Text>
            </View>

            <Pressable
              onPress={
                goToProgress
              }
              hitSlop={12}
            >
              <Text
                style={
                  styles.accentText
                }
              >
                PROGRESS
              </Text>
            </Pressable>
          </View>

          {progressLoading ||
          profileLoading ? (
            <ActivityIndicator
              color={
                colors.primary
              }
            />
          ) : currentWeight ===
            null ? (
            <Pressable
              onPress={
                openWeightModal
              }
              style={({
                pressed,
              }) => [
                styles.weightFeature,

                pressed &&
                  styles.featurePressed,
              ]}
            >
              <View
                style={
                  styles.weightIconBox
                }
              >
                <Ionicons
                  name="scale-outline"
                  size={21}
                  color={
                    colors.primary
                  }
                />
              </View>

              <View
                style={
                  styles.weightFeatureContent
                }
              >
                <Text
                  style={
                    styles.weightEmptyTitle
                  }
                >
                  Log your first weight
                </Text>

                <Text
                  style={
                    styles.weightMeta
                  }
                >
                  Start tracking your
                  progress
                </Text>
              </View>

              <Ionicons
                name="add"
                size={21}
                color={
                  colors.primary
                }
              />
            </Pressable>
          ) : (
            <View
              style={
                styles.weightFeature
              }
            >
              <View
                style={
                  styles.weightMain
                }
              >
                <Text
                  style={
                    styles.weightCurrentLabel
                  }
                >
                  CURRENT
                </Text>

                <View
                  style={
                    styles.weightValueRow
                  }
                >
                  <Text
                    style={
                      styles.weightValue
                    }
                  >
                    {
                      currentWeight
                    }
                  </Text>

                  <Text
                    style={
                      styles.weightUnitText
                    }
                  >
                    lbs
                  </Text>
                </View>

                {weightToGoal !==
                  null && (
                  <View
                    style={
                      styles.goalProgressRow
                    }
                  >
                    <Ionicons
                      name="trending-down-outline"
                      size={14}
                      color={
                        colors.primary
                      }
                    />

                    <Text
                      style={
                        styles.goalProgressText
                      }
                    >
                      {weightToGoal.toFixed(
                        1
                      )}{' '}
                      lbs from goal
                    </Text>
                  </View>
                )}
              </View>

              {goalWeight !==
                null && (
                <View
                  style={
                    styles.goalWeightPanel
                  }
                >
                  <Text
                    style={
                      styles.goalWeightLabel
                    }
                  >
                    GOAL
                  </Text>

                  <Text
                    style={
                      styles.goalWeightValue
                    }
                  >
                    {
                      goalWeight
                    }
                  </Text>

                  <Text
                    style={
                      styles.goalWeightUnit
                    }
                  >
                    lbs
                  </Text>
                </View>
              )}
            </View>
          )}
        </AppCard>
      </ScrollView>

      <Modal
        visible={
          weightModalVisible
        }
        transparent
        animationType="fade"
        onRequestClose={
          closeWeightModal
        }
      >
        <View
          style={
            styles.modalOverlay
          }
        >
          <View
            style={
              styles.modalCard
            }
          >
            <View
              style={
                styles.modalHeader
              }
            >
              <View>
                <Text
                  style={
                    styles.modalTitle
                  }
                >
                  Log Weight
                </Text>

                <Text
                  style={
                    styles.modalSubtitle
                  }
                >
                  Today's weight
                </Text>
              </View>

              <Pressable
                onPress={
                  closeWeightModal
                }
                disabled={
                  savingWeight
                }
                hitSlop={12}
              >
                <Text
                  style={
                    styles.closeText
                  }
                >
                  ✕
                </Text>
              </Pressable>
            </View>

            {currentWeight !==
              null && (
              <View
                style={
                  styles.currentWeightBox
                }
              >
                <Text
                  style={
                    styles.label
                  }
                >
                  CURRENT WEIGHT
                </Text>

                <Text
                  style={
                    styles.currentWeightText
                  }
                >
                  {
                    currentWeight
                  }{' '}
                  lbs
                </Text>
              </View>
            )}

            <View
              style={
                styles.inputGroup
              }
            >
              <Text
                style={
                  styles.label
                }
              >
                WEIGHT
              </Text>

              <View
                style={
                  styles.weightInputRow
                }
              >
                <TextInput
                  style={
                    styles.weightInput
                  }
                  value={
                    quickWeight
                  }
                  onChangeText={
                    setQuickWeight
                  }
                  placeholder="235"
                  placeholderTextColor={
                    colors.textSecondary
                  }
                  keyboardType="decimal-pad"
                  autoFocus
                  editable={
                    !savingWeight
                  }
                  onSubmitEditing={
                    handleSaveWeight
                  }
                />

                <Text
                  style={
                    styles.weightUnit
                  }
                >
                  lbs
                </Text>
              </View>
            </View>

            <View
              style={
                styles.modalActions
              }
            >
              <Pressable
                onPress={
                  closeWeightModal
                }
                disabled={
                  savingWeight
                }
                style={
                  styles.secondaryButton
                }
              >
                <Text
                  style={
                    styles.secondaryButtonText
                  }
                >
                  CANCEL
                </Text>
              </Pressable>

              <Pressable
                onPress={
                  handleSaveWeight
                }
                disabled={
                  savingWeight
                }
                style={[
                  styles.primaryButton,
                  styles.modalPrimaryButton,

                  savingWeight &&
                    styles.disabledButton,
                ]}
              >
                {savingWeight ? (
                  <ActivityIndicator
                    color={
                      colors.background
                    }
                  />
                ) : (
                  <Text
                    style={
                      styles.primaryButtonText
                    }
                  >
                    SAVE WEIGHT
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor:
        colors.background,
    },

    screen: {
      flex: 1,
      backgroundColor:
        colors.background,
    },

    container: {
      paddingHorizontal:
        spacing.lg,
      paddingTop: spacing.md,
      gap: 10,
    },

    header: {
      marginBottom: 2,
      gap: 8,
    },

    greetingBlock: {
      marginTop: 14,
      marginBottom: 8,
    },

    dateText: {
      color:
        colors.textSecondary,
      fontSize: 11,
      lineHeight: 15,
      fontWeight: '700',
      letterSpacing: 1.35,
      marginBottom: 8,
    },

    greetingText: {
      color: colors.text,
      fontSize: 34,
      lineHeight: 37,
      fontWeight: '800',
      letterSpacing: -1.25,
    },

    greetingName: {
      color: colors.text,
      fontSize: 34,
      lineHeight: 37,
      fontWeight: '800',
      letterSpacing: -1.25,
    },

    stepsBody: { gap: 12, paddingTop: 10 },
    stepsNumbers: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
    stepsValue: { color: colors.text, fontSize: 30, fontWeight: '800' },
    stepsGoal: { color: colors.textSecondary, fontSize: 11 },
    stepsTrack: { height: 8, borderRadius: 8, backgroundColor: colors.surfaceSecondary, overflow: 'hidden' },
    stepsFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 8 },
    stepsFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    stepsMeta: { color: colors.textSecondary, fontSize: 11 },
    stepsMessage: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 },
    stepsConnect: { alignSelf: 'flex-start', backgroundColor: colors.primary, paddingVertical: 11, paddingHorizontal: 16, borderRadius: 12, minWidth: 125, alignItems: 'center' },
    stepsConnectText: { color: colors.background, fontWeight: '800', fontSize: 11, letterSpacing: 0.7 },

    cardHeader: {
      flexDirection: 'row',
      justifyContent:
        'space-between',
      alignItems: 'center',
      gap: spacing.md,
    },

    cardTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '700',
      letterSpacing: -0.35,
    },

    cardSubtitle: {
      color:
        colors.textSecondary,
      fontSize: 10,
      marginTop: 1,
    },

    accentText: {
      color:
        colors.primary,
      fontSize: 9,
      fontWeight: '800',
      letterSpacing: 1.25,
    },

    nutritionDashboard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingTop: 0,
    },

    calorieRingWrap: {
      width: 124,
      height: 124,
      alignItems: 'center',
      justifyContent: 'center',
    },

    calorieRingContent: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
    },

    calorieRingValue: {
      color: colors.text,
      fontSize: 26,
      lineHeight: 29,
      fontWeight: '800',
      letterSpacing: -1,
    },

    calorieRingTarget: {
      color:
        colors.textSecondary,
      fontSize: 9,
      fontWeight: '600',
      marginTop: 1,
    },

    calorieRingUnit: {
      color:
        colors.textSecondary,
      fontSize: 8,
      fontWeight: '600',
      marginTop: 1,
    },

    macroPanel: {
      flex: 1,
      gap: 10,
    },

    macroItem: {
      gap: 5,
    },

    macroLabelRow: {
      flexDirection: 'row',
      justifyContent:
        'space-between',
      alignItems: 'center',
      gap: 6,
    },

    macroName: {
      color: colors.text,
      fontSize: 11,
      fontWeight: '600',
    },

    macroNumbers: {
      color:
        colors.textSecondary,
      fontSize: 9,
      fontWeight: '600',
    },

    macroTrack: {
      height: 5,
      borderRadius: 3,
      backgroundColor:
        colors.surfaceSecondary,
      overflow: 'hidden',
    },

    macroFill: {
      height: '100%',
      borderRadius: 3,
      backgroundColor:
        colors.primary,
    },

    calorieFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent:
        'space-between',
      paddingTop: 6,
      marginTop: 0,
      borderTopWidth: 1,
      borderTopColor:
        colors.border,
    },

    calorieStatus: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },

    calorieStatusText: {
      color:
        colors.textSecondary,
      fontSize: 10,
      fontWeight: '600',
    },

    calorieStatusOver: {
      color:
        colors.warning,
    },

    caloriePercent: {
      color:
        colors.primary,
      fontSize: 10,
      fontWeight: '800',
    },

    mealSummaryList: {
      gap: 4,
    },

    mealSummaryRow: {
      minHeight: 42,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor:
        colors.surfaceSecondary,
      borderRadius: 13,
      paddingHorizontal: 11,
      paddingVertical: 4,
      gap: 9,
    },

    mealSummaryPressed: {
      opacity: 0.78,
    },

    mealIcon: {
      width: 29,
      height: 29,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor:
        colors.surface,
    },

    mealSummaryCenter: {
      flex: 1,
    },

    mealSummaryName: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '600',
    },

    mealSummaryItems: {
      color:
        colors.textSecondary,
      fontSize: 9,
      marginTop: 1,
    },

    mealSummaryRight: {
      alignItems:
        'flex-end',
    },

    mealSummaryCalories: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
    },

    mealSummaryUnit: {
      color:
        colors.textSecondary,
      fontSize: 8,
      marginTop: 1,
    },

    workoutFeature: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 60,
      padding: 8,
      gap: 10,
      backgroundColor:
        colors.surfaceSecondary,
      borderRadius: 15,
    },

    workoutFeatureEmpty: {
      minHeight: 58,
    },

    featurePressed: {
      opacity: 0.78,
    },

    workoutIconBox: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor:
        colors.primary,
    },

    workoutIconBoxComplete: {
      backgroundColor:
        colors.primary,
    },

    workoutFeatureContent: {
      flex: 1,
      gap: 2,
    },

    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },

    statusIndicator: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor:
        colors.primary,
    },

    statusText: {
      color:
        colors.primary,
      fontSize: 8,
      fontWeight: '800',
      letterSpacing: 0.85,
    },

    workoutName: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '700',
    },

    workoutMeta: {
      color:
        colors.textSecondary,
      fontSize: 10,
    },

    chevronCircle: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor:
        colors.surface,
    },

    weightFeature: {
      minHeight: 68,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor:
        colors.surfaceSecondary,
      borderRadius: 15,
      padding: 10,
      gap: 10,
    },

    weightIconBox: {
      width: 39,
      height: 39,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor:
        colors.surface,
    },

    weightFeatureContent: {
      flex: 1,
    },

    weightEmptyTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
    },

    weightMeta: {
      color:
        colors.textSecondary,
      fontSize: 10,
      marginTop: 1,
    },

    weightMain: {
      flex: 1,
    },

    weightCurrentLabel: {
      color:
        colors.textSecondary,
      fontSize: 8,
      fontWeight: '800',
      letterSpacing: 1,
    },

    weightValueRow: {
      flexDirection: 'row',
      alignItems:
        'baseline',
      marginTop: 0,
    },

    weightValue: {
      color: colors.text,
      fontSize: 26,
      lineHeight: 29,
      fontWeight: '800',
      letterSpacing: -0.8,
    },

    weightUnitText: {
      color:
        colors.textSecondary,
      fontSize: 10,
      fontWeight: '600',
      marginLeft: 4,
    },

    goalProgressRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginTop: 2,
    },

    goalProgressText: {
      color:
        colors.primary,
      fontSize: 9,
      fontWeight: '600',
    },

    goalWeightPanel: {
      minWidth: 64,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor:
        colors.surface,
      borderRadius: 13,
      paddingHorizontal: 10,
      paddingVertical: 8,
    },

    goalWeightLabel: {
      color:
        colors.textSecondary,
      fontSize: 7,
      fontWeight: '800',
      letterSpacing: 0.8,
    },

    goalWeightValue: {
      color:
        colors.primary,
      fontSize: 19,
      fontWeight: '800',
      marginTop: 1,
    },

    goalWeightUnit: {
      color:
        colors.textSecondary,
      fontSize: 8,
    },
        label: {
      color:
        colors.textSecondary,
      fontSize:
        fontSize.small,
      fontWeight: '600',
      letterSpacing: 1,
    },

    secondaryText: {
      color:
        colors.textSecondary,
      fontSize:
        fontSize.body,
    },

    modalOverlay: {
      flex: 1,
      backgroundColor:
        'rgba(0, 0, 0, 0.78)',
      alignItems: 'center',
      justifyContent:
        'center',
      padding: spacing.lg,
    },

    modalCard: {
      width: '100%',
      maxWidth: 430,
      backgroundColor:
        colors.surface,
      borderColor:
        colors.border,
      borderWidth: 1,
      borderRadius:
        borderRadius.lg,
      padding: spacing.lg,
      gap: spacing.lg,
    },

    largeModalCard: {
      width: '100%',
      maxWidth: 520,
      maxHeight: '90%',
      backgroundColor:
        colors.surface,
      borderColor:
        colors.border,
      borderWidth: 1,
      borderRadius:
        borderRadius.lg,
      padding: spacing.lg,
      gap: spacing.md,
    },

    modalHeader: {
      flexDirection: 'row',
      justifyContent:
        'space-between',
      alignItems:
        'flex-start',
      gap: spacing.md,
    },

    modalTitle: {
      color: colors.text,
      fontSize:
        fontSize.title,
      fontWeight: '700',
    },

    modalSubtitle: {
      color:
        colors.textSecondary,
      fontSize:
        fontSize.body,
      marginTop:
        spacing.xs,
    },

    closeText: {
      color:
        colors.textSecondary,
      fontSize: 22,
    },

    modalScrollContent: {
      gap: spacing.md,
      paddingBottom:
        spacing.sm,
    },

    inputGroup: {
      gap: spacing.sm,
    },

    input: {
      backgroundColor:
        colors.surfaceSecondary,
      borderColor:
        colors.border,
      borderWidth: 1,
      borderRadius:
        borderRadius.md,
      color: colors.text,
      fontSize:
        fontSize.body,
      padding: spacing.md,
    },

    macroInputs: {
      flexDirection: 'row',
      gap: spacing.sm,
    },

    macroInput: {
      flex: 1,
      gap: spacing.sm,
    },

    mealRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },

    mealButton: {
      backgroundColor:
        colors.surfaceSecondary,
      borderColor:
        colors.border,
      borderWidth: 1,
      borderRadius:
        borderRadius.md,
      paddingHorizontal:
        spacing.md,
      paddingVertical:
        spacing.sm,
    },

    mealButtonSelected: {
      backgroundColor:
        colors.primary,
      borderColor:
        colors.primary,
    },

    mealButtonText: {
      color: colors.text,
      fontSize:
        fontSize.body,
    },

    mealButtonTextSelected: {
      color:
        colors.background,
      fontWeight: '700',
    },

    primaryButton: {
      backgroundColor:
        colors.primary,
      borderRadius:
        borderRadius.md,
      padding: spacing.md,
      alignItems: 'center',
    },

    primaryButtonText: {
      color:
        colors.background,
      fontSize:
        fontSize.body,
      fontWeight: '700',
    },

    disabledButton: {
      opacity: 0.6,
    },

    activeWorkoutBox: {
      backgroundColor:
        colors.surfaceSecondary,
      borderRadius:
        borderRadius.md,
      padding: spacing.md,
      gap: spacing.sm,
    },

    activeWorkoutLabel: {
      color:
        colors.primary,
      fontSize:
        fontSize.small,
      fontWeight: '700',
      letterSpacing: 1,
    },

    activeWorkoutName: {
      color: colors.text,
      fontSize:
        fontSize.title,
      fontWeight: '700',
    },

    modalWorkoutStats: {
      flexDirection: 'row',
      gap: spacing.lg,
    },

    currentWeightBox: {
      backgroundColor:
        colors.surfaceSecondary,
      borderRadius:
        borderRadius.md,
      padding: spacing.md,
    },

    currentWeightText: {
      color: colors.text,
      fontSize:
        fontSize.subtitle,
      fontWeight: '700',
      marginTop:
        spacing.xs,
    },

    weightInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor:
        colors.surfaceSecondary,
      borderColor:
        colors.border,
      borderWidth: 1,
      borderRadius:
        borderRadius.md,
      paddingHorizontal:
        spacing.md,
    },

    weightInput: {
      flex: 1,
      color: colors.text,
      fontSize: 28,
      fontWeight: '700',
      paddingVertical:
        spacing.md,
    },

    weightUnit: {
      color:
        colors.textSecondary,
      fontSize:
        fontSize.body,
    },

    modalActions: {
      flexDirection: 'row',
      gap: spacing.sm,
    },

    secondaryButton: {
      flex: 1,
      borderColor:
        colors.border,
      borderWidth: 1,
      borderRadius:
        borderRadius.md,
      padding: spacing.md,
      alignItems: 'center',
    },

    secondaryButtonText: {
      color:
        colors.textSecondary,
      fontSize:
        fontSize.body,
      fontWeight: '700',
    },

    modalPrimaryButton: {
      flex: 1,
    },
  });
}
