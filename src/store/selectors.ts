// Selectors so screens subscribe to the minimum slice they render.
//
// Primitive/stable-ref selectors below can be passed to `useKycStore` directly.
// The two that build a NEW object/array each call (`selectBootstrapResult`,
// `selectMissingFields`) MUST be wrapped in `useShallow` at the call site — Zustand
// compares with Object.is, so a fresh reference every render = infinite re-render loop.

import {
  missingRequiredFields,
  type KycApplication,
  type KycRequiredField,
  type KycStatus,
  type KycStep,
} from '~/domain/kyc';
import type { AsyncResult } from '~/utils';

import type { KycState } from './kycStore';

export const selectCurrentStep = (s: KycState): KycStep => s.currentStep;

export const selectServerStatus = (s: KycState): KycStatus => s.server?.status ?? 'not_started';

export const selectIsBusy = (s: KycState): boolean =>
  s.phase === 'loading' || s.phase === 'saving' || s.phase === 'submitting' || s.phase === 'polling';

export const selectMissingFields = (s: KycState): KycRequiredField[] =>
  s.draft ? missingRequiredFields(s.draft) : [];

export const selectDroppedLocalChanges = (s: KycState): boolean => s.droppedLocalChanges;

export const selectPollAttempts = (s: KycState): number => s.pollAttempts;

/** The bootstrap (resume + reconcile) operation as a compact async envelope for the UI. */
export const selectBootstrapResult = (s: KycState): AsyncResult<KycApplication> => ({
  loading: s.phase === 'loading',
  response: s.server,
  error: s.phase === 'error' ? s.lastError : null,
});
