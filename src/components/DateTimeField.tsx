import Ionicons from '@expo/vector-icons/Ionicons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Keyboard, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppearance } from '../context/AppearanceContext';
import { displayPickerValue, formatPickerValue, initialPickerValue, parsePickerDate, type DateTimeFieldProps } from '../lib/dateTimeField';

export default function DateTimeField(props: DateTimeFieldProps) {
  const { mode, label, value, onChange, disabled = false, clearable = false, height = 48 } = props;
  const { colors, resolvedAppearance } = useAppearance();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => initialPickerValue(props));

  const min = mode === 'date' && props.minimumDate ? parsePickerDate(props.minimumDate) : undefined;
  const max = mode === 'date' && props.maximumDate ? parsePickerDate(props.maximumDate) : undefined;
  const bounds = { minimumDate: min, maximumDate: max };

  function show() {
    if (disabled) return;
    Keyboard.dismiss();
    const start = initialPickerValue(props);
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        mode,
        value: start,
        display: 'default',
        ...bounds,
        onValueChange: (_event, next) => {
          if (next) onChange(formatPickerValue(next, mode));
        },
      });
      return;
    }
    setDraft(start);
    setOpen(true);
  }
  function apply() {
    if (disabled) { setOpen(false); return; }
    onChange(formatPickerValue(draft, mode));
    setOpen(false);
  }

  const display = displayPickerValue(value, mode);
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={label + (display ? ', ' + display : ', choose ' + mode)}
        accessibilityState={{ disabled }} disabled={disabled} onPress={show}
        style={[styles.field, { minHeight: height, backgroundColor: colors.surfaceSecondary, borderColor: colors.border, opacity: disabled ? 0.5 : 1 }]}>
        <Ionicons name={mode === 'date' ? 'calendar-outline' : 'time-outline'} size={19} color={colors.primary} />
        <Text style={{ flex: 1, color: display ? colors.text : colors.textSecondary, fontSize: 16 }}>
          {display || props.placeholder || (mode === 'date' ? 'Select date' : 'Select time')}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
      </Pressable>
      {clearable && !!value && (
        <Pressable accessibilityRole="button" accessibilityLabel={'Clear ' + label.toLowerCase()} disabled={disabled}
          onPress={() => onChange('')} style={styles.clear}>
          <Ionicons name="close-circle-outline" size={23} color={colors.textSecondary} />
        </Pressable>
      )}
      {Platform.OS === 'ios' && open && (
        <Modal transparent animationType="slide" visible onRequestClose={() => setOpen(false)}>
          <View style={styles.backdrop}>
            <SafeAreaView edges={['bottom', 'left', 'right']} style={[styles.sheet, { backgroundColor: colors.surface }]}>
              <View accessibilityViewIsModal>
                <View style={styles.header}>
                  <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={styles.action}>
                    <Text style={{ color: colors.textSecondary, fontSize: 16 }}>Cancel</Text>
                  </Pressable>
                  <Text accessibilityRole="header" style={{ flex: 1, textAlign: 'center', color: colors.text, fontSize: 16, fontWeight: '700' }}>{label}</Text>
                  <Pressable accessibilityRole="button" onPress={apply} style={styles.action}>
                    <Text style={{ color: colors.primary, fontSize: 16, fontWeight: '700' }}>Done</Text>
                  </Pressable>
                </View>
                <DateTimePicker mode={mode} value={draft} display="spinner" themeVariant={resolvedAppearance}
                  {...bounds} onValueChange={(_event, next) => { if (next) setDraft(next); }}
                  style={{ width: '100%', height: 216 }} />
              </View>
            </SafeAreaView>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, width: '100%' },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  clear: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
});
