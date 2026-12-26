/** The database instructions column remains readable plain text. */
export function parseRecipeInstructions(value: string): string[] {
  if (!value.trim()) return [];
  const normalized = value.replace(/\r\n?/g, '\n').trim();
  const parts = normalized.split(/\n\n(?=Step \d+: )/);
  if (parts.every((part, index) => part.startsWith(`Step ${index + 1}: `))) {
    return parts.map((part, index) => part.slice(`Step ${index + 1}: `.length));
  }
  // Preserve unstructured legacy instructions rather than guessing where steps end.
  return [value];
}

export function formatRecipeInstructions(steps: readonly string[]): string {
  const populated = steps.map(step => step.trim()).filter(Boolean);
  if (populated.length <= 1) return populated[0] ?? '';
  return populated.map((step, index) => `Step ${index + 1}: ${step}`).join('\n\n');
}
