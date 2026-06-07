import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../theme';

interface SelectProps {
  label: string;
  placeholder: string;
  options: string[];
  value?: string;
  onSelect: (value: string) => void;
  error?: string;
  disabled?: boolean;
}

/** Labelled dropdown: taps open a modal list, selecting closes it and reports the value. */
export function Select({
  label,
  placeholder,
  options,
  value,
  onSelect,
  error,
  disabled = false,
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const hasValue = value !== undefined && value.length > 0;

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled, expanded: open }}
        onPress={() => {
          if (!disabled) setOpen(true);
        }}
        style={[
          styles.control,
          error ? styles.controlError : null,
          disabled ? styles.controlDisabled : null,
        ]}
      >
        <Text style={[styles.value, hasValue ? null : styles.placeholder]} numberOfLines={1}>
          {hasValue ? value : placeholder}
        </Text>
        <Text style={styles.chevron}>▾</Text>
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          {/* Stop taps inside the sheet from closing it. */}
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <Text style={styles.sheetTitle}>{label}</Text>
            <FlatList
              data={options}
              keyExtractor={(item) => item}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              renderItem={({ item }) => {
                const selected = item === value;
                return (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      onSelect(item);
                      setOpen(false);
                    }}
                    style={styles.option}
                  >
                    <Text style={[styles.optionText, selected ? styles.optionTextSelected : null]}>
                      {item}
                    </Text>
                    {selected ? <Text style={styles.check}>✓</Text> : null}
                  </Pressable>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: spacing.md },
  label: { color: colors.muted, fontSize: 13, marginBottom: spacing.xs },
  control: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.inputBg,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  controlError: { borderColor: colors.danger },
  controlDisabled: { opacity: 0.5 },
  value: { color: colors.text, fontSize: 16, flexShrink: 1 },
  placeholder: { color: colors.muted },
  chevron: { color: colors.muted, fontSize: 14, marginLeft: spacing.sm },
  error: { color: colors.danger, fontSize: 13, marginTop: spacing.xs },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    maxHeight: '70%',
    overflow: 'hidden',
  },
  sheetTitle: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  optionText: { color: colors.text, fontSize: 16 },
  optionTextSelected: { color: colors.primary, fontWeight: '600' },
  check: { color: colors.primary, fontSize: 16 },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
});
