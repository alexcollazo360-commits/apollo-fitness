import { useAppearance } from '../context/AppearanceContext';

type Props = { value: string; onChange: (value: string) => void; disabled?: boolean };
export function normalizeBirthDate(value: string) { return value; }

export default function BirthDateFields({ value, onChange, disabled = false }: Props) {
  const { colors, resolvedAppearance } = useAppearance();
  const today = new Date();
  const max = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');
  return <input aria-label="Date of birth" type="date" value={value} max={max} disabled={disabled}
    onChange={event => onChange(event.currentTarget.value)}
    style={{
      width: '100%', boxSizing: 'border-box', minHeight: 54, padding: '12px 14px',
      color: colors.text, background: colors.surface, colorScheme: resolvedAppearance,
      border: '1px solid ' + colors.border, borderRadius: 12, fontSize: 16,
    }} />;
}
