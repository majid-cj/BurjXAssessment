import { yupResolver } from '@hookform/resolvers/yup';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { documentSchema, type KycDocument, type KycDocumentType } from '~/domain/kyc';
import { useKycStore } from '~/store/appStore';

import { Button } from '../components/Button';
import { DocumentCapture } from '../components/DocumentCapture';
import { FormField } from '../components/FormField';
import { ScreenLayout } from '../components/ScreenLayout';
import { StepHeader } from '../components/StepHeader';
import { colors, radius, spacing } from '../theme';

const DOC_TYPES: { value: KycDocumentType; label: string }[] = [
  { value: 'passport', label: 'Passport' },
  { value: 'national_id', label: 'National ID' },
  { value: 'drivers_license', label: "Driver's license" },
];

export function DocumentScreen() {
  const draft = useKycStore((s) => s.draft);
  const updateField = useKycStore((s) => s.updateField);
  const phase = useKycStore((s) => s.phase);

  const [documentImageUri, setDocumentImageUri] = useState<string | undefined>(
    draft?.document?.documentImageUri,
  );

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
    // Pin the generic to KycDocument so `type` may be undefined while unselected
    // (DeepPartial default values) without conflicting with the resolver's required type.
  } = useForm<KycDocument>({
    resolver: yupResolver(documentSchema),
    defaultValues: {
      type: draft?.document?.type,
      documentNumber: draft?.document?.documentNumber ?? '',
    },
  });

  const onSubmit = handleSubmit((values) => {
    // `values` comes from the schema (no image field); attach the captured URI alongside.
    void updateField({ document: { ...values, documentImageUri } });
  });

  return (
    <ScreenLayout
      footer={
        <Button
          title={phase === 'saving' ? 'Saving…' : 'Save & continue'}
          onPress={onSubmit}
          disabled={phase === 'saving'}
        />
      }
    >
      <StepHeader step="document" />

      <Text style={styles.label}>Document type</Text>
      <Controller
        control={control}
        name="type"
        render={({ field: { value, onChange } }) => (
          <View style={styles.typeRow}>
            {DOC_TYPES.map((doc) => {
              const active = value === doc.value;
              return (
                <Pressable
                  key={doc.value}
                  onPress={() => onChange(doc.value)}
                  accessibilityRole="button"
                  style={[styles.chip, active ? styles.chipActive : null]}
                >
                  <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>
                    {doc.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      />
      {errors.type ? <Text style={styles.error}>{errors.type.message}</Text> : null}

      <View style={styles.spacer} />
      <DocumentCapture
        imageUri={documentImageUri}
        onScanned={({ uri, documentNumber }) => {
          setDocumentImageUri(uri);
          if (documentNumber) {
            setValue('documentNumber', documentNumber, { shouldValidate: true, shouldDirty: true });
          }
        }}
      />

      <FormField
        control={control}
        name="documentNumber"
        label="Document number"
        placeholder="REJECT / MOREINFO / FAIL drive demo outcomes"
        autoCapitalize="characters"
        error={errors.documentNumber?.message}
      />
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  label: { color: colors.muted, fontSize: 13, marginBottom: spacing.xs },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBg,
  },
  chipActive: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
  chipText: { color: colors.muted, fontSize: 14 },
  chipTextActive: { color: colors.primary, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 13, marginTop: spacing.xs },
  spacer: { height: spacing.md },
});
