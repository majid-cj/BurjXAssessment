import { yupResolver } from '@hookform/resolvers/yup';
import { Controller, useForm } from 'react-hook-form';

import { personalInfoSchema } from '~/domain/kyc';
import { COUNTRIES } from '~/data/locations';
import { useKycStore } from '~/store/appStore';
import { maskDate } from '~/utils';

import { Button } from '../components/Button';
import { FormField } from '../components/FormField';
import { ScreenLayout } from '../components/ScreenLayout';
import { Select } from '../components/Select';
import { StepHeader } from '../components/StepHeader';

export function PersonalInfoScreen() {
  const draft = useKycStore((s) => s.draft);
  const updateField = useKycStore((s) => s.updateField);
  const phase = useKycStore((s) => s.phase);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(personalInfoSchema),
    defaultValues: {
      legalName: draft?.personalInfo?.legalName ?? '',
      dateOfBirth: draft?.personalInfo?.dateOfBirth ?? '',
      nationality: draft?.personalInfo?.nationality ?? '',
    },
  });

  const onSubmit = handleSubmit((values) => {
    void updateField({ personalInfo: values });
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
      <StepHeader step="personal_info" />
      <FormField
        control={control}
        name="legalName"
        label="Full legal name"
        placeholder="Jane Doe"
        autoCapitalize="words"
        error={errors.legalName?.message}
      />
      <FormField
        control={control}
        name="dateOfBirth"
        label="Date of birth"
        placeholder="YYYY-MM-DD"
        autoCapitalize="none"
        keyboardType="number-pad"
        maxLength={10}
        format={maskDate}
        error={errors.dateOfBirth?.message}
      />
      <Controller
        control={control}
        name="nationality"
        render={({ field: { value, onChange } }) => (
          <Select
            label="Nationality"
            placeholder="Select your nationality"
            value={value}
            options={COUNTRIES}
            error={errors.nationality?.message}
            onSelect={onChange}
          />
        )}
      />
    </ScreenLayout>
  );
}
