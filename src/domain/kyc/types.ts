// Domain contracts for the KYC onboarding flow.
//
// Two orthogonal axes are kept deliberately separate (see specs/state-machine.md):
//   - KycStatus  — application lifecycle, owned by the (fake) service. Domain source of truth.
//   - KycStep    — wizard position, owned by the client. Persisted so we can resume.
//   - AsyncPhase — operational state of the current network op. NEVER conflated with KycStatus.

/** Application lifecycle status — owned by the service. */
export type KycStatus =
  | 'not_started'
  | 'draft'
  | 'submitted'
  | 'approved'
  | 'rejected'
  | 'requires_more_info';

/** Wizard position — owned by the client, persisted for resume. */
export type KycStep = 'personal_info' | 'address' | 'document' | 'review' | 'status';

/** Supported identity document types. */
export type KycDocumentType = 'passport' | 'national_id' | 'drivers_license';

/**
 * Dotted paths to the individually-requestable fields. Used by `requires_more_info`
 * routing (which step to send the user back to) and by `missingRequiredFields`.
 */
export type KycRequiredField =
  | 'personalInfo.legalName'
  | 'personalInfo.dateOfBirth'
  | 'personalInfo.nationality'
  | 'address.country'
  | 'address.city'
  | 'address.line1'
  | 'document.type'
  | 'document.documentNumber';

export interface PersonalInfo {
  legalName: string;
  dateOfBirth: string; // ISO date, YYYY-MM-DD
  nationality: string;
}

export interface Address {
  country: string;
  city: string;
  line1: string;
}

export interface KycDocument {
  type: KycDocumentType;
  documentNumber: string;
  /** Local URI of the captured document image (on-device only in this simulation). */
  documentImageUri?: string;
}

/**
 * The full application record. Optional sections start empty and fill in as the
 * user advances through the wizard. `updatedAt` is an ISO string (matches the PDF
 * contract) and drives last-write-wins reconciliation in the draft window.
 */
export interface KycApplication {
  id: string;
  status: KycStatus;
  currentStep: KycStep;
  updatedAt: string; // ISO 8601
  personalInfo?: PersonalInfo;
  address?: Address;
  document?: KycDocument;
  /** Present when status is `requires_more_info`. */
  requiredFields?: KycRequiredField[];
  /** Present when status is `rejected`. Must contain no PII. */
  rejectionReason?: string;
}

/**
 * The service contract (the four PDF functions). The fake service implements this;
 * a real adapter would implement the same signatures.
 */
export interface KycService {
  fetchKycApplication(): Promise<KycApplication>;
  saveKycDraft(patch: Partial<KycApplication>): Promise<KycApplication>;
  submitKycApplication(applicationId: string): Promise<KycApplication>;
  pollKycStatus(): Promise<KycApplication>;
  /**
   * Discard the committed application and begin a fresh one. Lets the user start
   * over after a terminal outcome (a real adapter would create a new application id
   * server-side). Optional so adapters that don't support it still satisfy the contract.
   */
  startNewApplication?(): void | Promise<void>;
}

// ---------------------------------------------------------------------------
// Internal types (not part of the PDF contract) — operational/telemetry state.
// ---------------------------------------------------------------------------

/**
 * Operational state of the current network operation. Deliberately separate from
 * KycStatus so "network busy" is never confused with a business outcome
 * (e.g. `error` is a network failure, not `rejected`).
 */
export type AsyncPhase = 'idle' | 'loading' | 'saving' | 'submitting' | 'polling' | 'error';

/** How a local/server conflict was resolved — surfaced for telemetry and tests. */
export type ConflictResolution = 'local_wins' | 'server_wins' | 'merged_more_info' | 'no_local';

/** Result of reconciling a local draft against the server application. */
export interface ReconcileResult {
  application: KycApplication;
  step: KycStep;
  resolution: ConflictResolution;
  /** True when local edits were intentionally dropped — UI must surface, not hide. */
  droppedLocalChanges: boolean;
}
