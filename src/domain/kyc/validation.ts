// Validation: one yup schema per step + framework-free helpers the store/Review
// screen can call without rendering. Pure (no React); RHF binds via yupResolver.

import * as yup from 'yup';

import type { KycApplication, KycRequiredField, KycStep } from './types';

/**
 * Pure age check for a YYYY-MM-DD date of birth. Returns false for malformed or
 * impossible dates. `now` is injectable so the boundary is deterministically testable.
 */
export function isAtLeast18(isoDate: string, now: Date = new Date()): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return false;
  const [, y, mo, d] = match;
  if (!y || !mo || !d) return false;

  const year = Number(y);
  const month = Number(mo);
  const day = Number(d);

  const dob = new Date(Date.UTC(year, month - 1, day));
  // Reject rollover dates (e.g. 2021-02-30 -> March 2).
  if (
    dob.getUTCFullYear() !== year ||
    dob.getUTCMonth() !== month - 1 ||
    dob.getUTCDate() !== day
  ) {
    return false;
  }

  // The latest DOB that is still >= 18 today.
  const cutoff = Date.UTC(now.getUTCFullYear() - 18, now.getUTCMonth(), now.getUTCDate());
  return dob.getTime() <= cutoff;
}

export const personalInfoSchema = yup
  .object({
    legalName: yup
      .string()
      .trim()
      .min(2, 'Enter your full legal name')
      .required('Legal name is required'),
    dateOfBirth: yup
      .string()
      .required('Date of birth is required')
      .matches(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
      .test('age', 'Must be 18 or older', (value) => !!value && isAtLeast18(value)),
    nationality: yup.string().trim().required('Nationality is required'),
  })
  .required();

export const addressSchema = yup
  .object({
    country: yup.string().trim().required('Country is required'),
    city: yup.string().trim().required('City is required'),
    line1: yup
      .string()
      .trim()
      .min(3, 'Enter a valid street address')
      .required('Address line 1 is required'),
  })
  .required();

export const documentSchema = yup
  .object({
    type: yup
      .mixed<'passport' | 'national_id' | 'drivers_license'>()
      .oneOf(['passport', 'national_id', 'drivers_license'], 'Select a document type')
      .required('Document type is required'),
    documentNumber: yup
      .string()
      .trim()
      .min(3, 'Enter a valid document number')
      .required('Document number is required'),
  })
  .required();

const STEP_SCHEMA: Record<string, yup.Schema | undefined> = {
  personal_info: personalInfoSchema,
  address: addressSchema,
  document: documentSchema,
};

/**
 * Validate the data for a given step. `review`/`status` have no form, so they pass.
 * Errors are keyed by the schema field name (e.g. `legalName`).
 */
export function validateStep(
  step: KycStep,
  data: unknown,
): { valid: boolean; errors: Record<string, string> } {
  const schema = STEP_SCHEMA[step];
  if (!schema) return { valid: true, errors: {} }; // review / status have no form

  try {
    schema.validateSync(data, { abortEarly: false });
    return { valid: true, errors: {} };
  } catch (error) {
    const errors: Record<string, string> = {};
    if (error instanceof yup.ValidationError) {
      for (const inner of error.inner) {
        if (inner.path) errors[inner.path] = inner.message;
      }
    }
    return { valid: false, errors };
  }
}

/** Which required fields are still empty on an application (used by Review + routing). */
export function missingRequiredFields(app: KycApplication): KycRequiredField[] {
  const out: KycRequiredField[] = [];
  if (!app.personalInfo?.legalName) out.push('personalInfo.legalName');
  if (!app.personalInfo?.dateOfBirth) out.push('personalInfo.dateOfBirth');
  if (!app.personalInfo?.nationality) out.push('personalInfo.nationality');
  if (!app.address?.country) out.push('address.country');
  if (!app.address?.city) out.push('address.city');
  if (!app.address?.line1) out.push('address.line1');
  if (!app.document?.type) out.push('document.type');
  if (!app.document?.documentNumber) out.push('document.documentNumber');
  return out;
}
