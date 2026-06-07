# Spec — Validation (yup + react-hook-form)

One schema per step. RHF binds via `yupResolver(schema)`. Domain also exposes `validateStep` and
`missingRequiredFields` so the store/Review screen can validate without rendering.

## Schemas (`src/domain/kyc/validation.ts`)
```ts
import * as yup from 'yup';

export const personalInfoSchema = yup.object({
  legalName:   yup.string().trim().min(2, 'Enter your full legal name').required('Legal name is required'),
  dateOfBirth: yup.string().required('Date of birth is required')
                  .matches(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
                  .test('age', 'Must be 18 or older', (v) => !!v && isAtLeast18(v)),
  nationality: yup.string().trim().required('Nationality is required'),
}).required();

export const addressSchema = yup.object({
  country: yup.string().trim().required('Country is required'),
  city:    yup.string().trim().required('City is required'),
  line1:   yup.string().trim().min(3, 'Enter a valid street address').required('Address line 1 is required'),
}).required();

export const documentSchema = yup.object({
  type: yup.mixed<'passport'|'national_id'|'drivers_license'>()
           .oneOf(['passport','national_id','drivers_license'], 'Select a document type')
           .required('Document type is required'),
  documentNumber: yup.string().trim().min(3, 'Enter a valid document number').required('Document number is required'),
}).required();
```

## Step → schema map + validateStep
```ts
const STEP_SCHEMA = {
  personal_info: personalInfoSchema,
  address: addressSchema,
  document: documentSchema,
} as const;

export function validateStep(step: KycStep, data: unknown):
  { valid: boolean; errors: Record<string, string> } {
  const schema = STEP_SCHEMA[step as keyof typeof STEP_SCHEMA];
  if (!schema) return { valid: true, errors: {} }; // review/status have no form
  try {
    schema.validateSync(data, { abortEarly: false });
    return { valid: true, errors: {} };
  } catch (e) {
    const errors: Record<string, string> = {};
    if (e instanceof yup.ValidationError) {
      for (const inner of e.inner) if (inner.path) errors[inner.path] = inner.message;
    }
    return { valid: false, errors };
  }
}
```

## missingRequiredFields (used by Review + status)
```ts
export function missingRequiredFields(app: KycApplication): KycRequiredField[] {
  const out: KycRequiredField[] = [];
  if (!app.personalInfo?.legalName)   out.push('personalInfo.legalName');
  if (!app.personalInfo?.dateOfBirth) out.push('personalInfo.dateOfBirth');
  if (!app.personalInfo?.nationality) out.push('personalInfo.nationality');
  if (!app.address?.country) out.push('address.country');
  if (!app.address?.city)    out.push('address.city');
  if (!app.address?.line1)   out.push('address.line1');
  if (!app.document?.type)           out.push('document.type');
  if (!app.document?.documentNumber) out.push('document.documentNumber');
  return out;
}
```

## RHF wiring (in each screen)
```ts
const { control, handleSubmit, formState: { errors } } = useForm({
  resolver: yupResolver(personalInfoSchema),
  defaultValues: store.draft?.personalInfo ?? { legalName:'', dateOfBirth:'', nationality:'' },
});
const onSubmit = handleSubmit((values) => store.updateField({ personalInfo: values }));
```

## Tests (`validation.test.ts`)
- Each schema: a valid object passes; each missing/invalid field reports the right path+message.
- `validateStep('document', { type:'passport', documentNumber:'' })` → invalid, error on `documentNumber`.
- `missingRequiredFields` on partial app returns exactly the empty fields.
- Keep `isAtLeast18` pure and test a boundary case.
