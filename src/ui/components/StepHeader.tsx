import { StyleSheet, Text, View } from 'react-native';

import type { KycStep } from '~/domain/kyc';

import { colors, spacing } from '../theme';

const TITLES: Record<KycStep, string> = {
  personal_info: 'Personal information',
  address: 'Residential address',
  document: 'Identity document',
  review: 'Review & submit',
  status: 'Verification status',
};

// Steps that show "Step X of N" progress (the status screen is an outcome, not a step).
const PROGRESS_STEPS: KycStep[] = ['personal_info', 'address', 'document', 'review'];

export function StepHeader({ step }: { step: KycStep }) {
  const index = PROGRESS_STEPS.indexOf(step);
  return (
    <View style={styles.header}>
      {index >= 0 ? (
        <Text style={styles.progress}>
          Step {index + 1} of {PROGRESS_STEPS.length}
        </Text>
      ) : null}
      <Text style={styles.title}>{TITLES[step]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: spacing.lg },
  progress: { color: colors.primary, fontSize: 13, fontWeight: '600', marginBottom: spacing.xs },
  title: { color: colors.text, fontSize: 24, fontWeight: '700' },
});
