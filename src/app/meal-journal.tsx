import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppearance } from '../context/AppearanceContext';
import { useProfile } from '../context/ProfileContext';
import { supabase } from '../lib/supabase';

const MEALS=['Breakfast','Lunch','Dinner','Snack'] as const;
type Meal=typeof MEALS[number];
type Entry={id:string;meal:Meal;meal_date:string;description:string};
function localDate(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
export default function MealJournal(){
 const {session,ageBand}=useProfile(); const user=session?.user.id;
 const router=useRouter(); const insets=useSafeAreaInsets(); const {colors}=useAppearance();
 const params=useLocalSearchParams<{meal?:string}>();
 const [meal,setMeal]=useState<Meal>(MEALS.find(m=>m===(params.meal==='Snacks'?'Snack':params.meal))??'Breakfast');
 const [description,setDescription]=useState('');
 const [entries,setEntries]=useState<Entry[]>([]);
 const [editing,setEditing]=useState<Entry|null>(null);
 const [remove,setRemove]=useState<string|null>(null);
 const [busy,setBusy]=useState(false); const [error,setError]=useState('');
 const [loading,setLoading]=useState(true); const lock=useRef(false); const generation=useRef(0);
 async function load(){
   if(!user)return;const n=++generation.current;setLoading(true);setError('');
   try{const {data,error:e}=await supabase.from('apollo_meal_journal').select('id,meal,meal_date,description').eq('user_id',user).order('meal_date',{ascending:false}).order('created_at',{ascending:false}).limit(100);if(e)throw e;if(n===generation.current)setEntries((data??[]) as Entry[]);}
   catch{if(n===generation.current)setError('Could not load the journal. Try refreshing.');}
   finally{if(n===generation.current)setLoading(false);}
 }
 useEffect(()=>{setEntries([]);setEditing(null);setDescription('');void load();return()=>{generation.current++;};},[user]);
 async function save(){
   const note=description.trim();if(!user||lock.current||!note)return;lock.current=true;setBusy(true);setError('');
   try{
     const {data,error:e}=editing?await supabase.from('apollo_meal_journal').update({meal,description:note}).eq('id',editing.id).eq('user_id',user).select('id').single():await supabase.from('apollo_meal_journal').insert({user_id:user,meal,meal_date:localDate(),description:note}).select('id').single();
     if(e||!data)throw e??new Error('Not saved');setDescription('');setEditing(null);await load();
   }catch{setError('Could not save your meal. Please try again.');}finally{lock.current=false;setBusy(false);}
 }
 async function deleteEntry(id:string){
   if(!user||lock.current)return;lock.current=true;setBusy(true);setError('');
   try{const {data,error:e}=await supabase.from('apollo_meal_journal').delete().eq('id',id).eq('user_id',user).select('id').single();if(e||!data)throw e??new Error('Not deleted');setRemove(null);if(editing?.id===id){setEditing(null);setDescription('');}await load();}
   catch{setError('Could not delete the entry.');}finally{lock.current=false;setBusy(false);}
 }
 const muted={color:colors.textSecondary};const text={color:colors.text};const card={padding:16,borderRadius:14,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,gap:12};
 return <ScrollView keyboardShouldPersistTaps="handled" style={{flex:1,backgroundColor:colors.background}} contentContainerStyle={{paddingHorizontal:18,paddingTop:insets.top+16,paddingBottom:insets.bottom+24,gap:16}}>
   <Pressable onPress={()=>{if(router.canGoBack())router.back();else router.replace((ageBand==='teen'?'/teen':'/(tabs)') as Href);}}><Text style={{color:colors.primary,fontWeight:'700'}}>Back</Text></Pressable>
   <Text accessibilityRole="header" style={{...text,fontSize:28,fontWeight:'800'}}>Meal journal</Text>
   <Text style={muted}>A simple record of meals. No calorie scores, targets or reminders to restrict food.</Text>
   <View style={card}>
    <Text style={{...text,fontWeight:'800',fontSize:18}}>{editing?'Edit meal':'Add a meal'}</Text>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{MEALS.map(m=><Pressable key={m} disabled={busy} accessibilityState={{selected:meal===m}} onPress={()=>setMeal(m)} style={{padding:10,borderRadius:10,borderWidth:1,borderColor:meal===m?colors.primary:colors.border}}><Text style={meal===m?{color:colors.primary,fontWeight:'700'}:text}>{m}</Text></Pressable>)}</View>
    <TextInput accessibilityLabel="Meal description" value={description} onChangeText={setDescription} editable={!busy} maxLength={500} multiline placeholder="What did you have?" placeholderTextColor={colors.textSecondary} style={{...text,borderWidth:1,borderColor:colors.border,borderRadius:10,padding:12,minHeight:80,textAlignVertical:'top'}}/>
    <Pressable disabled={busy||!description.trim()} onPress={()=>void save()} style={{backgroundColor:colors.primary,padding:12,borderRadius:10,opacity:busy||!description.trim()?0.5:1,alignItems:'center'}}><Text style={{color:colors.background,fontWeight:'800'}}>{busy?'Saving…':'Save meal'}</Text></Pressable>
    {editing&&<Pressable disabled={busy} onPress={()=>{setEditing(null);setDescription('');}}><Text style={{color:colors.primary}}>Cancel edit</Text></Pressable>}
   </View>
   {!!error&&<Text accessibilityRole="alert" style={{color:colors.danger}}>{error}</Text>}
   <Pressable disabled={loading||busy} onPress={()=>void load()}><Text style={{color:colors.primary,fontWeight:'700'}}>{loading?'Loading…':'Refresh journal'}</Text></Pressable>
   <Text style={{...text,fontWeight:'800',fontSize:20}}>Recent entries</Text>
   {!loading&&!entries.length&&<Text style={muted}>No meals recorded yet.</Text>}
   {entries.map(e=><View key={e.id} style={card}><Text style={{...text,fontWeight:'800'}}>{e.meal} · {e.meal_date}</Text><Text style={text}>{e.description}</Text><View style={{flexDirection:'row',gap:18}}><Pressable disabled={busy} onPress={()=>{setEditing(e);setMeal(e.meal);setDescription(e.description);setRemove(null);}}><Text style={{color:colors.primary}}>Edit</Text></Pressable><Pressable disabled={busy} onPress={()=>setRemove(e.id)}><Text style={{color:colors.danger}}>Delete</Text></Pressable></View>{remove===e.id&&<View style={{gap:8}}><Text style={text}>Delete this journal entry?</Text><Pressable disabled={busy} onPress={()=>void deleteEntry(e.id)}><Text style={{color:colors.danger,fontWeight:'800'}}>Confirm deletion</Text></Pressable><Pressable onPress={()=>setRemove(null)}><Text style={muted}>Cancel</Text></Pressable></View>}</View>)}
 </ScrollView>;
}
