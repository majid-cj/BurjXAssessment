// Pure state machine: allowed lifecycle transitions + wizard step routing.
// No React, no RN, no service imports. Fully unit-testable in isolation.

import type { KycRequiredField, KycStatus, KycStep } from './types';

/**
 * Allowed lifecycle transitions. `approved`/`rejected` are terminal.
 * `draft -> draft` is permitted (repeated autosave).
 */
export const ALLOWED_STATUS_TRANSITIONS: Record<KycStatus, KycStatus[]> = {
  not_started: ['draft'],
  draft: ['draft', 'submitted'], // draft -> draft = repeated autosave
  submitted: ['approved', 'rejected', 'requires_more_info'],
  requires_more_info: ['submitted'], // resubmit after fixing
  approved: [], // terminal
  rejected: [], // terminal
};

export function canTransition(from: KycStatus, to: KycStatus): boolean {
  return ALLOWED_STATUS_TRANSITIONS[from].includes(to);
}

/** Throws a typed error on an illegal transition. The store guards every status change with this. */
export function assertTransition(from: KycStatus, to: KycStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(`ILLEGAL_KYC_TRANSITION:${from}->${to}`);
  }
}

/** Linear wizard order. The index is the resume target persisted by the client. */
export const STEP_ORDER: KycStep[] = ['personal_info', 'address', 'document', 'review', 'status'];

/** Maps each individually-requestable field to the step that collects it. */
export const FIELD_TO_STEP: Record<KycRequiredField, KycStep> = {
  'personalInfo.legalName': 'personal_info',
  'personalInfo.dateOfBirth': 'personal_info',
  'personalInfo.nationality': 'personal_info',
  'address.country': 'address',
  'address.city': 'address',
  'address.line1': 'address',
  'document.type': 'document',
  'document.documentNumber': 'document',
};

/**
 * Route to the EARLIEST step (by STEP_ORDER) among the required fields.
 * Interpretation of "first relevant required field" = earliest *step* containing
 * any required field (stable and sensible). Surfaced as an assumption in NOTES.
 */
export function stepForRequiredFields(fields: KycRequiredField[]): KycStep {
  const steps = fields.map((field) => FIELD_TO_STEP[field]);
  return STEP_ORDER.find((step) => steps.includes(step)) ?? 'personal_info';
}

export function nextStep(step: KycStep): KycStep {
  const i = STEP_ORDER.indexOf(step);
  return STEP_ORDER[Math.min(i + 1, STEP_ORDER.length - 1)] ?? step;
}

export function prevStep(step: KycStep): KycStep {
  const i = STEP_ORDER.indexOf(step);
  return STEP_ORDER[Math.max(i - 1, 0)] ?? step;
}
