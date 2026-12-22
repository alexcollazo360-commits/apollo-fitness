import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppearance } from '../context/AppearanceContext';

type Props = { value: string; onChange: (value: string) => void; disabled?: boolean };
function formatDate(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
function initialDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match) {
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
    if (formatDate(date) === value && date.getTime() <= Date.now()) return date;
  }
  return new Date();
}
export function normalizeBirthDate(value: string) { return value; }

export default function BirthDateFields({ value, onChange, disabled = false }: Props) {
  const { colors, resolvedAppearance } = useAppearance();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => initialDate(value));

  function show() {
    if (disabled) return;
    const start = initialDate(value);
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        mode: 'date', value: start, maximumDate: new Date(), display: 'default',
        onChange: (event, date) => {
          if (event.type === 'set' && date) onChange(formatDate(date));
        },
      });
      return;
    }
    setDraft(start);
    setOpen(true);
  }

  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={value ? 'Date of birth ' + value : 'Choose date of birth'}
      disabled={disabled} onPress={show}
      style={[styles.field, { backgroundColor: colors.surface, borderColor: colors.border, opacity: disabled ? 0.6 : 1 }]}>
      <Ionicons name="calendar-outline" size={20} color={colors.primary} />
      <Text style={{ flex: 1, color: value ? colors.text : colors.textSecondary, fontSize: 16 }}>
        {value ? initialDate(value).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : 'Select your date of birth'}
      </Text>
      <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
    </Pressable>
    {Platform.OS === 'ios' && <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.sheetHeader}>
            <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={styles.hit}>
              <Text style={{ color: colors.textSecondary, fontSize: 16 }}>Cancel</Text>
            </Pressable>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>Date of birth</Text>
            <Pressable accessibilityRole="button" onPress={() => { onChange(formatDate(draft)); setOpen(false); }} style={styles.hit}>
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 16 }}>Done</Text>
            </Pressable>
          </View>
          <DateTimePicker value={draft} mode="date" display="spinner" maximumDate={new Date()}
            themeVariant={resolvedAppearance}
            onChange={(_event, date) => { if (date) setDraft(date); }} style={{ width: '100%', height: 216 }} />
        </View>
      </View>
    </Modal>}
  </>;
}
const styles = StyleSheet.create({
  field: { minHeight: 54, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.40)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hit: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
});
