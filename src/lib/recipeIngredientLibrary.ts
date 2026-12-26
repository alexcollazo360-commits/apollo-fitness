import type { CuratedRecipe, NewRecipeIngredient, Recipe } from '../context/RecipeContext';

export type IngredientLibraryItem = Omit<NewRecipeIngredient, 'quantity'>;

function uniqueIngredients(items: readonly NewRecipeIngredient[]): IngredientLibraryItem[] {
  const seen = new Set<string>();
  const result: IngredientLibraryItem[] = [];
  for (const item of items) {
    const ingredientName = item.ingredientName.trim();
    const serving = item.serving.trim();
    if (!ingredientName) continue;
    const { calories, protein, carbs, fat } = item;
    if (![calories, protein, carbs, fat].every(value => Number.isFinite(value) && value >= 0)) continue;
    const key = JSON.stringify([ingredientName.toLowerCase(), serving.toLowerCase(), calories, protein, carbs, fat]);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ ingredientName, serving, calories, protein, carbs, fat });
  }
  return result;
}

/** Blank search: ingredients recently added to this draft and recently saved personal recipes.
 * Nonblank search: personal ingredients plus existing Apollo curated recipe ingredients.
 * Nutrition is per recorded serving; never use a whole logged meal or multiply by recipe quantity.
 */
export function findRecipeIngredients(
  query: string,
  draft: readonly NewRecipeIngredient[],
  recipes: readonly Recipe[],
  curatedRecipes: readonly CuratedRecipe[],
): IngredientLibraryItem[] {
  const personal = [...draft].reverse().concat(
    [...recipes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .flatMap(recipe => [...recipe.ingredients].reverse())
  );
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return uniqueIngredients(personal).slice(0, 15);
  const candidates = uniqueIngredients([...personal, ...curatedRecipes.flatMap(recipe => recipe.ingredients)]);
  return candidates.filter(item => words.every(word =>
    `${item.ingredientName} ${item.serving}`.toLowerCase().includes(word)
  )).slice(0, 50);
}
