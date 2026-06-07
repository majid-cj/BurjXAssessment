import {
  isAtLeast18,
  missingRequiredFields,
  personalInfoSchema,
  validateStep,
} from '~/domain/kyc';
import type { KycApplication } from '~/domain/kyc';

describe('isAtLeast18', () => {
  const now = new Date('2026-06-07T00:00:00.000Z');

  it('is true exactly on the 18th birthday', () => {
    expect(isAtLeast18('2008-06-07', now)).toBe(true);
  });

  it('is false one day short of 18', () => {
    expect(isAtLeast18('2008-06-08', now)).toBe(false);
  });

  it('is false for malformed or impossible dates', () => {
    expect(isAtLeast18('not-a-date', now)).toBe(false);
    expect(isAtLeast18('2021-02-30', now)).toBe(false); // rollover date
  });
});

describe('personalInfoSchema', () => {
  it('accepts a valid object', () => {
    expect(() =>
      personalInfoSchema.validateSync(
        { legalName: 'Jane Doe', dateOfBirth: '1990-01-01', nationality: 'AE' },
        { abortEarly: false },
      ),
    ).not.toThrow();
  });
});

describe('validateStep', () => {
  it('reports a path+message for each missing personal_info field', () => {
    const { valid, errors } = validateStep('personal_info', {
      legalName: '',
      dateOfBirth: '',
      nationality: '',
    });
    expect(valid).toBe(false);
    expect(errors.legalName).toBeDefined();
    expect(errors.dateOfBirth).toBeDefined();
    expect(errors.nationality).toBeDefined();
  });

  it('flags an underage date of birth on the right field', () => {
    const { valid, errors } = validateStep('personal_info', {
      legalName: 'Jane Doe',
      dateOfBirth: '2020-01-01',
      nationality: 'AE',
    });
    expect(valid).toBe(false);
    expect(errors.dateOfBirth).toBe('Must be 18 or older');
  });

  it('document: empty number is invalid with the error on documentNumber only', () => {
    const { valid, errors } = validateStep('document', { type: 'passport', documentNumber: '' });
    expect(valid).toBe(false);
    expect(errors.documentNumber).toBeDefined();
    expect(errors.type).toBeUndefined();
  });

  it('address: a valid object passes with no errors', () => {
    const { valid, errors } = validateStep('address', {
      country: 'AE',
      city: 'Dubai',
      line1: '123 Example Road',
    });
    expect(valid).toBe(true);
    expect(errors).toEqual({});
  });

  it('review / status have no form and always pass', () => {
    expect(validateStep('review', {}).valid).toBe(true);
    expect(validateStep('status', {}).valid).toBe(true);
  });
});

describe('missingRequiredFields', () => {
  it('returns exactly the empty fields', () => {
    const app: KycApplication = {
      id: 'a',
      status: 'draft',
      currentStep: 'address',
      updatedAt: '2026-01-01T00:00:00.000Z',
      personalInfo: { legalName: 'Jane Doe', dateOfBirth: '1990-01-01', nationality: 'AE' },
      // address + document intentionally missing
    };
    expect(missingRequiredFields(app)).toEqual([
      'address.country',
      'address.city',
      'address.line1',
      'document.type',
      'document.documentNumber',
    ]);
  });

  it('returns empty when every required field is present', () => {
    const app: KycApplication = {
      id: 'a',
      status: 'draft',
      currentStep: 'review',
      updatedAt: '2026-01-01T00:00:00.000Z',
      personalInfo: { legalName: 'Jane Doe', dateOfBirth: '1990-01-01', nationality: 'AE' },
      address: { country: 'AE', city: 'Dubai', line1: '123 Example Road' },
      document: { type: 'passport', documentNumber: 'X1234567' },
    };
    expect(missingRequiredFields(app)).toEqual([]);
  });
});
