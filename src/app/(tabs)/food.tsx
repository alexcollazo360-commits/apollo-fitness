import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import {
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import AppCard from '../../components/AppCard';
import LogAccordion from '../../components/LogAccordion';
import PlannerCard, { SectionNavigationCard } from '../../components/PlannerCard';
import { useAppearance } from '../../context/AppearanceContext';

import {
  type ThemeColors,
  fontSize,
  spacing,
} from '../../constants/theme';

import {
  MealType,
  RecentRecipeHistoryItem,
  useFood,
} from '../../context/FoodContext';

import { useProfile } from '../../context/ProfileContext';

import {
  CuratedRecipe,
  Recipe,
  useRecipes,
} from '../../context/RecipeContext';

const mealSections: MealType[] = [
  'Breakfast',
  'Lunch',
  'Dinner',
  'Snacks',
];

type LoggableRecipe =
  | Recipe
  | CuratedRecipe;

function roundNutrition(
  value: number
) {
  return (
    Math.round(value * 10) /
    10
  );
}

export default function FoodScreen() {
  const { colors } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const insets = useSafeAreaInsets();

  const router = useRouter();

  const {
    foodEntries,
    addFoodEntry,
    deleteFoodEntry,
    getRecentRecipeHistory,
    getDayHistory,
  } = useFood();

  const {
    profile,
    loading: profileLoading,
  } = useProfile();

  const {
    recipes,
    curatedRecipes,
    loading: recipesLoading,
    curatedLoading,
    deleteRecipe,
    calculatePerServing,
  } = useRecipes();

  const [showFoodLog, setShowFoodLog] = useState(false);
  const [showRecentRecipes, setShowRecentRecipes] = useState(false);

  const [
    deletingRecipeId,
    setDeletingRecipeId,
  ] = useState<
    string | null
  >(null);

  const [
    selectedRecipe,
    setSelectedRecipe,
  ] = useState<
    LoggableRecipe | null
  >(null);

  const [
    recipeServings,
    setRecipeServings,
  ] = useState('1');

  const [
    recipeLogError,
    setRecipeLogError,
  ] = useState<
    string | null
  >(null);

  const [
    loggingRecipe,
    setLoggingRecipe,
  ] = useState(false);

  const [
    recentRecipeHistory,
    setRecentRecipeHistory,
  ] = useState<
    RecentRecipeHistoryItem[]
  >([]);

  const [
    recentRecipesLoading,
    setRecentRecipesLoading,
  ] = useState(true);

  const [
    weeklyLoggedDates,
    setWeeklyLoggedDates,
  ] = useState<string[]>([]);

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

  const getProgress = (
    current: number,
    target: number
  ) => {
    if (target <= 0) {
      return 0;
    }

    return Math.min(
      (current / target) * 100,
      100
    );
  };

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

  const recentRecipes =
    recentRecipeHistory
      .map((historyItem) => {
        const recipe =
          historyItem.recipeSource ===
          'apollo'
            ? curatedRecipes.find(
                (item) =>
                  item.id ===
                  historyItem.recipeId
              )
            : recipes.find(
                (item) =>
                  item.id ===
                  historyItem.recipeId
              );

        return recipe
          ? {
              recipe,
              source:
                historyItem.recipeSource,
            }
          : null;
      })
      .filter(
        (
          item
        ): item is {
          recipe: LoggableRecipe;
          source:
            | 'personal'
            | 'apollo';
        } =>
          item !== null
      )
      .slice(0, 3);

  const selectedRecipePerServing =
    selectedRecipe
      ? calculatePerServing(
          selectedRecipe
        )
      : null;

  const recipeServingMultiplier =
    Number(
      recipeServings
    );

  const validRecipeServingMultiplier =
    Number.isFinite(
      recipeServingMultiplier
    ) &&
    recipeServingMultiplier > 0;

  const scaledRecipeNutrition =
    selectedRecipePerServing &&
    validRecipeServingMultiplier
      ? {
          calories:
            roundNutrition(
              selectedRecipePerServing.calories *
                recipeServingMultiplier
            ),

          protein:
            roundNutrition(
              selectedRecipePerServing.protein *
                recipeServingMultiplier
            ),

          carbs:
            roundNutrition(
              selectedRecipePerServing.carbs *
                recipeServingMultiplier
            ),

          fat:
            roundNutrition(
              selectedRecipePerServing.fat *
                recipeServingMultiplier
            ),
        }
      : {
          calories: 0,
          protein: 0,
          carbs: 0,
          fat: 0,
        };

  async function loadRecentRecipes() {
    setRecentRecipesLoading(
      true
    );

    const history =
      await getRecentRecipeHistory(
        3
      );

    setRecentRecipeHistory(
      history
    );

    setRecentRecipesLoading(
      false
    );
  }

  useEffect(() => {
    loadRecentRecipes();
  }, []);



  function handleViewRecipes() {
    router.push(
      '/food/recipes'
    );
  }

  function handleEditRecipe(
    recipe: Recipe
  ) {
    router.push({
      pathname:
        '/food/recipe',

      params: {
        recipeId:
          recipe.id,
      },
    });
  }

  function openLogRecipe(
    recipe: LoggableRecipe
  ) {
    setSelectedRecipe(
      recipe
    );

    setRecipeServings('1');

    setRecipeLogError(
      null
    );
  }

  function closeLogRecipe() {
    if (loggingRecipe) {
      return;
    }

    setSelectedRecipe(null);

    setRecipeServings('1');

    setRecipeLogError(null);
  }

  async function handleLogRecipe(
    meal: MealType
  ) {
    if (
      !selectedRecipe ||
      loggingRecipe
    ) {
      return;
    }

    if (
      !validRecipeServingMultiplier
    ) {
      setRecipeLogError(
        'Servings eaten must be greater than 0.'
      );

      return;
    }

    setRecipeLogError(null);

    setLoggingRecipe(true);

    const success =
      await addFoodEntry({
        name:
          selectedRecipe.name,

        calories:
          scaledRecipeNutrition.calories,

        protein:
          scaledRecipeNutrition.protein,

        carbs:
          scaledRecipeNutrition.carbs,

        fat:
          scaledRecipeNutrition.fat,

        serving:
          `${recipeServingMultiplier} ${
            recipeServingMultiplier ===
            1
              ? 'recipe serving'
              : 'recipe servings'
          }`,

        meal,
        recipeId:
          selectedRecipe.id,
        recipeSource:
          'category' in
          selectedRecipe
            ? 'apollo'
            : 'personal',
      });

    setLoggingRecipe(false);

    if (!success) {
      setRecipeLogError(
        'Apollo could not log this recipe. Please try again.'
      );

      return;
    }

    await loadRecentRecipes();

    setSelectedRecipe(null);

    setRecipeServings('1');

    setRecipeLogError(null);
  }

  async function handleDeleteRecipe(
    recipe: Recipe
  ) {
    if (deletingRecipeId) {
      return;
    }

    let confirmed = true;

    if (
      typeof window !==
        'undefined' &&
      typeof window.confirm ===
        'function'
    ) {
      confirmed =
        window.confirm(
          `Delete "${recipe.name}"?`
        );
    }

    if (!confirmed) {
      return;
    }

    setDeletingRecipeId(
      recipe.id
    );

    await deleteRecipe(
      recipe.id
    );

    setDeletingRecipeId(
      null
    );
  }

  useEffect(() => {
    let mounted = true;

    async function loadWeeklyLogging() {
      const history =
        await getDayHistory();

      if (!mounted) {
        return;
      }

      setWeeklyLoggedDates(
        history.filter((day) => day.entryCount > 0).map((day) => day.loggedDate)
      );
    }

    loadWeeklyLogging();

    return () => {
      mounted = false;
    };
  }, [
    foodEntries,
  ]);

  function getLocalDateKey(
    date: Date
  ) {
    const year =
      date.getFullYear();

    const month =
      String(
        date.getMonth() + 1
      ).padStart(2, '0');

    const day =
      String(
        date.getDate()
      ).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  function getCurrentWeek() {
    const today =
      new Date();

    today.setHours(
      0,
      0,
      0,
      0
    );

    const monday =
      new Date(today);

    const dayOfWeek =
      today.getDay();

    const daysSinceMonday =
      dayOfWeek === 0
        ? 6
        : dayOfWeek - 1;

    monday.setDate(
      today.getDate() -
        daysSinceMonday
    );

    return Array.from(
      { length: 7 },
      (_, index) => {
        const date =
          new Date(monday);

        date.setDate(
          monday.getDate() +
            index
        );

        return {
          label:
            [
              'MON',
              'TUE',
              'WED',
              'THU',
              'FRI',
              'SAT',
              'SUN',
            ][index],

          dayOfMonth: date.getDate(),

          dateKey:
            getLocalDateKey(
              date
            ),

          isToday:
            getLocalDateKey(
              date
            ) ===
            getLocalDateKey(
              today
            ),

          isFuture:
            date.getTime() >
            today.getTime(),
        };
      }
    );
  }

  const currentWeek =
    getCurrentWeek();

  const todayDateKey =
    getLocalDateKey(
      new Date()
    );

  const loggedDateSet =
    new Set(
      weeklyLoggedDates
    );

  // Current-day entries are the source of truth, including when the
  // last entry is deleted before the history request completes.
  loggedDateSet.delete(todayDateKey);
  if (foodEntries.length > 0) {
    loggedDateSet.add(todayDateKey);
  }

  return (
    <>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[
          styles.container,
          {
            paddingTop: spacing.md,

            paddingBottom:
              Math.max(
                insets.bottom,
                10
              ) + 100,
          },
        ]}
      >
        <View style={styles.consistencyStrip}>
          <View style={styles.consistencyDays}>
            {currentWeek.map((day) => {
              const logged = !day.isFuture && loggedDateSet.has(day.dateKey);

              return (
                <View
                  key={day.dateKey}
                  style={[styles.consistencyDay, day.isToday && styles.consistencyDayToday]}
                  accessible
                  accessibilityLabel={`${day.dateKey}${day.isToday ? ', today' : ''}, ${day.isFuture ? 'upcoming' : logged ? 'food logged' : 'no food logged'}`}
                >
                  <Text
                    style={[
                      styles.consistencyDayLabel,
                      day.isToday && styles.consistencyDayLabelToday,
                      day.isFuture && styles.consistencyDayLabelFuture,
                    ]}
                  >
                    {day.label}
                  </Text>
                  <Text
                    style={[
                      styles.consistencyDate,
                      day.isToday && styles.consistencyDayLabelToday,
                      day.isFuture && styles.consistencyDayLabelFuture,
                    ]}
                  >
                    {day.dayOfMonth}
                  </Text>
                  <View
                    style={[
                      styles.consistencyCircle,
                      logged && styles.consistencyCircleLogged,
                      day.isToday && styles.consistencyCircleToday,
                      day.isFuture && styles.consistencyCircleFuture,
                    ]}
                  >
                    {logged && (
                      <Ionicons
                        name="checkmark"
                        size={12}
                        color={colors.onAccent}
                      />
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        <AppCard tone="tonal">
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
              Today&apos;s Nutrition
            </Text>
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
                    colors.background
                  }
                  strokeWidth="10"
                />

                <Circle
                  cx="75"
                  cy="75"
                  r="61"
                  fill="none"
                  stroke={
                    isOverCalories
                      ? colors.warning
                      : colors.accent
                  }
                  strokeWidth="10"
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
                  styles.nutritionMacroItem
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
                    {totalProtein} / {proteinTarget} g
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
                  styles.nutritionMacroItem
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
                    {totalCarbs} / {carbTarget} g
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
                  styles.nutritionMacroItem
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
                    {totalFat} / {fatTarget} g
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
                {calorieStatusAmount.toLocaleString()} kcal{' '}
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

          {profileLoading && (
            <Text
              style={
                styles.secondaryText
              }
            >
              Loading nutrition
              targets...
            </Text>
          )}
          <AppCard style={styles.foodLogPanel}>
            <LogAccordion
              title="Today's food log"
              subtitle={`${foodEntries.length} ${foodEntries.length === 1 ? 'item' : 'items'} logged`}
              expanded={showFoodLog}
              onToggle={() => setShowFoodLog(previous => !previous)}
              renderContent={() => mealSections.map(meal => {
                const mealEntries = foodEntries.filter(entry => entry.meal === meal);
                const mealCalories = mealEntries.reduce((total, entry) => total + entry.calories, 0);
                return (
                  <AppCard key={meal} tone="plain" style={styles.mealLogCard}>
                    <View style={styles.logRecordHeader}>
                      <View style={styles.logRecordInfo}>
                        <Text style={styles.logRecordName}>{meal}</Text>
                        <Text style={styles.logRecordDetail}>
                          {mealEntries.length} {mealEntries.length === 1 ? 'item' : 'items'} logged
                        </Text>
                      </View>
                      <View style={styles.logRecordValue}>
                        <Text style={styles.logRecordTag}>{mealCalories} kcal</Text>
                      </View>
                    </View>
                    {mealEntries.map(entry => (
                      <View key={entry.id} style={styles.logEntry}>
                        <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${entry.name}`}
                          onPress={() => router.push({ pathname: '/food/add', params: { id: entry.id } })}
                          style={styles.logRecordHeader}>
                          <View style={styles.logRecordInfo}>
                            <Text style={styles.logEntryName}>{entry.name}</Text>
                            <Text style={styles.logRecordDetail}>{entry.serving || 'Serving not specified'}</Text>
                          </View>
                          <Text style={styles.logRecordTag}>{entry.calories} kcal</Text>
                        </Pressable>
                        <Text style={styles.logRecordDetail}>P {entry.protein}g · C {entry.carbs}g · F {entry.fat}g</Text>
                        <View style={styles.logEntryActions}>
                          <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${entry.name}`}
                            onPress={() => router.push({ pathname: '/food/add', params: { id: entry.id } })}
                            style={styles.logTextAction}>
                            <Text style={styles.logTextActionLabel}>Edit</Text>
                          </Pressable>
                          <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${entry.name}`}
                            onPress={() => deleteFoodEntry(entry.id)} style={styles.logDeleteAction}>
                            <Text style={styles.logDeleteLabel}>Delete</Text>
                          </Pressable>
                        </View>
                      </View>
                    ))}
                    <View style={styles.logRecordFooter}>
                      <View style={{ flex: 1 }} />
                      <Pressable accessibilityRole="button" accessibilityLabel={`Add food to ${meal}`}
                        onPress={() => router.push({ pathname: '/food/add', params: { meal } })}
                        style={styles.logTextAction}>
                        <Ionicons name="add" size={16} color={colors.primary} />
                        <Text style={styles.logTextActionLabel}>Add food</Text>
                      </Pressable>
                    </View>
                  </AppCard>
                );
              })}
            />
          </AppCard>
        </AppCard>

        <PlannerCard filter="meal" />

        <SectionNavigationCard label="Recipes" icon="restaurant-outline" onPress={handleViewRecipes} />

        <AppCard tone="tonal">
          <LogAccordion
            title="Recently logged recipes"
            subtitle={recentRecipesLoading || recipesLoading || curatedLoading
              ? 'Loading recipes...'
              : `${recentRecipes.length} ${recentRecipes.length === 1 ? 'recipe' : 'recipes'}`}
            expanded={showRecentRecipes}
            onToggle={() => setShowRecentRecipes(previous => !previous)}
            renderContent={() => recentRecipesLoading || recipesLoading || curatedLoading ? (
              <View style={styles.recipeLoading}>
                <ActivityIndicator color={colors.primary} accessibilityLabel="Loading recent recipes" />
              </View>
            ) : recentRecipes.length === 0 ? (
              <AppCard>
                <Text style={styles.emptyTitle}>No recent recipes</Text>
                <Text style={styles.secondaryText}>Recipes you log will appear here for quick access.</Text>
              </AppCard>
            ) : recentRecipes.map(({ recipe, source }) => {
              const perServing = calculatePerServing(recipe);
              return (
                <AppCard key={`${source}:${recipe.id}`}>
                  <View style={styles.logRecordHeader}>
                    <View style={styles.logRecordInfo}>
                      <Text style={styles.logRecordName}>{recipe.name}</Text>
                      <Text style={styles.logRecordDetail}>{recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'}</Text>
                    </View>
                    <Text style={[styles.logRecordTag, styles.recipeSourceTag]}>{source === 'apollo' ? 'Apollo recipe' : 'My recipe'}</Text>
                  </View>
                  <View style={styles.logStatRow}>
                    {([
                      ['Protein', perServing.protein],
                      ['Carbs', perServing.carbs],
                      ['Fat', perServing.fat],
                    ] as const).map(([label, value]) => (
                      <View key={label} style={styles.logStat}>
                        <Text style={styles.logStatValue}>{value}g</Text>
                        <Text style={styles.logStatLabel}>{label}</Text>
                      </View>
                    ))}
                  </View>
                  <View style={styles.logRecordFooter}>
                    <Text style={styles.logFooterCopy}>{perServing.calories} kcal / serving</Text>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Log ${recipe.name} again`}
                      onPress={() => openLogRecipe(recipe)} style={({ pressed }) => [styles.logTextAction, pressed && styles.pressed]}>
                      <Text style={styles.logTextActionLabel}>Log again</Text>
                    </Pressable>
                  </View>
                </AppCard>
              );
            })}
          />
        </AppCard>
      </ScrollView>

      <Modal
        visible={
          Boolean(
            selectedRecipe
          )
        }
        transparent
        animationType="fade"
        onRequestClose={
          closeLogRecipe
        }
      >
        <View
          style={
            styles.modalBackdrop
          }
        >
          <View
            style={
              styles.modalCard
            }
          >
            <Text
              style={
                styles.modalEyebrow
              }
            >
              LOG RECIPE
            </Text>

            <Text
              style={
                styles.modalTitle
              }
            >
              {
                selectedRecipe?.name
              }
            </Text>

            <Text
              style={
                styles.modalSubtitle
              }
            >
              Choose how much you ate,
              then select a meal.
            </Text>

            <View
              style={
                styles.recipeLogSection
              }
            >
              <Text
                style={
                  styles.label
                }
              >
                SERVINGS EATEN
              </Text>

              <TextInput
                style={
                  styles.recipeServingInput
                }
                value={
                  recipeServings
                }
                onChangeText={
                  setRecipeServings
                }
                keyboardType="decimal-pad"
                placeholder="1"
                placeholderTextColor={
                  colors.textSecondary
                }
              />
            </View>

            <View
              style={
                styles.recipePreview
              }
            >
              <Text
                style={
                  styles.recipePreviewLabel
                }
              >
                LOGGED NUTRITION
              </Text>

              <Text
                style={
                  styles.recipePreviewCalories
                }
              >
                {
                  scaledRecipeNutrition.calories
                }{' '}
                kcal
              </Text>

              <Text
                style={
                  styles.recipePreviewMacros
                }
              >
                P{' '}
                {
                  scaledRecipeNutrition.protein
                }
                g · C{' '}
                {
                  scaledRecipeNutrition.carbs
                }
                g · F{' '}
                {
                  scaledRecipeNutrition.fat
                }
                g
              </Text>
            </View>

            {recipeLogError ? (
              <View
                style={
                  styles.errorBox
                }
              >
                <Text
                  style={
                    styles.errorText
                  }
                >
                  {
                    recipeLogError
                  }
                </Text>
              </View>
            ) : null}

            <Text
              style={
                styles.mealPickerLabel
              }
            >
              ADD TO
            </Text>

            <View
              style={
                styles.mealPicker
              }
            >
              {mealSections.map(
                (meal) => (
                  <Pressable
                    key={meal}
                    style={({
                      pressed,
                    }) => [
                      styles.mealChoiceButton,

                      pressed &&
                        !loggingRecipe &&
                        validRecipeServingMultiplier &&
                        styles.pressed,

                      (!validRecipeServingMultiplier ||
                        loggingRecipe) &&
                        styles.disabled,
                    ]}
                    onPress={() =>
                      handleLogRecipe(
                        meal
                      )
                    }
                    disabled={
                      !validRecipeServingMultiplier ||
                      loggingRecipe
                    }
                  >
                    <Text
                      style={
                        styles.mealChoiceButtonText
                      }
                    >
                      {loggingRecipe
                        ? 'Saving...'
                        : meal}
                    </Text>
                  </Pressable>
                )
              )}
            </View>

            <Pressable
              style={
                styles.cancelButton
              }
              onPress={
                closeLogRecipe
              }
              disabled={
                loggingRecipe
              }
            >
              <Text
                style={
                  styles.cancelButtonText
                }
              >
                Cancel
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

    </>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: {
      flex: 1,

      backgroundColor:
        colors.background,
    },

    container: {
      padding: spacing.md,

      paddingBottom: 180,

      gap: spacing.md,
    },

    foodLogPanel: { borderRadius: 12, padding: 12 },
    mealLogCard: { padding: 12, borderRadius: 12 },
    logRecordHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.sm },
    logRecordInfo: { flex: 1, minWidth: 0 },
    logRecordName: { color: colors.text, fontSize: fontSize.subtitle, fontWeight: '700' },
    logRecordDetail: { color: colors.textSecondary, fontSize: fontSize.small, marginTop: spacing.xs },
    recipeSourceTag: { maxWidth: '43%', textTransform: 'uppercase', letterSpacing: 0.5 },
    logRecordValue: { alignItems: 'flex-end', flexShrink: 1 },
    logRecordTag: { color: colors.primary, fontSize: fontSize.small, fontWeight: '700', textAlign: 'right', flexShrink: 1 },
    logEntry: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: spacing.sm, gap: spacing.xs },
    logEntryName: { color: colors.text, fontSize: fontSize.body, fontWeight: '600' },
    logEntryActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.sm },
    logStatRow: { flexDirection: 'row', gap: spacing.sm },
    logStat: { flex: 1, minWidth: 0, backgroundColor: colors.surfaceSecondary, borderRadius: 10, paddingVertical: spacing.md, paddingHorizontal: spacing.sm, alignItems: 'center' },
    logStatValue: { color: colors.text, fontSize: fontSize.subtitle, fontWeight: '700', textAlign: 'center' },
    logStatLabel: { color: colors.textSecondary, fontSize: 10, marginTop: spacing.xs, textAlign: 'center' },
    logRecordFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
    logFooterCopy: { flex: 1, minWidth: 0, color: colors.textSecondary, fontSize: fontSize.small, fontWeight: '600' },
    logTextAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm, gap: 4 },
    logTextActionLabel: { color: colors.primary, fontSize: fontSize.small, fontWeight: '700' },
    logDeleteAction: { minHeight: 44, borderRadius: 10, borderWidth: 1, borderColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md },
    logDeleteLabel: { color: colors.danger, fontSize: fontSize.small, fontWeight: '700' },

    cardTitle: {
      color: colors.text,

      fontSize:
        fontSize.title,

      fontWeight: '600',
    },

    recipeLoading: { paddingVertical: spacing.lg, alignItems: 'center' },

    recipeDescription: {
      color:
        colors.textSecondary,

      fontSize:
        fontSize.small,

      lineHeight: 18,
    },




    editRecipeButton: {
      borderColor:
        colors.primary,

      borderWidth: 1,

      borderRadius: 9,

      paddingVertical:
        spacing.sm,

      paddingHorizontal:
        spacing.md,
    },

    editRecipeButtonText: {
      color:
        colors.primary,

      fontSize:
        fontSize.small,

      fontWeight: '700',
    },

    deleteRecipeButton: {
      borderColor:
        colors.danger,

      borderWidth: 1,

      borderRadius: 9,

      paddingVertical:
        spacing.sm,

      paddingHorizontal:
        spacing.md,
    },

    deleteRecipeButtonText: {
      color: colors.danger,

      fontSize:
        fontSize.small,

      fontWeight: '700',
    },

    moreRecipesButton: {
      borderTopColor:
        colors.border,

      borderTopWidth: 1,

      marginTop:
        spacing.md,

      paddingTop:
        spacing.md,

      alignItems: 'center',
    },

    moreRecipesButtonText: {
      color:
        colors.primary,

      fontSize:
        fontSize.small,

      fontWeight: '700',
    },

    apolloHeader: {
      flexDirection: 'row',

      justifyContent:
        'space-between',

      alignItems: 'center',

      gap: spacing.md,
    },

    apolloHeaderText: {
      flex: 1,

      gap: spacing.xs,
    },

    apolloTitleRow: {
      flexDirection: 'row',

      alignItems: 'center',

      gap: spacing.sm,
    },

    apolloIcon: {
      width: 28,

      height: 28,

      borderRadius: 14,

      alignItems: 'center',

      justifyContent:
        'center',

      backgroundColor:
        colors.surfaceSecondary,

      borderColor:
        colors.primary,

      borderWidth: 1,
    },

    apolloIconText: {
      color:
        colors.primary,

      fontSize: 16,

      fontWeight: '800',
    },

    viewApolloButton: {
      borderColor:
        colors.primary,

      borderWidth: 1,

      paddingHorizontal:
        spacing.sm,

      paddingVertical:
        spacing.sm,

      borderRadius: 10,
    },

    viewApolloButtonText: {
      color:
        colors.primary,

      fontSize:
        fontSize.small,

      fontWeight: '700',
    },

    apolloRecipeCard: {
      borderTopColor:
        colors.border,

      borderTopWidth: 1,

      paddingTop:
        spacing.md,

      marginTop:
        spacing.sm,

      gap: spacing.sm,
    },

    apolloBadgeRow: {
      flexDirection: 'row',

      flexWrap: 'wrap',

      alignItems: 'center',

      gap: spacing.xs,
    },

    apolloBadge: {
      borderColor:
        colors.primary,

      borderWidth: 1,

      borderRadius: 6,

      paddingHorizontal: 7,
            paddingVertical: 3,

      backgroundColor:
        'rgba(74, 222, 128, 0.10)',
    },

    apolloBadgeText: {
      color:
        colors.primary,

      fontSize: 9,

      fontWeight: '800',

      letterSpacing: 0.8,
    },

    apolloCategoryBadge: {
      borderColor:
        colors.border,

      borderWidth: 1,

      borderRadius: 6,

      paddingHorizontal: 7,

      paddingVertical: 3,

      backgroundColor:
        colors.surfaceSecondary,
    },

    apolloCategoryText: {
      color:
        colors.textSecondary,

      fontSize: 9,

      fontWeight: '700',

      textTransform:
        'uppercase',
    },

    featuredBadge: {
      borderColor:
        colors.border,

      borderWidth: 1,

      borderRadius: 6,

      paddingHorizontal: 7,

      paddingVertical: 3,

      backgroundColor:
        colors.surfaceSecondary,
    },

    featuredBadgeText: {
      color:
        colors.primary,

      fontSize: 9,

      fontWeight: '800',
    },

    apolloLogButton: {
      backgroundColor:
        colors.primary,

      borderRadius: 9,

      paddingVertical:
        spacing.sm,

      paddingHorizontal:
        spacing.md,

      alignItems: 'center',

      marginTop:
        spacing.xs,
    },

    apolloLogButtonText: {
      color:
        colors.background,

      fontSize:
        fontSize.small,

      fontWeight: '800',
    },

    browseApolloButton: {
      borderTopColor:
        colors.border,

      borderTopWidth: 1,

      marginTop:
        spacing.md,

      paddingTop:
        spacing.md,

      paddingBottom:
        spacing.xs,

      alignItems: 'center',
    },

    browseApolloButtonText: {
      color:
        colors.primary,

      fontSize:
        fontSize.small,

      fontWeight: '700',
    },

    recipeLogSection: {
      gap: spacing.xs,
    },

    recipeServingInput: {
      minHeight: 48,

      backgroundColor:
        colors.surfaceSecondary,

      borderColor:
        colors.border,

      borderWidth: 1,

      borderRadius: 10,

      paddingHorizontal:
        spacing.md,

      color: colors.text,

      fontSize:
        fontSize.body,
    },

    recipePreview: {
      backgroundColor:
        colors.surfaceSecondary,

      borderColor:
        colors.border,

      borderWidth: 1,

      borderRadius: 12,

      padding: spacing.md,

      gap: spacing.xs,
    },

    recipePreviewLabel: {
      color:
        colors.textSecondary,

      fontSize:
        fontSize.small,

      fontWeight: '700',

      letterSpacing: 1,
    },

    recipePreviewCalories: {
      color: colors.text,

      fontSize:
        fontSize.title,

      fontWeight: '700',
    },

    recipePreviewMacros: {
      color:
        colors.textSecondary,

      fontSize:
        fontSize.small,
    },

    mealPickerLabel: {
      color:
        colors.textSecondary,

      fontSize:
        fontSize.small,

      fontWeight: '700',

      letterSpacing: 1,
    },

    mealPicker: {
      flexDirection: 'row',

      flexWrap: 'wrap',

      gap: spacing.sm,
    },

    mealChoiceButton: {
      width: '48%',

      minHeight: 46,

      backgroundColor:
        colors.primary,

      borderRadius: 10,

      alignItems: 'center',

      justifyContent:
        'center',

      paddingHorizontal:
        spacing.sm,
    },

    mealChoiceButtonText: {
      color:
        colors.background,

      fontSize:
        fontSize.small,

      fontWeight: '800',
    },

    cardHeader: {
      flexDirection: 'row',

      justifyContent:
        'space-between',

      alignItems: 'center',

      gap: spacing.md,
    },






    nutritionDashboard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingTop: 0,
    },

    consistencyStrip: {
      paddingHorizontal: 4,
      marginBottom: 2,
    },

    consistencyDays: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent:
        'space-between',
    },

    consistencyDay: {
      flex: 1,
      alignItems: 'center',
      gap: 4,
      paddingVertical: 7,
      borderRadius: 10,
      minWidth: 0,
    },

    consistencyDayToday: { backgroundColor: colors.accentSurface },
    consistencyCircle: {
      width: 18,
      height: 18,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor:
        colors.border,
      backgroundColor:
        'transparent',
    },

    consistencyCircleLogged: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },

    consistencyCircleToday: {
      borderWidth: 1,
      borderColor: colors.accent,
    },

    consistencyCircleFuture: {
      opacity: 0.3,
    },

    consistencyDayLabel: {
      color:
        colors.textSecondary,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.35,
    },

    consistencyDate: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
    },

    consistencyDayLabelToday: {
      color: colors.text,
      fontWeight: '700',
    },

    consistencyDayLabelFuture: {
      opacity: 0.4,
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
      fontSize: 11,
      fontWeight: '600',
      marginTop: 1,
    },

    calorieRingUnit: {
      color:
        colors.textSecondary,
      fontSize: 10,
      fontWeight: '600',
      marginTop: 1,
    },

    macroPanel: {
      flex: 1,
      gap: 10,
    },

    nutritionMacroItem: {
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
      fontSize: 13,
      fontWeight: '600',
    },

    macroNumbers: {
      color:
        colors.textSecondary,
      fontSize: 11,
      fontWeight: '600',
    },

    macroTrack: {
      height: 6,
      borderRadius: 3,
      backgroundColor:
        colors.background,
      overflow: 'hidden',
    },

    macroFill: {
      height: '100%',
      borderRadius: 3,
      backgroundColor: colors.accent,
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

    label: {
      color:
        colors.textSecondary,

      fontSize:
        fontSize.small,

      fontWeight: '600',

      letterSpacing: 1,
    },

    calorieRow: {
      flexDirection: 'row',

      alignItems: 'baseline',

      marginTop:
        spacing.xs,
    },

    calorieValue: {
      color: colors.text,

      fontSize: 36,

      fontWeight: '700',
    },

    calorieTarget: {
      color:
        colors.textSecondary,

      fontSize:
        fontSize.body,
    },

    progressTrack: {
      height: 8,

      backgroundColor:
        colors.surfaceSecondary,

      borderRadius: 100,

      marginTop:
        spacing.sm,

      overflow: 'hidden',
    },

    progressFill: {
      height: '100%',

      backgroundColor:
        colors.primary,
    },

    macroRow: {
      flexDirection: 'row',

      gap: spacing.md,
    },

    macroItem: {
      flex: 1,
    },

    macroValue: {
      color: colors.text,

      fontSize:
        fontSize.title,

      fontWeight: '700',

      marginTop:
        spacing.xs,
    },

    macroTarget: {
      color:
        colors.textSecondary,

      fontSize:
        fontSize.small,
    },

    emptyTitle: {
      color: colors.text,

      fontSize:
        fontSize.subtitle,

      fontWeight: '600',
    },

    secondaryText: {
      color:
        colors.textSecondary,

      fontSize:
        fontSize.body,
    },












    pressed: {
      opacity: 0.75,
    },

    disabled: {
      opacity: 0.5,
    },

    modalBackdrop: {
      flex: 1,

      backgroundColor:
        'rgba(0, 0, 0, 0.75)',

      justifyContent:
        'center',

      alignItems: 'center',

      padding: spacing.lg,
    },

    modalCard: {
      width: '100%',

      maxWidth: 440,

      maxHeight: '80%',

      backgroundColor:
        colors.surface,

      borderColor:
        colors.border,

      borderWidth: 1,

      borderRadius: 16,

      padding: spacing.lg,

      gap: spacing.md,
    },

    modalEyebrow: {
      color: colors.primary,

      fontSize:
        fontSize.small,

      fontWeight: '700',

      letterSpacing: 1,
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
    },

    loadingRow: {
      flexDirection: 'row',

      alignItems: 'center',

      gap: spacing.sm,

      paddingVertical:
        spacing.md,
    },












    emptyHistory: {
      paddingVertical:
        spacing.lg,

      gap: spacing.sm,

      alignItems: 'center',
    },

    emptyHistoryTitle: {
      color: colors.text,

      fontSize:
        fontSize.subtitle,

      fontWeight: '600',

      textAlign: 'center',
    },

    errorBox: {
      backgroundColor:
        colors.surfaceSecondary,

      borderColor:
        colors.danger,

      borderWidth: 1,

      borderRadius: 12,

      padding: spacing.md,
    },

    errorText: {
      color: colors.danger,

      fontSize:
        fontSize.body,

      fontWeight: '600',
    },

    cancelButton: {
      alignItems: 'center',

      paddingVertical:
        spacing.sm,
    },

    cancelButtonText: {
      color:
        colors.textSecondary,

      fontSize:
        fontSize.body,

      fontWeight: '600',
    },
    });
}
