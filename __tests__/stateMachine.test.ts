import {
  ALLOWED_STATUS_TRANSITIONS,
  assertTransition,
  canTransition,
  nextStep,
  prevStep,
  STEP_ORDER,
  stepForRequiredFields,
} from '~/domain/kyc';
import type { KycStatus } from '~/domain/kyc';

describe('canTransition / ALLOWED_STATUS_TRANSITIONS', () => {
  it('returns true for every declared allowed edge', () => {
    const entries = Object.entries(ALLOWED_STATUS_TRANSITIONS) as [KycStatus, KycStatus[]][];
    for (const [from, tos] of entries) {
      for (const to of tos) {
        expect(canTransition(from, to)).toBe(true);
      }
    }
  });

  it('returns false for representative illegal edges', () => {
    expect(canTransition('not_started', 'submitted')).toBe(false); // must pass through draft
    expect(canTransition('draft', 'approved')).toBe(false); // must pass through submitted
    expect(canTransition('submitted', 'draft')).toBe(false);
    expect(canTransition('approved', 'draft')).toBe(false); // terminal
    expect(canTransition('rejected', 'submitted')).toBe(false); // terminal
  });
});

describe('assertTransition', () => {
  it('does not throw on allowed edges (incl. draft->draft autosave)', () => {
    expect(() => assertTransition('draft', 'draft')).not.toThrow();
    expect(() => assertTransition('not_started', 'draft')).not.toThrow();
    expect(() => assertTransition('submitted', 'approved')).not.toThrow();
    expect(() => assertTransition('requires_more_info', 'submitted')).not.toThrow();
  });

  it('throws a typed error on an illegal edge', () => {
    expect(() => assertTransition('approved', 'draft')).toThrow(
      'ILLEGAL_KYC_TRANSITION:approved->draft',
    );
  });
});

describe('step routing', () => {
  it('routes to the earliest step (by STEP_ORDER) among required fields', () => {
    expect(stepForRequiredFields(['document.documentNumber', 'address.line1'])).toBe('address');
    expect(stepForRequiredFields(['document.type'])).toBe('document');
    expect(stepForRequiredFields(['personalInfo.nationality', 'address.city'])).toBe('personal_info');
  });

  it('falls back to personal_info for an empty list', () => {
    expect(stepForRequiredFields([])).toBe('personal_info');
  });

  it('nextStep / prevStep advance and clamp at the ends', () => {
    expect(STEP_ORDER[0]).toBe('personal_info');
    expect(nextStep('personal_info')).toBe('address');
    expect(nextStep('status')).toBe('status'); // clamp at end
    expect(prevStep('address')).toBe('personal_info');
    expect(prevStep('personal_info')).toBe('personal_info'); // clamp at start
  });
});
