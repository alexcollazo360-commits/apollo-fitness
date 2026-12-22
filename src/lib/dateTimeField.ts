// Values remain calendar dates and wall-clock times, not UTC timestamps.
// Keep parsing/formatting independent of React and the native picker.
export type DateTimeMode = 'date' | 'time';
export type DateTimeFieldProps = {
  mode: DateTimeMode;
  label: string;
  value: string;
  onChange: (value: string) => void;
  minimumDate?: string;
  maximumDate?: string;
  disabled?: boolean;
  clearable?: boolean;
  placeholder?: string;
  height?: number;
};

const pad = (value: number) => String(value).padStart(2, '0');

export function formatPickerValue(date: Date, mode: DateTimeMode): string {
  if (mode === 'time') return pad(date.getHours()) + ':' + pad(date.getMinutes());
  return String(date.getFullYear()).padStart(4, '0') + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

export function parsePickerDate(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;
  // Noon avoids most DST transitions on a calendar day.
  const date = new Date(2000, 0, 1, 12);
  date.setFullYear(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return formatPickerValue(date, 'date') === value ? date : undefined;
}

export function parsePickerTime(value: string): Date | undefined {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return undefined;
  // An ordinary fixed calendar day avoids today's DST transition.
  return new Date(2000, 0, 15, Number(match[1]), Number(match[2]), 0, 0);
}

export function initialPickerValue(props: DateTimeFieldProps, now = new Date()): Date {
  if (props.mode === 'time') {
    return parsePickerTime(props.value) ?? parsePickerTime(formatPickerValue(now, 'time'))!;
  }
  const current = formatPickerValue(now, 'date');
  const value = parsePickerDate(props.value) ?? parsePickerDate(current)!;
  const min = props.minimumDate && parsePickerDate(props.minimumDate);
  const max = props.maximumDate && parsePickerDate(props.maximumDate);
  if (min && value < min) return min;
  if (max && value > max) return max;
  return value;
}

export function displayPickerValue(value: string, mode: DateTimeMode): string {
  if (!value) return '';
  if (mode === 'time') {
    const date = parsePickerTime(value);
    return date ? date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : value;
  }
  const date = parsePickerDate(value);
  return date ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : value;
}
