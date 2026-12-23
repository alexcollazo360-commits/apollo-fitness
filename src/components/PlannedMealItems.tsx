import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAppearance } from '../context/AppearanceContext';
import { useFood, type FoodLibraryItem } from '../context/FoodContext';
import { useRecipes } from '../context/RecipeContext';
import { isPlannedMealItem, MAX_PLANNED_MEAL_ITEMS, mealItemCalories, type PlannedMealItem } from '../lib/planner';

type Props = { items: PlannedMealItem[]; onChange: (items: PlannedMealItem[]) => void; disabled: boolean };

export default function PlannedMealItems({ items, onChange, disabled }: Props) {
  const { colors } = useAppearance();
  const { recipes, loading, calculatePerServing, refreshRecipes } = useRecipes();
  const { searchFoodHistory } = useFood();
  const [source, setSource] = useState<'recipe' | 'history' | null>(null);
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<FoodLibraryItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0);
  useEffect(() => () => { ++request.current; }, []);

  async function search(value: string) {
    const id = ++request.current;
    setSearching(true); setError('');
    try {
      const result = await searchFoodHistory(value);
      if (id === request.current) setHistory(result);
    } catch {
      if (id === request.current) { setHistory([]); setError('Could not search food history. Try again.'); }
    } finally {
      if (id === request.current) setSearching(false);
    }
  }
  function chooseSource(next: 'recipe' | 'history') {
    ++request.current;
    setSearching(false); setQuery(''); setError('');
    setSource(next);
    if (next === 'history') { setHistory([]); void search(''); }
  }
  function add(item: PlannedMealItem) {
    if (disabled || items.length >= MAX_PLANNED_MEAL_ITEMS) return;
    if (!isPlannedMealItem(item)) { setError('Nutrition information for this item is unavailable.'); return; }
    onChange([...items, item]);
    setSource(null);
    setError('');
    ++request.current; setSearching(false);
  }
  function changeQuantity(index: number, delta: number) {
    if (disabled) return;
    onChange(items.map((item, i) => i === index
      ? { ...item, quantity: Math.max(0.25, Math.min(100, Math.round((item.quantity + delta) * 100) / 100)) }
      : item));
  }
  const matchingRecipes = recipes.filter(recipe => recipe.name.toLowerCase().includes(query.trim().toLowerCase()));
  const candidates: PlannedMealItem[] = source === 'recipe'
    ? matchingRecipes.slice(0, 20).map<PlannedMealItem>(recipe => {
        const valid = recipe.servings > 0 && recipe.ingredients.length > 0;
        return { source: 'recipe', name: recipe.name.slice(0, 200), serving: '1 serving', quantity: 1,
          ...calculatePerServing(recipe), ...(valid ? {} : { calories: NaN }) };
      })
    : history.map<PlannedMealItem>(food => ({ source: 'history', name: food.name.slice(0, 200), serving: food.serving.slice(0, 200), quantity: 1,
        calories: food.calories, protein: food.protein, carbs: food.carbs, fat: food.fat }));
  const action = [styles.button, { backgroundColor: colors.surfaceSecondary, borderColor: colors.border }];
  const secondary = { color: colors.textSecondary };
  return (
    <View style={styles.group}>
      <Text style={[styles.title, { color: colors.text }]}>Planned foods</Text>
      {items.map((item, index) => (
        <View key={index} style={[styles.item, { borderColor: colors.border, backgroundColor: colors.surfaceSecondary }]}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]}>{item.name}</Text>
              <Text style={secondary}>{item.serving || 'Logged portion'} · {Math.round(item.calories * item.quantity)} cal</Text>
            </View>
            <Pressable style={styles.iconButton} accessibilityRole="button" accessibilityLabel={'Remove ' + item.name} disabled={disabled}
              onPress={() => onChange(items.filter((_, i) => i !== index))}>
              <Ionicons name="close-circle-outline" color={colors.textSecondary} size={23} />
            </Pressable>
          </View>
          <View style={styles.row}>
            <Pressable style={action} accessibilityRole="button" accessibilityLabel={'Decrease portion of ' + item.name}
              disabled={disabled || item.quantity <= 0.25} onPress={() => changeQuantity(index, -0.25)}>
              <Ionicons name="remove" size={20} color={colors.primary} />
            </Pressable>
            <Text style={{ color: colors.text, fontWeight: '700', minWidth: 75, textAlign: 'center' }}>{item.quantity} × portion</Text>
            <Pressable style={action} accessibilityRole="button" accessibilityLabel={'Increase portion of ' + item.name}
              disabled={disabled || item.quantity >= 100} onPress={() => changeQuantity(index, 0.25)}>
              <Ionicons name="add" size={20} color={colors.primary} />
            </Pressable>
          </View>
        </View>
      ))}
      {items.length > 0 && <Text style={{ color: colors.text, fontWeight: '700' }}>Meal estimate: {Math.round(mealItemCalories(items))} cal</Text>}
      <View style={styles.row}>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: source === 'recipe' }} disabled={disabled || items.length >= MAX_PLANNED_MEAL_ITEMS}
          onPress={() => chooseSource('recipe')} style={[action, { flex: 1, borderColor: source === 'recipe' ? colors.primary : colors.border }]}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>My recipes</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: source === 'history' }} disabled={disabled || items.length >= MAX_PLANNED_MEAL_ITEMS}
          onPress={() => chooseSource('history')} style={[action, { flex: 1, borderColor: source === 'history' ? colors.primary : colors.border }]}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>Past foods</Text>
        </Pressable>
      </View>
      {items.length >= MAX_PLANNED_MEAL_ITEMS && <Text style={secondary}>This meal has reached its item limit.</Text>}
      {source && (
        <View style={[styles.item, { borderColor: colors.border }]}>
          <View style={styles.row}>
            <TextInput value={query} onChangeText={setQuery} editable={!disabled} accessibilityLabel={source === 'recipe' ? 'Search recipes' : 'Search past foods'}
              placeholder={source === 'recipe' ? 'Search recipes' : 'Search past foods'} placeholderTextColor={colors.textSecondary}
              onSubmitEditing={() => { if (source === 'history') void search(query); }}
              style={[styles.input, { flex: 1, color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceSecondary }]} />
            {source === 'history' && <Pressable style={action} accessibilityRole="button" disabled={disabled || searching} onPress={() => void search(query)}>
              <Ionicons name="search" size={20} color={colors.primary} />
            </Pressable>}
            <Pressable style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Close food picker" onPress={() => { ++request.current; setSearching(false); setSource(null); }}>
              <Ionicons name="close" size={23} color={colors.textSecondary} />
            </Pressable>
          </View>
          {(source === 'recipe' ? loading : searching) ? <ActivityIndicator color={colors.primary} /> : candidates.length === 0 ? (
            <View style={styles.group}>
              <Text style={secondary}>{source === 'recipe' ? 'No matching saved recipes.' : 'No matching previously logged foods. Search again if needed.'}</Text>
              {source === 'recipe' && <Pressable style={action} accessibilityRole="button" disabled={disabled} onPress={() => void refreshRecipes()}><Text style={{ color: colors.primary }}>Refresh recipes</Text></Pressable>}
            </View>
          ) : candidates.map((item, index) => (
            <Pressable key={index} accessibilityRole="button" disabled={disabled || !isPlannedMealItem(item)} onPress={() => add(item)}
              style={[styles.result, { borderColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: colors.text }]}>{item.name}</Text>
                <Text style={secondary}>{isPlannedMealItem(item) ? (item.serving || 'Logged portion') + ' · ' + Math.round(item.calories) + ' cal' : 'Nutrition unavailable'}</Text>
              </View>
              <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
            </Pressable>
          ))}
          {source === 'recipe' && matchingRecipes.length > 20 && <Text style={secondary}>Search to narrow your results.</Text>}
        </View>
      )}
      {error ? <Text accessibilityLiveRegion="polite" style={{ color: colors.danger }}>{error}</Text> : null}
    </View>
  );
}
const styles = StyleSheet.create({
  group: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '700' },
  item: { gap: 8, borderWidth: 1, borderRadius: 12, padding: 10 },
  button: { minHeight: 44, minWidth: 42, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 8 },
  iconButton: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  input: { borderWidth: 1, borderRadius: 10, minHeight: 44, padding: 10 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, minHeight: 52, paddingVertical: 8 },
});
