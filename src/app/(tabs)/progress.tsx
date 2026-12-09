import { useMemo, useState } from 'react';



import {
  ActivityIndicator,

  Alert,

  Platform,

  Pressable,

  ScrollView,

  StyleSheet,

  Text,

  TextInput,

  View,
} from 'react-native';



import { useSafeAreaInsets } from 'react-native-safe-area-context';



import AppCard from '../../components/AppCard';

import WeightTrendChart from '../../components/WeightTrendChart';
import { useDailySteps } from '../../hooks/useDailySteps';

import WorkoutActivityChart from '../../components/WorkoutActivityChart';



import {
  borderRadius,
  fontSize,

  spacing,
  type ThemeColors,
} from '../../constants/theme';



import { useAppearance } from '../../context/AppearanceContext';
import { useProfile } from '../../context/ProfileContext';



import {
  WeightEntry,

  useProgress,
} from '../../context/ProgressContext';



import { useWorkout } from '../../context/WorkoutContext';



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



function isValidDateString(value: string) {

  const match = value.match(

    /^(\d{4})-(\d{2})-(\d{2})$/

  );



  if (!match) {

    return false;

  }



  const year = Number(match[1]);

  const month = Number(match[2]);

  const day = Number(match[3]);



  const parsedDate = new Date(

    year,

    month - 1,

    day

  );



  return (

    parsedDate.getFullYear() === year &&

    parsedDate.getMonth() === month - 1 &&

    parsedDate.getDate() === day

  );

}



function parseLocalDate(dateString: string) {

  const [year, month, day] = dateString

    .split('-')

    .map(Number);



  return new Date(

    year,

    month - 1,

    day

  );

}



function getDaysBetween(

  earlierDate: string,

  laterDate: string

) {

  const earlier =

    parseLocalDate(earlierDate);



  const later =

    parseLocalDate(laterDate);



  const millisecondsPerDay =

    1000 * 60 * 60 * 24;



  return Math.round(

    (later.getTime() -

      earlier.getTime()) /

      millisecondsPerDay

  );

}



function getStartOfWeekDateString() {

  const today = new Date();



  const dayOfWeek =

    today.getDay();



  const daysSinceMonday =

    dayOfWeek === 0

      ? 6

      : dayOfWeek - 1;



  const startOfWeek =

    new Date(today);



  startOfWeek.setDate(

    today.getDate() -

      daysSinceMonday

  );



  return getLocalDateString(

    startOfWeek

  );

}



function getDateDaysAgo(

  daysAgo: number

) {

  const date = new Date();



  date.setHours(

    0,

    0,

    0,

    0

  );



  date.setDate(

    date.getDate() -

      daysAgo

  );



  return getLocalDateString(

    date

  );

}



function getEntryForPeriod(

  entries: WeightEntry[],

  daysAgo: number

) {

  if (entries.length < 2) {

    return null;

  }



  const cutoff =

    getDateDaysAgo(daysAgo);



  const entriesAtOrBeforeCutoff =

    entries.filter(

      (entry) =>

        entry.loggedDate <= cutoff

    );



  if (

    entriesAtOrBeforeCutoff.length >

    0

  ) {

    return entriesAtOrBeforeCutoff[0];

  }



  const oldestEntry =

    entries[

      entries.length - 1

    ];



  if (!oldestEntry) {

    return null;

  }



  const currentEntry =

    entries[0];



  if (!currentEntry) {

    return null;

  }



  const availableDays =

    getDaysBetween(

      oldestEntry.loggedDate,

      currentEntry.loggedDate

    );



  if (

    availableDays >=

    daysAgo * 0.75

  ) {

    return oldestEntry;

  }



  return null;

}



function formatSignedWeight(

  value: number

) {

  if (

    Math.abs(value) < 0.05

  ) {

    return '0.0 lbs';

  }



  const sign =

    value > 0 ? '+' : '';



  return `${sign}${value.toFixed(

    1

  )} lbs`;

}



function formatRate(

  value: number

) {

  if (

    Math.abs(value) < 0.05

  ) {

    return '0.0 lbs/wk';

  }



  const sign =

    value > 0 ? '+' : '';



  return `${sign}${value.toFixed(

    1

  )} lbs/wk`;

}



function getGoalEtaText(

  weeksRemaining: number | null

) {

  if (

    weeksRemaining === null ||

    !Number.isFinite(

      weeksRemaining

    ) ||

    weeksRemaining <= 0

  ) {

    return '—';

  }



  if (weeksRemaining < 1) {

    return '< 1 week';

  }



  if (weeksRemaining > 104) {

    return '2+ years';

  }



  if (weeksRemaining < 8) {

    const roundedWeeks =

      Math.ceil(

        weeksRemaining

      );



    return `${roundedWeeks} ${

      roundedWeeks === 1

        ? 'week'

        : 'weeks'

    }`;

  }



  const months =

    weeksRemaining / 4.345;



  if (months < 24) {

    return `~${months.toFixed(

      1

    )} months`;

  }



  const years =

    months / 12;



  return `~${years.toFixed(

    1

  )} years`;

}



export default function ProgressScreen() {
  const { colors } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const insets = useSafeAreaInsets();
  const { steps: dailySteps, history: stepHistory, goal: stepGoal, status: stepStatus, loading: stepsLoading, connect: connectSteps, refresh: refreshSteps } = useDailySteps();

  const {

    weightEntries,

    loading,

    currentWeight,

    addWeightEntry,

    updateWeightEntry,

    deleteWeightEntry,

  } = useProgress();



  const {

    profile,

    loading: profileLoading,

  } = useProfile();



  const {

    workoutHistory,

    historyLoading,

  } = useWorkout();



  const today =

    getLocalDateString(

      new Date()

    );



  const [

    weight,

    setWeight,

  ] = useState('');



  const [

    weightDate,

    setWeightDate,

  ] = useState(today);



  const [

    saving,

    setSaving,

  ] = useState(false);



  const [

    editingEntryId,

    setEditingEntryId,

  ] = useState<

    string | null

  >(null);



  const [

    editWeight,

    setEditWeight,

  ] = useState('');



  const [

    editDate,

    setEditDate,

  ] = useState('');



  const [

    updating,

    setUpdating,

  ] = useState(false);



  const [

    deletingEntryId,

    setDeletingEntryId,

  ] = useState<

    string | null

  >(null);



  const analytics =

    useMemo(() => {

      const newestEntry =

        weightEntries[0] ??

        null;



      const oldestEntry =

        weightEntries[

          weightEntries.length - 1

        ] ?? null;



      const startingWeight =

        oldestEntry?.weight ??

        null;



      const latestWeight =

        newestEntry?.weight ??

        null;



      const goalWeight =

        profile?.goalWeight ??

        null;



      const sevenDayEntry =

        getEntryForPeriod(

          weightEntries,

          7

        );



      const thirtyDayEntry =

        getEntryForPeriod(

          weightEntries,

          30

        );



      const sevenDayChange =

        latestWeight !== null &&

        sevenDayEntry

          ? latestWeight -

            sevenDayEntry.weight

          : null;



      const thirtyDayChange =

        latestWeight !== null &&

        thirtyDayEntry

          ? latestWeight -

            thirtyDayEntry.weight

          : null;



      let rateStartEntry:

        | WeightEntry

        | null = null;



      if (

        newestEntry &&

        weightEntries.length >= 2

      ) {

        const thirtyDaysAgo =

          getDateDaysAgo(30);



        const withinThirtyDays =

          weightEntries.filter(

            (entry) =>

              entry.loggedDate >=

              thirtyDaysAgo

          );



        const candidate =

          withinThirtyDays[

            withinThirtyDays.length -

              1

          ];



        if (candidate) {

          const candidateDays =

            getDaysBetween(

              candidate.loggedDate,

              newestEntry.loggedDate

            );



          if (

            candidateDays >= 7

          ) {

            rateStartEntry =

              candidate;

          }

        }



        if (

          !rateStartEntry &&

          oldestEntry

        ) {

          const totalDays =

            getDaysBetween(

              oldestEntry.loggedDate,

              newestEntry.loggedDate

            );



          if (totalDays >= 7) {

            rateStartEntry =

              oldestEntry;

          }

        }

      }



      let weeklyRate:

        | number

        | null = null;



      let rateDays = 0;



      if (

        newestEntry &&

        rateStartEntry

      ) {

        rateDays =

          getDaysBetween(

            rateStartEntry.loggedDate,

            newestEntry.loggedDate

          );



        if (rateDays >= 7) {

          const change =

            newestEntry.weight -

            rateStartEntry.weight;



          weeklyRate =

            change /

            (rateDays / 7);

        }

      }



      const isWeightLossGoal =

        startingWeight !== null &&

        goalWeight !== null &&

        goalWeight <

          startingWeight;



      const isWeightGainGoal =

        startingWeight !== null &&

        goalWeight !== null &&

        goalWeight >

          startingWeight;



      let goalProgress = 0;



      let netGoalChange:

        | number

        | null = null;



      let weightRemaining:

        | number

        | null = null;



      let movingTowardGoal:

        | boolean

        | null = null;



      if (

        startingWeight !== null &&

        latestWeight !== null &&

        goalWeight !== null

      ) {

        const totalGoalDistance =

          goalWeight -

          startingWeight;



        const currentDistance =

          latestWeight -

          startingWeight;



        if (

          totalGoalDistance !== 0

        ) {

          goalProgress =

            (currentDistance /

              totalGoalDistance) *

            100;

        } else {

          goalProgress = 100;

        }



        goalProgress =

          Math.max(

            0,

            Math.min(

              100,

              goalProgress

            )

          );



        netGoalChange =

          latestWeight -

          startingWeight;



        weightRemaining =

          Math.abs(

            latestWeight -

              goalWeight

          );



        if (isWeightLossGoal) {

          movingTowardGoal =

            latestWeight <=

            startingWeight;

        } else if (

          isWeightGainGoal

        ) {

          movingTowardGoal =

            latestWeight >=

            startingWeight;

        } else {

          movingTowardGoal =

            true;

        }

      }



      let goalEtaWeeks:

        | number

        | null = null;



      if (

        latestWeight !== null &&

        goalWeight !== null &&

        weeklyRate !== null &&

        Math.abs(weeklyRate) >=

          0.05

      ) {

        const remaining =

          goalWeight -

          latestWeight;



        const rateMovingTowardGoal =

          (remaining < 0 &&

            weeklyRate < 0) ||

          (remaining > 0 &&

            weeklyRate > 0);



        if (

          rateMovingTowardGoal

        ) {

          goalEtaWeeks =

            Math.abs(

              remaining /

                weeklyRate

            );

        }

      }



      let trendStatus =

        'Need More Data';



      let trendDescription =

        'Log weight over at least 7 days to calculate your recent trend.';



      if (

        latestWeight !== null &&

        goalWeight !== null &&

        Math.abs(

          latestWeight -

            goalWeight

        ) < 0.1

      ) {

        trendStatus =

          'Goal Reached';



        trendDescription =

          'Your latest weight is at your goal.';

      } else if (

        weeklyRate !== null &&

        goalWeight !== null &&

        latestWeight !== null

      ) {

        const remaining =

          goalWeight -

          latestWeight;



        const rateTowardGoal =

          (remaining < 0 &&

            weeklyRate < 0) ||

          (remaining > 0 &&

            weeklyRate > 0);



        if (

          Math.abs(weeklyRate) <

          0.1

        ) {

          trendStatus =

            'Holding Steady';



          trendDescription =

            'Your recent weight trend is relatively stable.';

        } else if (

          rateTowardGoal

        ) {

          trendStatus =

            'On Track';



          trendDescription =

            `Your recent trend is moving toward your goal at ${Math.abs(

              weeklyRate

            ).toFixed(

              1

            )} lbs per week.`;

        } else {

          trendStatus =

            'Trending Away';



          trendDescription =

            'Your recent weight trend is moving away from your current goal.';

        }

      }



      return {

        startingWeight,

        latestWeight,

        goalWeight,

        sevenDayChange,

        thirtyDayChange,

        weeklyRate,

        rateDays,

        goalProgress,

        netGoalChange,

        weightRemaining,

        isWeightLossGoal,

        isWeightGainGoal,

        movingTowardGoal,

        goalEtaWeeks,

        trendStatus,

        trendDescription,

      };

    }, [

      weightEntries,

      profile?.goalWeight,

    ]);



  async function handleAddWeight() {

    const parsedWeight =

      Number(weight);



    if (

      !parsedWeight ||

      parsedWeight <= 0

    ) {

      Alert.alert(

        'Invalid Weight',

        'Enter a valid weight greater than zero.'

      );



      return;

    }



    if (

      !isValidDateString(

        weightDate

      )

    ) {

      Alert.alert(

        'Invalid Date',

        'Enter the date as YYYY-MM-DD.'

      );



      return;

    }



    if (

      weightDate > today

    ) {

      Alert.alert(

        'Invalid Date',

        'Weight entries cannot be logged for a future date.'

      );



      return;

    }



    setSaving(true);



    try {

      await addWeightEntry(

        parsedWeight,

        weightDate

      );



      setWeight('');



      setWeightDate(today);

    } finally {

      setSaving(false);

    }

  }



  function startEditing(

    entryId: string,

    entryWeight: number,

    loggedDate: string

  ) {

    setEditingEntryId(

      entryId

    );



    setEditWeight(

      String(entryWeight)

    );



    setEditDate(

      loggedDate

    );

  }



  function cancelEditing() {

    setEditingEntryId(

      null

    );



    setEditWeight('');



    setEditDate('');

  }



  async function handleUpdateWeight(

    entryId: string

  ) {

    const parsedWeight =

      Number(editWeight);



    if (

      !parsedWeight ||

      parsedWeight <= 0

    ) {

      Alert.alert(

        'Invalid Weight',

        'Enter a valid weight greater than zero.'

      );



      return;

    }



    if (

      !isValidDateString(

        editDate

      )

    ) {

      Alert.alert(

        'Invalid Date',

        'Enter the date as YYYY-MM-DD.'

      );



      return;

    }



    if (

      editDate > today

    ) {

      Alert.alert(

        'Invalid Date',

        'Weight entries cannot be logged for a future date.'

      );



      return;

    }



    setUpdating(true);



    try {

      await updateWeightEntry(

        entryId,

        parsedWeight,

        editDate

      );



      cancelEditing();

    } finally {

      setUpdating(false);

    }

  }



  async function performDelete(

    entryId: string

  ) {

    setDeletingEntryId(

      entryId

    );



    try {

      await deleteWeightEntry(

        entryId

      );



      if (

        editingEntryId ===

        entryId

      ) {

        cancelEditing();

      }

    } finally {

      setDeletingEntryId(

        null

      );

    }

  }



  function handleDeleteWeight(

    entryId: string

  ) {

    if (

      Platform.OS === 'web'

    ) {

      const confirmed =

        window.confirm(

          'Delete this weight entry?'

        );



      if (confirmed) {

        performDelete(

          entryId

        );

      }



      return;

    }



    Alert.alert(

      'Delete Weight Entry',

      'Are you sure you want to delete this weight entry?',

      [

        {

          text: 'Cancel',

          style: 'cancel',

        },

        {

          text: 'Delete',

          style: 'destructive',

          onPress: () =>

            performDelete(

              entryId

            ),

        },

      ]

    );

  }



  function formatDate(

    date: string

  ) {

    const parsedDate =

      new Date(

        `${date}T00:00:00`

      );



    return parsedDate.toLocaleDateString(

      undefined,

      {

        month: 'short',

        day: 'numeric',

        year: 'numeric',

      }

    );

  }



  const totalWorkouts =

    workoutHistory.length;



  const totalExercises =

    workoutHistory.reduce(

      (total, workout) =>

        total +

        workout.exerciseCount,

      0

    );



  const totalSets =

    workoutHistory.reduce(

      (total, workout) =>

        total +

        workout.setCount,

      0

    );



  const startOfWeek =

    getStartOfWeekDateString();



  const workoutsThisWeek =

    workoutHistory.filter(

      (workout) =>

        workout.workoutDate >=

          startOfWeek &&

        workout.workoutDate <=

          today

    ).length;



  const goalChangeLabel =

    analytics.netGoalChange ===

    null

      ? 'Change'

      : analytics.netGoalChange <

          -0.05

        ? 'lbs lost'

        : analytics.netGoalChange >

              0.05

          ? 'lbs gained'

          : 'lbs changed';



  const goalChangeValue =

    analytics.netGoalChange ===

    null

      ? '—'

      : Math.abs(

          analytics.netGoalChange

        ).toFixed(1);



  return (

    <ScrollView

      style={styles.screen}

      contentContainerStyle={[

        styles.content,

        {

          paddingTop:

            insets.top +

            spacing.md,

          paddingBottom:

            Math.max(

              insets.bottom,

              10

            ) + 100,

        },

      ]}

      keyboardShouldPersistTaps="handled"

    >

      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>AU</Text>
          </View>

          <View style={styles.brandCopy}>
            <Text style={styles.brandName}>APOLLO ULTRA</Text>
            <Text style={styles.brandTagline}>
              TRACK TODAY. BUILD TOMORROW.
            </Text>
          </View>
        </View>

        <View style={styles.progressHeading}>
          <Text style={styles.screenTitle}>Progress</Text>
          <Text style={styles.subtitle}>Track your results over time.</Text>
        </View>
      </View>

      <AppCard>
        <View style={styles.stepsHeader}>
          <Text style={styles.cardTitle}>Step Activity</Text>
          {stepStatus === 'connected' && (
            <Pressable onPress={() => void refreshSteps()} disabled={stepsLoading}>
              <Text style={styles.stepsAction}>REFRESH</Text>
            </Pressable>
          )}
        </View>
        {stepsLoading && <ActivityIndicator color={colors.primary} />}
        {stepStatus === 'connected' && dailySteps !== null ? (
          <>
            <Text style={styles.stepsCount}>{dailySteps.toLocaleString()} <Text style={styles.stepsMuted}>/ {stepGoal.toLocaleString()} steps today</Text></Text>
            <View style={styles.stepsTrack}>
              <View style={[styles.stepsFill, { width: `${Math.min(100, dailySteps / Math.max(1, stepGoal) * 100)}%` }]} />
            </View>
            <Text style={styles.stepsMuted}>Last 7 days</Text>
            <View style={styles.stepsChart}>
              {stepHistory.map((entry) => {
                const day = new Date(`${entry.date}T12:00:00`);
                return (
                  <View key={entry.date} style={styles.stepsDay}>
                    <Text style={styles.stepsDayValue}>{entry.steps === null ? '—' : entry.steps.toLocaleString()}</Text>
                    <View style={styles.stepsBarTrack}>
                      <View style={[styles.stepsBar, { height: `${entry.steps === null ? 0 : Math.min(100, entry.steps / Math.max(1, stepGoal) * 100)}%` }]} />
                    </View>
                    <Text style={styles.stepsDayLabel}>{day.toLocaleDateString(undefined, { weekday: 'short' })}</Text>
                  </View>
                );
              })}
            </View>
            <Text style={styles.stepsMuted}>
              {stepHistory.some((entry) => entry.steps !== null)
                ? `Average: ${Math.round(stepHistory.reduce((total, entry) => total + (entry.steps ?? 0), 0) / stepHistory.filter((entry) => entry.steps !== null).length).toLocaleString()} steps across available days`
                : 'No step history available yet.'}
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.stepsMuted}>{stepStatus === 'unsupported'
              ? 'Health data is unavailable on this platform or build.'
              : stepStatus === 'error'
                ? 'Unable to read steps. Check health permissions in device settings.'
                : 'Connect Apple Health or Health Connect to see step history.'}</Text>
            {stepStatus === 'disconnected' && (
              <Pressable onPress={() => void connectSteps()} style={styles.stepsConnect}>
                <Text style={styles.stepsConnectText}>CONNECT HEALTH</Text>
              </Pressable>
            )}
          </>
        )}
      </AppCard>

      <AppCard>

        <Text

          style={styles.cardLabel}

        >

          CURRENT WEIGHT

        </Text>



        {loading ? (

          <ActivityIndicator

            color={

              colors.primary

            }

          />

        ) : (

          <>

            <Text

              style={

                styles.currentWeight

              }

            >

              {currentWeight !==

              null

                ? `${currentWeight} lbs`

                : 'No weight logged'}

            </Text>



            {analytics.goalWeight !==

              null &&

            currentWeight !==

              null ? (

              <Text

                style={

                  styles.currentWeightSubtext

                }

              >

                {Math.abs(

                  currentWeight -

                    analytics.goalWeight

                ).toFixed(

                  1

                )}{' '}

                lbs from your{' '}

                {analytics.goalWeight}{' '}

                lb goal

              </Text>

            ) : null}

          </>

        )}

      </AppCard>



      <AppCard>

        <Text

          style={styles.cardTitle}

        >

          Goal Progress

        </Text>



        {loading ||

        profileLoading ? (

          <ActivityIndicator

            color={

              colors.primary

            }

          />

        ) : analytics.startingWeight ===

          null ? (

          <Text

            style={styles.emptyText}

          >

            Log your weight to begin

            tracking goal progress.

          </Text>

        ) : analytics.goalWeight ===

          null ? (

          <Text

            style={styles.emptyText}

          >

            Set a goal weight in your

            Profile to track

            progress.

          </Text>

        ) : (

          <>

            <View

              style={

                styles.goalWeightRow

              }

            >

              <View

                style={

                  styles.goalWeightColumn

                }

              >

                <Text

                  style={

                    styles.goalLabel

                  }

                >

                  START

                </Text>



                <Text

                  style={

                    styles.goalWeightValue

                  }

                >

                  {

                    analytics.startingWeight

                  }{' '}

                  lbs

                </Text>

              </View>



              <View

                style={

                  styles.goalWeightColumnCenter

                }

              >

                <Text

                  style={

                    styles.goalLabel

                  }

                >

                  CURRENT

                </Text>



                <Text

                  style={

                    styles.goalCurrentValue

                  }

                >

                  {

                    analytics.latestWeight

                  }{' '}

                  lbs

                </Text>

              </View>



              <View

                style={

                  styles.goalWeightColumnRight

                }

              >

                <Text

                  style={

                    styles.goalLabel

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

                    analytics.goalWeight

                  }{' '}

                  lbs

                </Text>

              </View>

            </View>



            <View

              style={

                styles.progressTrack

              }

            >

              <View

                style={[

                  styles.progressFill,

                  {

                    width: `${analytics.goalProgress}%`,

                  },

                ]}

              />

            </View>



            <Text

              style={

                styles.progressPercent

              }

            >

              {Math.round(

                analytics.goalProgress

              )}

              % toward goal

            </Text>



            <View

              style={

                styles.goalStatsRow

              }

            >

              <View

                style={

                  styles.goalStat

                }

              >

                <Text

                  style={

                    styles.goalStatValue

                  }

                >

                  {

                    goalChangeValue

                  }

                </Text>



                <Text

                  style={

                    styles.goalStatLabel

                  }

                >

                  {

                    goalChangeLabel

                  }

                </Text>

              </View>



              <View

                style={

                  styles.goalStatDivider

                }

              />



              <View

                style={

                  styles.goalStat

                }

              >

                <Text

                  style={

                    styles.goalStatValue

                  }

                >

                  {analytics.weightRemaining !==

                  null

                    ? analytics.weightRemaining.toFixed(

                        1

                      )

                    : '—'}

                </Text>



                <Text

                  style={

                    styles.goalStatLabel

                  }

                >

                  lbs remaining

                </Text>

              </View>

            </View>



            {analytics.movingTowardGoal ===

            false ? (

              <View

                style={

                  styles.goalWarning

                }

              >

                <Text

                  style={

                    styles.goalWarningText

                  }

                >

                  Your current weight

                  is farther from your

                  goal than your

                  starting weight.

                </Text>

              </View>

            ) : null}

          </>

        )}

      </AppCard>



      <AppCard>

        <View

          style={

            styles.insightHeader

          }

        >

          <View

            style={

              styles.insightHeaderText

            }

          >

            <Text

              style={

                styles.cardTitle

              }

            >

              Weight Insights

            </Text>



            <Text

              style={

                styles.insightSubtitle

              }

            >

              Recent changes and

              estimated progress.

            </Text>

          </View>



          <View
            style={[
              styles.trendBadge,
              analytics.trendStatus === 'Trending Away' &&
                styles.trendBadgeWarning,
            ]}
          >
            <Text
              style={[
                styles.trendBadgeText,
                analytics.trendStatus === 'Trending Away' &&
                  styles.trendBadgeWarningText,
              ]}
            >
              {analytics.trendStatus}
            </Text>
          </View>

        </View>



        {loading ? (

          <ActivityIndicator

            color={

              colors.primary

            }

          />

        ) : weightEntries.length ===

          0 ? (

          <Text

            style={styles.emptyText}

          >

            Log your first weight to

            begin generating

            insights.

          </Text>

        ) : (

          <>

            <View

              style={

                styles.insightGrid

              }

            >

              <View

                style={

                  styles.insightStat

                }

              >

                <Text

                  style={

                    styles.insightLabel

                  }

                >

                  7 DAY

                </Text>



                <Text

                  style={

                    styles.insightValue

                  }

                >

                  {analytics.sevenDayChange !==

                  null

                    ? formatSignedWeight(

                        analytics.sevenDayChange

                      )

                    : '—'}

                </Text>



                <Text

                  style={

                    styles.insightHelper

                  }

                >

                  Weight change

                </Text>

              </View>



              <View

                style={

                  styles.insightStat

                }

              >

                <Text

                  style={

                    styles.insightLabel

                  }

                >

                  30 DAY

                </Text>



                <Text

                  style={

                    styles.insightValue

                  }

                >

                  {analytics.thirtyDayChange !==

                  null

                    ? formatSignedWeight(

                        analytics.thirtyDayChange

                      )

                    : '—'}

                </Text>



                <Text

                  style={

                    styles.insightHelper

                  }

                >

                  Weight change

                </Text>

              </View>



              <View

                style={

                  styles.insightStat

                }

              >

                <Text

                  style={

                    styles.insightLabel

                  }

                >

                  WEEKLY RATE

                </Text>



                <Text

                  style={

                    styles.insightValue

                  }

                >

                  {analytics.weeklyRate !==

                  null

                    ? formatRate(

                        analytics.weeklyRate

                      )

                    : '—'}

                </Text>



                <Text

                  style={

                    styles.insightHelper

                  }

                >

                  {analytics.weeklyRate !==

                  null

                    ? `Based on ${analytics.rateDays} days`

                    : 'Requires 7+ days'}

                </Text>

              </View>



              <View

                style={

                  styles.insightStat

                }

              >

                <Text

                  style={

                    styles.insightLabel

                  }

                >

                  GOAL ETA

                </Text>



                <Text

                  style={

                    styles.insightValue

                  }

                >

                  {getGoalEtaText(

                    analytics.goalEtaWeeks

                  )}

                </Text>



                <Text

                  style={

                    styles.insightHelper

                  }

                >

                  At recent pace

                </Text>

              </View>

            </View>



            <View

              style={

                styles.trendSummary

              }

            >

              <Text

                style={

                  styles.trendSummaryTitle

                }

              >

                {

                  analytics.trendStatus

                }

              </Text>



              <Text

                style={

                  styles.trendSummaryText

                }

              >

                {

                  analytics.trendDescription

                }

              </Text>

            </View>



            <Text

              style={

                styles.estimateDisclaimer

              }

            >

              Trends and goal ETA are

              estimates based on your

              logged weigh-ins and may

              change as new data is

              added.

            </Text>

          </>

        )}

      </AppCard>



      <AppCard>

        <Text

          style={styles.cardTitle}

        >

          Weight Trend

        </Text>



        <WeightTrendChart

          entries={weightEntries}

        />

      </AppCard>



      <AppCard>

        <Text

          style={styles.cardTitle}

        >

          Workout Progress

        </Text>



        {historyLoading ? (

          <ActivityIndicator

            color={

              colors.primary

            }

          />

        ) : (

          <>

            <View

              style={

                styles.workoutStatsGrid

              }

            >

              <View

                style={

                  styles.workoutStat

                }

              >

                <Text

                  style={

                    styles.workoutStatValue

                  }

                >

                  {

                    totalWorkouts

                  }

                </Text>



                <Text

                  style={

                    styles.workoutStatLabel

                  }

                >

                  Workouts Completed

                </Text>

              </View>



              <View

                style={

                  styles.workoutStat

                }

              >

                <Text

                  style={

                    styles.workoutStatValue

                  }

                >

                  {

                    workoutsThisWeek

                  }

                </Text>



                <Text

                  style={

                    styles.workoutStatLabel

                  }

                >

                  This Week

                </Text>

              </View>



              <View

                style={

                  styles.workoutStat

                }

              >

                <Text

                  style={

                    styles.workoutStatValue

                  }

                >

                  {

                    totalExercises

                  }

                </Text>



                <Text

                  style={

                    styles.workoutStatLabel

                  }

                >

                  Total Exercises

                </Text>

              </View>



              <View

                style={

                  styles.workoutStat

                }

              >

                <Text

                  style={

                    styles.workoutStatValue

                  }

                >

                  {

                    totalSets

                  }

                </Text>



                <Text

                  style={

                    styles.workoutStatLabel

                  }

                >

                  Total Sets

                </Text>

              </View>

            </View>



            <View

              style={

                styles.workoutChartSection

              }

            >

              <WorkoutActivityChart

                workouts={

                  workoutHistory

                }

              />

            </View>

          </>

        )}

      </AppCard>



      <AppCard>

        <Text

          style={styles.cardTitle}

        >

          Log Weight

        </Text>



        <View

          style={styles.formGroup}

        >

          <Text

            style={

              styles.inputLabel

            }

          >

            WEIGHT

          </Text>



          <View

            style={

              styles.inputRow

            }

          >

            <TextInput

              value={weight}

              onChangeText={

                setWeight

              }

              placeholder="245"

              placeholderTextColor={

                colors.textSecondary

              }

              keyboardType="decimal-pad"

              style={

                styles.input

              }

            />



            <Text

              style={styles.unit}

            >

              lbs

            </Text>

          </View>

        </View>



        <View

          style={styles.formGroup}

        >

          <Text

            style={

              styles.inputLabel

            }

          >

            DATE

          </Text>



          <TextInput

            value={weightDate}

            onChangeText={

              setWeightDate

            }

            placeholder="YYYY-MM-DD"

            placeholderTextColor={

              colors.textSecondary

            }

            autoCapitalize="none"

            autoCorrect={false}

            maxLength={10}

            style={

              styles.dateInput

            }

          />



          <Text

            style={

              styles.helperText

            }

          >

            Use YYYY-MM-DD. Defaults

            to today.

          </Text>

        </View>



        <Pressable

          onPress={

            handleAddWeight

          }

          disabled={saving}

          style={({

            pressed,

          }) => [

            styles.button,



            pressed &&

              styles.buttonPressed,



            saving &&

              styles.buttonDisabled,

          ]}

        >

          {saving ? (

            <ActivityIndicator

              color={

                colors.background

              }

            />

          ) : (

            <Text

              style={

                styles.buttonText

              }

            >

              ADD WEIGHT

            </Text>

          )}

        </Pressable>

      </AppCard>



      <View

        style={styles.section}

      >

        <Text

          style={

            styles.sectionTitle

          }

        >

          Weight History

        </Text>



        {loading ? (

          <ActivityIndicator

            color={

              colors.primary

            }

          />

        ) : weightEntries.length ===

          0 ? (

          <AppCard>

            <Text

              style={

                styles.emptyText

              }

            >

              Your weight history

              will appear here.

            </Text>

          </AppCard>

        ) : (

          weightEntries.map(

            (entry) => {

              const isEditing =

                editingEntryId ===

                entry.id;



              const isDeleting =

                deletingEntryId ===

                entry.id;



              return (

                <View

                  key={

                    entry.id

                  }

                  style={

                    styles.historyRow

                  }

                >

                  {isEditing ? (

                    <>

                      <View

                        style={

                          styles.editFormGroup

                        }

                      >

                        <Text

                          style={

                            styles.inputLabel

                          }

                        >

                          WEIGHT

                        </Text>



                        <View

                          style={

                            styles.editInputRow

                          }

                        >

                          <TextInput

                            value={

                              editWeight

                            }

                            onChangeText={

                              setEditWeight

                            }

                            keyboardType="decimal-pad"

                            autoFocus

                            style={

                              styles.editInput

                            }

                          />



                          <Text

                            style={

                              styles.unit

                            }

                          >

                            lbs

                          </Text>

                        </View>

                      </View>



                      <View

                        style={

                          styles.editFormGroup

                        }

                      >

                        <Text

                          style={

                            styles.inputLabel

                          }

                        >

                          DATE

                        </Text>



                        <TextInput

                          value={

                            editDate

                          }

                          onChangeText={

                            setEditDate

                          }

                          placeholder="YYYY-MM-DD"

                          placeholderTextColor={

                            colors.textSecondary

                          }

                          autoCapitalize="none"

                          autoCorrect={

                            false

                          }

                          maxLength={

                            10

                          }

                          style={

                            styles.editDateInput

                          }

                        />

                      </View>



                      <View

                        style={

                          styles.actionRow

                        }

                      >

                        <Pressable

                          onPress={

                            cancelEditing

                          }

                          disabled={

                            updating

                          }

                          style={({

                            pressed,

                          }) => [

                            styles.secondaryButton,



                            pressed &&

                              styles.buttonPressed,

                          ]}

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

                          onPress={() =>

                            handleUpdateWeight(

                              entry.id

                            )

                          }

                          disabled={

                            updating

                          }

                          style={({

                            pressed,

                          }) => [

                            styles.saveButton,



                            pressed &&

                              styles.buttonPressed,



                            updating &&

                              styles.buttonDisabled,

                          ]}

                        >

                          {updating ? (

                            <ActivityIndicator

                              color={

                                colors.background

                              }

                            />

                          ) : (

                            <Text

                              style={

                                styles.saveButtonText

                              }

                            >

                              SAVE

                            </Text>

                          )}

                        </Pressable>

                      </View>

                    </>

                  ) : (

                    <>

                      <View

                        style={

                          styles.historyHeader

                        }

                      >

                        <View>

                          <Text

                            style={

                              styles.historyWeight

                            }

                          >

                            {

                              entry.weight

                            }{' '}

                            lbs

                          </Text>



                          <Text

                            style={

                              styles.historyDate

                            }

                          >

                            {formatDate(

                              entry.loggedDate

                            )}

                          </Text>

                        </View>



                        {isDeleting ? (

                          <ActivityIndicator

                            color={

                              colors.danger

                            }

                          />

                        ) : null}

                      </View>



                      <View

                        style={

                          styles.actionRow

                        }

                      >

                        <Pressable

                          onPress={() =>

                            startEditing(

                              entry.id,

                              entry.weight,

                              entry.loggedDate

                            )

                          }

                          disabled={

                            isDeleting

                          }

                          style={({

                            pressed,

                          }) => [

                            styles.secondaryButton,



                            pressed &&

                              styles.buttonPressed,

                          ]}

                        >

                          <Text

                            style={

                              styles.secondaryButtonText

                            }

                          >

                            EDIT

                          </Text>

                        </Pressable>



                        <Pressable

                          onPress={() =>

                            handleDeleteWeight(

                              entry.id

                            )

                          }

                          disabled={

                            isDeleting

                          }

                          style={({

                            pressed,

                          }) => [

                            styles.deleteButton,



                            pressed &&

                              styles.buttonPressed,



                            isDeleting &&

                              styles.buttonDisabled,

                          ]}

                        >

                          <Text

                            style={

                              styles.deleteButtonText

                            }

                          >

                            DELETE

                          </Text>

                        </Pressable>

                      </View>

                    </>

                  )}

                </View>

              );

            }

          )

        )}

      </View>

    </ScrollView>

  );

}



function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    stepsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    stepsAction: { color: colors.primary, fontSize: 11, fontWeight: '700' },
    stepsCount: { color: colors.text, fontSize: 25, fontWeight: '800' },
    stepsMuted: { color: colors.textSecondary, fontSize: 12 },
    stepsTrack: { height: 9, borderRadius: 8, backgroundColor: colors.surfaceSecondary, overflow: 'hidden' },
    stepsFill: { height: '100%', borderRadius: 8, backgroundColor: colors.primary },
    stepsChart: { flexDirection: 'row', gap: 4, height: 142, alignItems: 'flex-end' },
    stepsDay: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end', gap: 5 },
    stepsDayValue: { color: colors.textSecondary, fontSize: 9 },
    stepsBarTrack: { width: '75%', height: 94, backgroundColor: colors.surfaceSecondary, borderRadius: 5, overflow: 'hidden', justifyContent: 'flex-end' },
    stepsBar: { width: '100%', backgroundColor: colors.primary, borderRadius: 5 },
    stepsDayLabel: { color: colors.textSecondary, fontSize: 10 },
    stepsConnect: { padding: 12, alignItems: 'center', borderRadius: 10, backgroundColor: colors.primary },
    stepsConnectText: { color: colors.background, fontWeight: '800', fontSize: 11 },


    screen: {

      flex: 1,

      backgroundColor:

        colors.background,

    },



    content: {

      padding: spacing.lg,

      paddingBottom:

        spacing.xxl,

      gap: spacing.lg,

    },



    header: {
      marginBottom: 2,
      gap: 8,
    },

    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },

    brandMark: {
      width: 32,
      height: 32,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },

    brandMarkText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.8,
    },

    brandCopy: {
      flex: 1,
      gap: 1,
    },

    brandName: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 2.2,
    },

    brandTagline: {
      color: colors.textSecondary,
      fontSize: 8,
      fontWeight: '700',
      letterSpacing: 1.05,
    },

    progressHeading: {
      marginTop: 14,
      marginBottom: 8,
    },

    screenTitle: {
      color: colors.text,
      fontSize: 34,
      lineHeight: 37,
      fontWeight: '800',
      letterSpacing: -1.25,
    },

    subtitle: {
      color: colors.textSecondary,
      fontSize: 11,
      lineHeight: 15,
      fontWeight: '600',
      marginTop: 4,
    },

    cardLabel: {

      color:

        colors.textSecondary,

      fontSize:

        fontSize.small,

      fontWeight: '700',

      letterSpacing: 1,

    },



    currentWeight: {

      color: colors.text,

      fontSize: 34,

      fontWeight: '700',

    },



    currentWeightSubtext: {

      color:

        colors.textSecondary,

      fontSize:

        fontSize.small,

    },



    cardTitle: {

      color: colors.text,

      fontSize:

        fontSize.subtitle,

      fontWeight: '700',

    },



    goalWeightRow: {

      flexDirection: 'row',

      justifyContent:

        'space-between',

      alignItems:

        'flex-start',

    },



    goalWeightColumn: {

      flex: 1,

      alignItems:

        'flex-start',

    },



    goalWeightColumnCenter: {

      flex: 1,

      alignItems: 'center',

    },



    goalWeightColumnRight: {

      flex: 1,

      alignItems:

        'flex-end',

    },



    goalLabel: {

      color:

        colors.textSecondary,

      fontSize: 10,

      fontWeight: '700',

      letterSpacing: 1,

    },



    goalWeightValue: {

      marginTop:

        spacing.xs,

      color: colors.text,

      fontSize:

        fontSize.body,

      fontWeight: '700',

    },



    goalCurrentValue: {

      marginTop:

        spacing.xs,

      color:

        colors.primary,

      fontSize:

        fontSize.body,

      fontWeight: '700',

    },



    progressTrack: {

      width: '100%',

      height: 10,

      backgroundColor:

        colors.surfaceSecondary,

      borderRadius:

        borderRadius.xl,

      overflow: 'hidden',

    },



    progressFill: {

      height: '100%',

      backgroundColor:

        colors.primary,

      borderRadius:

        borderRadius.xl,

    },



    progressPercent: {

      color:

        colors.textSecondary,

      fontSize:

        fontSize.small,

      textAlign: 'center',

    },



    goalStatsRow: {

      flexDirection: 'row',

      alignItems: 'center',

      paddingTop:

        spacing.sm,

    },



    goalStat: {

      flex: 1,

      alignItems: 'center',

    },



    goalStatDivider: {

      width: 1,

      height: 44,

      backgroundColor:

        colors.border,

    },



    goalStatValue: {

      color: colors.text,

      fontSize:

        fontSize.subtitle,

      fontWeight: '700',

    },



    goalStatLabel: {

      marginTop:

        spacing.xs,

      color:

        colors.textSecondary,

      fontSize:

        fontSize.small,

    },



    goalWarning: {

      backgroundColor:

        colors.surfaceSecondary,

      borderColor:

        colors.warning,

      borderWidth: 1,

      borderRadius:

        borderRadius.md,

      padding: spacing.md,

    },



    goalWarningText: {

      color:

        colors.warning,

      fontSize:

        fontSize.small,

      lineHeight: 18,

    },



    insightHeader: {

      flexDirection: 'row',

      justifyContent:

        'space-between',

      alignItems:

        'flex-start',

      gap: spacing.md,

    },



    insightHeaderText: {

      flex: 1,

      gap: spacing.xs,

    },



    insightSubtitle: {

      color:

        colors.textSecondary,

      fontSize:

        fontSize.small,

    },



    trendBadge: {

      backgroundColor:

        colors.surfaceSecondary,

      borderColor:

        colors.primary,

      borderWidth: 1,

      borderRadius: 100,

      paddingHorizontal:

        spacing.sm,

      paddingVertical:

        spacing.xs,

    },



    trendBadgeText: {

      color:

        colors.primary,

      fontSize: 10,

      fontWeight: '800',

      letterSpacing: 0.5,

      textTransform:

        'uppercase',

    },



    trendBadgeWarning: {
      borderColor: colors.warning,
    },

    trendBadgeWarningText: {
      color: colors.warning,
    },

    insightGrid: {

      flexDirection: 'row',

      flexWrap: 'wrap',

      gap: spacing.sm,

    },



    insightStat: {

      width: '48%',

      minHeight: 104,

      backgroundColor:

        colors.surfaceSecondary,

      borderColor:

        colors.border,

      borderWidth: 1,

      borderRadius:

        borderRadius.md,

      padding: spacing.md,

      justifyContent:

        'center',

    },



    insightLabel: {

      color:

        colors.textSecondary,

      fontSize: 10,

      fontWeight: '700',

      letterSpacing: 1,

    },



    insightValue: {

      color:

        colors.primary,

      fontSize:

        fontSize.subtitle,

      fontWeight: '700',

      marginTop:

        spacing.xs,

    },



    insightHelper: {

      color:

        colors.textSecondary,

      fontSize: 11,

      marginTop:

        spacing.xs,

    },



    trendSummary: {

      backgroundColor:

        colors.surfaceSecondary,

      borderColor:

        colors.border,

      borderWidth: 1,

      borderRadius:

        borderRadius.md,

      padding: spacing.md,

      gap: spacing.xs,

    },



    trendSummaryTitle: {

      color: colors.text,

      fontSize:

        fontSize.body,

      fontWeight: '700',

    },



    trendSummaryText: {

      color:

        colors.textSecondary,

      fontSize:

        fontSize.small,

      lineHeight: 19,

    },



    estimateDisclaimer: {

      color:

        colors.textSecondary,

      fontSize: 11,

      lineHeight: 16,

    },



    workoutStatsGrid: {

      flexDirection: 'row',

      flexWrap: 'wrap',

      gap: spacing.sm,

    },



    workoutStat: {

      width: '48%',

      minHeight: 92,

      backgroundColor:

        colors.surfaceSecondary,

      borderRadius:

        borderRadius.md,

      padding: spacing.md,

      justifyContent:

        'center',

    },



    workoutStatValue: {

      color:

        colors.primary,

      fontSize:

        fontSize.title,

      fontWeight: '700',

    },



    workoutStatLabel: {

      marginTop:

        spacing.xs,

      color:

        colors.textSecondary,

      fontSize:

        fontSize.small,

    },



    workoutChartSection: {

      paddingTop:

        spacing.sm,

    },



    formGroup: {

      gap: spacing.sm,

    },



    editFormGroup: {

      gap: spacing.xs,

    },



    inputLabel: {

      color:

        colors.textSecondary,

      fontSize:

        fontSize.small,

      fontWeight: '700',

      letterSpacing: 1,

    },



    inputRow: {

      flexDirection: 'row',

      alignItems: 'center',

      gap: spacing.sm,

    },



    input: {

      flex: 1,

      height: 48,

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

      paddingHorizontal:

        spacing.md,

    },



    dateInput: {

      width: '100%',

      height: 48,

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

      paddingHorizontal:

        spacing.md,

    },



    helperText: {

      color:

        colors.textSecondary,

      fontSize:

        fontSize.small,

    },



    unit: {

      color:

        colors.textSecondary,

      fontSize:

        fontSize.body,

    },



    button: {

      height: 48,

      borderRadius:

        borderRadius.md,

      backgroundColor:

        colors.primary,

      alignItems: 'center',

      justifyContent:

        'center',

    },



    buttonPressed: {

      opacity: 0.8,

    },



    buttonDisabled: {

      opacity: 0.6,

    },



    buttonText: {

      color:

        colors.background,

      fontSize:

        fontSize.body,

      fontWeight: '700',

    },



    section: {

      gap: spacing.md,

    },



    sectionTitle: {

      color: colors.text,

      fontSize:

        fontSize.subtitle,

      fontWeight: '700',

    },



    emptyText: {

      color:

        colors.textSecondary,

      fontSize:

        fontSize.body,

    },



    historyRow: {

      backgroundColor:

        colors.surface,

      borderColor:

        colors.border,

      borderWidth: 1,

      borderRadius:

        borderRadius.lg,

      padding: spacing.md,

      gap: spacing.md,

    },



    historyHeader: {

      flexDirection: 'row',

      alignItems: 'center',

      justifyContent:

        'space-between',

    },



    historyWeight: {

      color: colors.text,

      fontSize:

        fontSize.subtitle,

      fontWeight: '700',

    },



    historyDate: {

      color:

        colors.textSecondary,

      fontSize:

        fontSize.small,

    },



    editInputRow: {

      flexDirection: 'row',

      alignItems: 'center',

      gap: spacing.sm,

    },



    editInput: {

      flex: 1,

      height: 44,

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

      paddingHorizontal:

        spacing.md,

    },



    editDateInput: {

      width: '100%',

      height: 44,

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

      paddingHorizontal:

        spacing.md,

    },



    actionRow: {

      flexDirection: 'row',

      gap: spacing.sm,

    },



    secondaryButton: {

      flex: 1,

      height: 42,

      borderColor:

        colors.border,

      borderWidth: 1,

      borderRadius:

        borderRadius.md,

      alignItems: 'center',

      justifyContent:

        'center',

    },



    secondaryButtonText: {

      color: colors.text,

      fontSize:

        fontSize.small,

      fontWeight: '700',

    },



    saveButton: {

      flex: 1,

      height: 42,

      backgroundColor:

        colors.primary,

      borderRadius:

        borderRadius.md,

      alignItems: 'center',

      justifyContent:

        'center',

    },



    saveButtonText: {

      color:

        colors.background,

      fontSize:

        fontSize.small,

      fontWeight: '700',

    },



    deleteButton: {

      flex: 1,

      height: 42,

      borderColor:

        colors.danger,

      borderWidth: 1,

      borderRadius:

        borderRadius.md,

      alignItems: 'center',

      justifyContent:

        'center',

    },



    deleteButtonText: {

      color:

        colors.danger,

      fontSize:

        fontSize.small,

      fontWeight: '700',

    },

  });
}
