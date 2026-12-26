export type TemplateExerciseInput = {
  exercise_name: string;
  set_count: number;
  target_reps: number | null;
  target_weight: number | null;
  rest_seconds: number | null;
};

export type TemplateDraftExercise = {
  key: number;
  name: string;
  sets: string;
  reps: string;
  weight: string;
  rest: string;
};

type ValidationResult =
  | { ok: true; name: string; exercises: TemplateExerciseInput[] }
  | { ok: false; message: string };

function parseField(value: string, minimum: number, maximum: number, integer: boolean, optional: boolean): number | null | undefined {
  if (!value.trim()) return optional ? null : undefined;
  const input = value.trim();
  if (!(integer ? /^\d+$/ : /^\d+(?:\.\d+)?$|^\.\d+$/).test(input)) return undefined;
  const parsed = Number(input);
  return Number.isFinite(parsed) && parsed >= minimum && parsed <= maximum && (!integer || Number.isInteger(parsed))
    ? parsed : undefined;
}

export function validateTemplateDraft(name: string, draft: readonly TemplateDraftExercise[]): ValidationResult {
  const title = name.trim();
  if (!title || title.length > 100) return { ok: false, message: 'Enter a template name of up to 100 characters.' };
  if (draft.length < 1 || draft.length > 40) return { ok: false, message: 'Add between 1 and 40 exercises.' };
  const exercises: TemplateExerciseInput[] = [];
  let total = 0;
  for (const item of draft) {
    const exerciseName = item.name.trim();
    if (!exerciseName || exerciseName.length > 120) return { ok: false, message: 'Each exercise needs a name of up to 120 characters.' };
    const count = parseField(item.sets, 1, 50, true, false);
    const reps = parseField(item.reps, 1, 500, true, true);
    const weight = parseField(item.weight, 0, 2000, false, true);
    const rest = parseField(item.rest, 0, 3600, true, true);
    if (count == null) return { ok: false, message: `${exerciseName}: enter a whole number of sets (1–50).` };
    if (reps === undefined) return { ok: false, message: `${exerciseName}: enter whole reps (1–500) or leave blank.` };
    if (weight === undefined) return { ok: false, message: `${exerciseName}: enter a valid nonnegative weight or leave blank.` };
    if (rest === undefined) return { ok: false, message: `${exerciseName}: enter rest seconds (0–3600) or leave blank.` };
    total += count;
    exercises.push({ exercise_name: exerciseName, set_count: count, target_reps: reps, target_weight: weight, rest_seconds: rest });
  }
  if (total > 200) return { ok: false, message: 'A template can contain up to 200 sets across all exercises.' };
  return { ok: true, name: title, exercises };
}
