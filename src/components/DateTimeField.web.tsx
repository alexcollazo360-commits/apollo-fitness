import { useAppearance } from '../context/AppearanceContext';
import type { DateTimeFieldProps } from '../lib/dateTimeField';

export default function DateTimeField({
  mode, label, value, onChange, minimumDate, maximumDate, disabled = false,
  clearable = false, height = 48,
}: DateTimeFieldProps) {
  const { colors, resolvedAppearance } = useAppearance();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, width: '100%' }}>
      <input
        aria-label={label}
        type={mode}
        value={value}
        min={mode === 'date' ? minimumDate : undefined}
        max={mode === 'date' ? maximumDate : undefined}
        step={mode === 'time' ? 60 : undefined}
        disabled={disabled}
        onChange={event => onChange(event.currentTarget.value)}
        style={{
          flex: 1, minWidth: 0, width: '100%', boxSizing: 'border-box',
          minHeight: height, padding: '8px 12px', fontFamily: 'inherit', fontSize: 16,
          color: colors.text, backgroundColor: colors.surfaceSecondary,
          border: '1px solid ' + colors.border, borderRadius: 10,
          colorScheme: resolvedAppearance, opacity: disabled ? 0.5 : 1,
        }}
      />
      {clearable && !!value && (
        <button type="button" disabled={disabled} aria-label={'Clear ' + label.toLowerCase()}
          onClick={() => onChange('')}
          style={{ minWidth: 44, minHeight: 44, color: colors.primary, background: 'transparent', border: 0, fontFamily: 'inherit' }}>
          Clear
        </button>
      )}
    </div>
  );
}
