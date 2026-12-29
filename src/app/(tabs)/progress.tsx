import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect } from 'expo-router';
import { useMemo, useState } from 'react';



import {
  ActivityIndicator,

  Alert,

  Platform,

  Pressable,

  StyleSheet,

  Text,

  TextInput,

  View,
} from 'react-native';






import AppCard from '../../components/AppCard';
import DateTimeField from '../../components/DateTimeField';
import AchievementCard from '../../components/AchievementCard';

import WeightTrendChart from '../../components/WeightTrendChart';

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

  getWeightGoalProgress,
  useProgress,
} from '../../context/ProgressContext';



import { useCompletedActivities } from '../../hooks/useCompletedActivities';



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



export default function ProgressRoute() {
  return (
    <Redirect href={{ pathname: '/(tabs)/profile', params: { section: 'progress' } }} />
  );
}

export function ProgressScreen() {
  const { colors } = useAppearance();
  const styles = useMemo(() => createStyles(colors), [colors]);


  const {

    weightEntries,

    loading,

    currentWeight,

    startingWeight,

    updateWeightEntry,

    deleteWeightEntry,

  } = useProgress();



  const {

    profile,

    loading: profileLoading,

  } = useProfile();



  const { activities, strengthWorkouts, chartWorkouts, historyLoading } = useCompletedActivities();



  const today =

    getLocalDateString(

      new Date()

    );



  const [showWeightHistory, setShowWeightHistory] = useState(false);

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



      const latestWeight = currentWeight;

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

        goalProgress = getWeightGoalProgress(startingWeight, latestWeight, goalWeight);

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

      currentWeight,

      startingWeight,

      profile?.goalWeight,

    ]);



  function showWeightMessage(title: string, message: string) {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
    } else {
      Alert.alert(title, message);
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
    if (updating) return;

    const parsedWeight =

      Number(editWeight);



    if (

      !Number.isFinite(parsedWeight) ||

      parsedWeight <= 0

    ) {

      showWeightMessage(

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

      showWeightMessage(

        'Invalid Date',

        'Choose a valid date.'

      );



      return;

    }



    if (

      editDate > today

    ) {

      showWeightMessage(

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

    } catch {
      showWeightMessage('Unable to update weight', 'Your changes could not be saved. Please try again.');
    } finally {

      setUpdating(false);

    }

  }



  async function performDelete(

    entryId: string

  ) {
    if (deletingEntryId !== null) return;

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

    } catch {
      showWeightMessage('Unable to delete weight', 'Your entry could not be deleted. Please try again.');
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

    activities.length;



  const totalExercises =

    strengthWorkouts.reduce(

      (total, workout) =>

        total +

        workout.exerciseCount,

      0

    );



  const totalSets =

    strengthWorkouts.reduce(

      (total, workout) =>

        total +

        workout.setCount,

      0

    );



  const startOfWeek =

    getStartOfWeekDateString();



  const workoutsThisWeek =

    activities.filter((activity) => activity.date >= startOfWeek && activity.date <= today).length;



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

    <View style={styles.content}>

      <AchievementCard />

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

                  lbs from goal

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

                  Strength Exercises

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

                  Strength Sets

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

                  chartWorkouts

                }

              />

            </View>

          </>

        )}

      </AppCard>



      <AppCard tone="tonal">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showWeightHistory }}
          onPress={() => setShowWeightHistory(previous => !previous)}
          style={styles.weightHistoryToggle}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.weightHistoryTitle}>Weight History</Text>
            <Text style={styles.emptyText}>
              {loading
                ? 'Loading entries...'
                : `${weightEntries.length} ${weightEntries.length === 1 ? 'entry' : 'entries'}`}
            </Text>
          </View>
          <Ionicons name={showWeightHistory ? 'chevron-up' : 'chevron-down'} size={20} color={colors.primary} />
        </Pressable>
        {showWeightHistory && (
          <View style={styles.weightHistoryList}>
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



                            <DateTimeField mode="date" label="Edit weight entry date"
                              value={editDate} onChange={setEditDate} maximumDate={today}
                              disabled={updating} height={44} />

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
        )}
      </AppCard>

    </View>

  );

}



function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    content: {

      padding: spacing.md,

      gap: spacing.lg,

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






    unit: {

      color:

        colors.textSecondary,

      fontSize:

        fontSize.body,

    },



    buttonPressed: {

      opacity: 0.8,

    },



    buttonDisabled: {

      opacity: 0.6,

    },



    weightHistoryToggle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
    weightHistoryTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
    weightHistoryList: { gap: spacing.md, paddingTop: spacing.sm },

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
