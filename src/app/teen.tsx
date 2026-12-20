import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState, type ReactNode, type ComponentProps } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppearance } from '../context/AppearanceContext';
import { useWorkout } from '../context/WorkoutContext';
import { useRun } from '../context/RunContext';
import { useProfile } from '../context/ProfileContext';
import { useDailySteps } from '../hooks/useDailySteps';

function StepsCard() {
  const { colors } = useAppearance();
  const { steps, status, loading, connect, refresh, error } = useDailySteps();
  return <View style={{gap:8}}>
    <Text style={{color:colors.text,fontSize:18,fontWeight:'800'}}>Steps today</Text>
    <Text style={{color:colors.text,fontSize:26,fontWeight:'800'}}>{steps===null?'—':steps.toLocaleString()}</Text>
    <Text style={{color:colors.textSecondary}}>Optional activity data from your device. Rest is part of healthy activity.</Text>
    {!!error&&<Text style={{color:colors.danger}}>{error}</Text>}
    <Pressable disabled={loading||status==='unsupported'} onPress={()=>void (status==='connected'?refresh():connect())}><Text style={{color:colors.primary,fontWeight:'700',paddingVertical:8}}>{status==='unsupported'?'Not available on this device':loading?'Loading…':status==='connected'?'Refresh steps':'Connect health data'}</Text></Pressable>
  </View>;
}
export default function TeenHome() {
  const router=useRouter();
  const insets=useSafeAreaInsets();
  const {colors}=useAppearance();
  const {session}=useProfile();
  const {activeWorkout,workoutHistory,loadActiveWorkout,loadWorkoutHistory,loadWorkoutTemplates}=useWorkout();
  const {runHistory,loadRunHistory,deleteRun}=useRun();
  const [showSteps,setShowSteps]=useState(false);
  const [refreshError,setRefreshError]=useState(false);
  const [refreshing,setRefreshing]=useState(false);
  const [removeRun,setRemoveRun]=useState<string|null>(null);
  const [removing,setRemoving]=useState(false);
  async function refresh(){
    setRefreshing(true);
    try { const results=await Promise.all([loadActiveWorkout(),loadWorkoutHistory(),loadWorkoutTemplates(),loadRunHistory()]); setRefreshError(!results[1]||!results[3]); }
    catch {setRefreshError(true);}
    finally {setRefreshing(false);}
  }
  useFocusEffect(useCallback(()=>{void refresh();},[session?.user.id]));
  function card(children: ReactNode) {return <View style={{padding:16,gap:12,borderRadius:16,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface}}>{children}</View>;}
  function link(label:string,icon:ComponentProps<typeof Ionicons>['name'],route:Href) {return <Pressable accessibilityRole="button" onPress={()=>router.push(route)} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:12,borderBottomWidth:1,borderBottomColor:colors.border}}><Ionicons name={icon} size={23} color={colors.primary}/><Text style={{color:colors.text,fontWeight:'700',fontSize:16,flex:1}}>{label}</Text><Ionicons name="chevron-forward" size={18} color={colors.textSecondary}/></Pressable>;}
  return <ScrollView style={{flex:1,backgroundColor:colors.background}} contentContainerStyle={{paddingHorizontal:18,paddingTop:insets.top+14,paddingBottom:insets.bottom+24,gap:14}}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
      <View style={{gap:3}}><Text style={{color:colors.primary,letterSpacing:2,fontWeight:'800'}}>APOLLO ULTRA</Text><Text accessibilityRole="header" style={{fontSize:29,fontWeight:'800',color:colors.text}}>Today</Text></View>
      <Pressable accessibilityLabel="Account settings" onPress={()=>router.push('/profile/account')} style={{padding:12}}><Ionicons name="settings-outline" color={colors.text} size={26}/></Pressable>
    </View>
    <Text style={{color:colors.textSecondary,lineHeight:22}}>Build skills, enjoy movement, eat regularly and make time for recovery. Your activity is yours, not a competition.</Text>
    {card(<>
      <Text style={{color:colors.text,fontSize:20,fontWeight:'800'}}>Activity</Text>
      {link(activeWorkout?'Resume strength workout':'Strength training','barbell-outline',activeWorkout?'/workout/strength':'/workout/start')}
      {link('Run or walk · manual distance','walk-outline','/workout/run')}
      {link('Cycling · manual distance','bicycle-outline','/workout/cycling' as Href)}
      {link('Planner','calendar-outline','/planner' as Href)}
    </>)}
    {card(<><Text style={{color:colors.text,fontSize:20,fontWeight:'800'}}>Meals</Text><Text style={{color:colors.textSecondary}}>Keep a simple record of meals without calorie or weight targets.</Text>{link('Meal journal','restaurant-outline','/meal-journal' as Href)}</>)}
    {card(showSteps?<><StepsCard/><Pressable onPress={()=>setShowSteps(false)}><Text style={{color:colors.primary}}>Hide step information</Text></Pressable></>:<><Text style={{color:colors.text,fontSize:20,fontWeight:'800'}}>Steps</Text><Text style={{color:colors.textSecondary}}>Optional, on-device step information. Only view it when you choose.</Text><Pressable onPress={()=>setShowSteps(true)}><Text style={{color:colors.primary,fontWeight:'700'}}>Show step information</Text></Pressable></>)}
    {card(<>
      <Text style={{color:colors.text,fontWeight:'800',fontSize:20}}>Activity history</Text>
      <Text style={{color:colors.textSecondary}}>Every activity counts. There is no daily streak to maintain.</Text>
      {refreshError&&<Text style={{color:colors.danger}}>Unable to refresh some activity history.</Text>}
      <Pressable disabled={refreshing} onPress={()=>void refresh()}><Text style={{color:colors.primary,fontWeight:'700'}}>{refreshing?'Refreshing…':'Refresh history'}</Text></Pressable>
      {workoutHistory.slice(0,8).map(w=><Pressable key={w.id} onPress={()=>router.push({pathname:'/workout/details',params:{workoutId:w.id}})} style={{paddingVertical:8}}><Text style={{color:colors.text,fontWeight:'700'}}>{w.name}</Text><Text style={{color:colors.textSecondary}}>{w.workoutDate} · {w.exerciseCount} exercises</Text></Pressable>)}
      {runHistory.slice(0,8).map(r=><View key={r.id} style={{paddingVertical:8}}><Text style={{color:colors.text,fontWeight:'700'}}>{r.activityType==='cycling'?'Cycling':'Run / walk'}</Text><Text style={{color:colors.textSecondary}}>{r.runDate} · {(r.distanceMeters/1609.344).toFixed(2)} mi · {Math.round(r.durationSeconds/60)} min</Text>
      {removeRun===r.id?<View style={{flexDirection:'row',gap:12,paddingTop:8}}><Pressable disabled={removing} onPress={async()=>{setRemoving(true);try{if(await deleteRun(r.id))setRemoveRun(null);else setRefreshError(true);}catch{setRefreshError(true);}finally{setRemoving(false);}}}><Text style={{color:colors.danger,fontWeight:'700'}}>Confirm delete</Text></Pressable><Pressable disabled={removing} onPress={()=>setRemoveRun(null)}><Text style={{color:colors.textSecondary}}>Cancel</Text></Pressable></View>:<Pressable disabled={removing} onPress={()=>setRemoveRun(r.id)}><Text style={{color:colors.textSecondary,paddingTop:8}}>Delete activity</Text></Pressable>}
      </View>)}
      {!workoutHistory.length&&!runHistory.length&&!refreshing&&<Text style={{color:colors.textSecondary}}>Your saved activity will appear here.</Text>}
    </>)}
    {link('Account settings and privacy','shield-checkmark-outline','/profile/account')}
  </ScrollView>;
}
