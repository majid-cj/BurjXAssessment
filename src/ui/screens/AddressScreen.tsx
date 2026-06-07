import { yupResolver } from '@hookform/resolvers/yup';
import { Controller, useForm } from 'react-hook-form';

import { addressSchema } from '~/domain/kyc';
import { COUNTRIES, citiesForCountry } from '~/data/locations';
import { useKycStore } from '~/store/appStore';

import { Button } from '../components/Button';
import { FormField } from '../components/FormField';
import { ScreenLayout } from '../components/ScreenLayout';
import { Select } from '../components/Select';
import { StepHeader } from '../components/StepHeader';

export function AddressScreen() {
  const draft = useKycStore((s) => s.draft);
  const updateField = useKycStore((s) => s.updateField);
  const phase = useKycStore((s) => s.phase);

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(addressSchema),
    defaultValues: {
      country: draft?.address?.country ?? '',
      city: draft?.address?.city ?? '',
      line1: draft?.address?.line1 ?? '',
    },
  });

  const selectedCountry = watch('country');
  const cityOptions = citiesForCountry(selectedCountry);

  const onSubmit = handleSubmit((values) => {
    void updateField({ address: values });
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
      <StepHeader step="address" />

      <Controller
        control={control}
        name="country"
        render={({ field: { value, onChange } }) => (
          <Select
            label="Country"
            placeholder="Select a country"
            value={value}
            options={COUNTRIES}
            error={errors.country?.message}
            onSelect={(country) => {
              onChange(country);
              // Reselecting a country clears the dependent city selection.
              setValue('city', '', { shouldDirty: true });
            }}
          />
        )}
      />

      <Controller
        control={control}
        name="city"
        render={({ field: { value, onChange } }) => (
          <Select
            label="City"
            placeholder={selectedCountry ? 'Select a city' : 'Select a country first'}
            value={value}
            options={cityOptions}
            disabled={!selectedCountry}
            error={errors.city?.message}
            onSelect={onChange}
          />
        )}
      />

      <FormField
        control={control}
        name="line1"
        label="Address line 1"
        placeholder="123 Example Road"
        autoCapitalize="words"
        error={errors.line1?.message}
      />
    </ScreenLayout>
  );
}
