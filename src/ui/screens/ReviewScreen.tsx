import { Pressable, StyleSheet, Text, View } from 'react-native';

import { missingRequiredFields, type KycStep } from '~/domain/kyc';
import { useKycStore } from '~/store/appStore';

import { Button } from '../components/Button';
import { ScreenLayout } from '../components/ScreenLayout';
import { StepHeader } from '../components/StepHeader';
import { colors, radius, spacing } from '../theme';

// Pencil with a text-presentation selector (U+FE0E) so it renders monochrome and
// takes our accent colour instead of showing as a coloured emoji.
const PENCIL = '✎︎';

function Row({
  label,
  value,
  onEdit,
}: {
  label: string;
  value?: string;
  onEdit: () => void;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.rowRight}>
        <Text style={styles.rowValue}>{value && value.length > 0 ? value : '—'}</Text>
        <Pressable
          onPress={onEdit}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${label}`}
          style={styles.editButton}
        >
          <Text style={styles.editIcon}>{PENCIL}</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function ReviewScreen() {
  const draft = useKycStore((s) => s.draft);
  const submit = useKycStore((s) => s.submit);
  const goToStep = useKycStore((s) => s.goToStep);
  const phase = useKycStore((s) => s.phase);
  const lastError = useKycStore((s) => s.lastError);

  const missing = draft ? missingRequiredFields(draft) : [];
  const submitting = phase === 'submitting';
  const canSubmit = missing.length === 0 && !submitting;

  // Each field routes back to the wizard step that owns it.
  const edit = (step: KycStep) => () => goToStep(step);

  return (
    <ScreenLayout
      footer={
        <>
          {missing.length > 0 ? (
            <Text style={styles.warn}>Complete every field before submitting.</Text>
          ) : null}
          {lastError === 'NETWORK_ERROR' ? (
            <Text style={styles.warn}>Submission failed (network). Please try again.</Text>
          ) : null}
          <Button
            title={submitting ? 'Submitting…' : 'Submit application'}
            onPress={() => void submit()}
            disabled={!canSubmit}
          />
        </>
      }
    >
      <StepHeader step="review" />
      <View style={styles.card}>
        <Row label="Legal name" value={draft?.personalInfo?.legalName} onEdit={edit('personal_info')} />
        <Row label="Date of birth" value={draft?.personalInfo?.dateOfBirth} onEdit={edit('personal_info')} />
        <Row label="Nationality" value={draft?.personalInfo?.nationality} onEdit={edit('personal_info')} />
        <Row label="Country" value={draft?.address?.country} onEdit={edit('address')} />
        <Row label="City" value={draft?.address?.city} onEdit={edit('address')} />
        <Row label="Address line 1" value={draft?.address?.line1} onEdit={edit('address')} />
        <Row label="Document type" value={draft?.document?.type} onEdit={edit('document')} />
        <Row label="Document number" value={draft?.document?.documentNumber} onEdit={edit('document')} />
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowLabel: { color: colors.muted, fontSize: 14 },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 1,
    marginLeft: spacing.md,
  },
  rowValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  editButton: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryTint,
  },
  editIcon: { color: colors.primary, fontSize: 15 },
  warn: { color: colors.danger, fontSize: 14, marginBottom: spacing.sm },
});
