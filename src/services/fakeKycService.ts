// Local async implementation of the four PDF service functions. Deterministic,
// idempotent, bounded. No network, no keys. Easy to swap for a real adapter later
// (same signatures — see the `KycService` contract / the `fakeKycService` object).
//
// Determinism is keyed off `document.documentNumber` (trimmed + uppercased):
//   FAIL     -> submit() throws NETWORK_ERROR, status unchanged (retry works)
//   REJECT   -> resolves to `rejected` (+ rejectionReason)
//   MOREINFO -> resolves to `requires_more_info` (+ requiredFields)
//   <other>  -> resolves to `approved`

import type { KycApplication, KycRequiredField, KycService, KycStatus } from '~/domain/kyc';

const DEFAULT_LATENCY_MS = 300;
const POLLS_BEFORE_RESOLVE = 2;
const LOCKED_STATUSES: KycStatus[] = ['submitted', 'approved', 'rejected'];
const MORE_INFO_FIELDS: KycRequiredField[] = ['address.line1'];

// Simulated network latency. Mutable so tests can zero it out via __setLatency,
// while the app keeps the realistic default for the demo.
let latencyMs = DEFAULT_LATENCY_MS;
const delay = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, latencyMs));

const nowIso = (): string => new Date().toISOString();

function freshServerState(): KycApplication {
  return {
    id: 'app_local',
    status: 'not_started',
    currentStep: 'personal_info',
    updatedAt: new Date(0).toISOString(),
  };
}

// --- Module ("server") state -------------------------------------------------
let serverState: KycApplication = freshServerState();
const submitIdempotency = new Map<string, KycApplication>();
let intendedOutcome: KycStatus = 'approved';
let pollsRemaining = 0;

/** Wipe the simulated backend back to a brand-new application (keeps latency setting). */
function clearServerState(): void {
  serverState = freshServerState();
  submitIdempotency.clear();
  intendedOutcome = 'approved';
  pollsRemaining = 0;
}

// --- The four PDF functions --------------------------------------------------

export async function fetchKycApplication(): Promise<KycApplication> {
  await delay();
  return structuredClone(serverState);
}

export async function saveKycDraft(patch: Partial<KycApplication>): Promise<KycApplication> {
  await delay();
  // Server is source of truth once committed — refuse silent overwrite of locked states.
  if (LOCKED_STATUSES.includes(serverState.status)) {
    return structuredClone(serverState); // unchanged; the caller reconciles
  }
  serverState = {
    ...serverState,
    ...patch,
    status: serverState.status === 'not_started' ? 'draft' : serverState.status,
    updatedAt: nowIso(),
  };
  return structuredClone(serverState);
}

export async function submitKycApplication(applicationId: string): Promise<KycApplication> {
  await delay();

  // Idempotent by application id: re-submitting returns the stored result rather
  // than re-deciding — prevents a double-submit on retry from changing the outcome.
  const stored = submitIdempotency.get(applicationId);
  if (stored) return structuredClone(stored);

  const code = (serverState.document?.documentNumber ?? '').trim().toUpperCase();
  if (code === 'FAIL') {
    // Status left unchanged so the user can fix the document and retry.
    throw new Error('NETWORK_ERROR');
  }

  intendedOutcome =
    code === 'REJECT' ? 'rejected' : code === 'MOREINFO' ? 'requires_more_info' : 'approved';
  pollsRemaining = POLLS_BEFORE_RESOLVE; // resolves after a couple of polls

  serverState = { ...serverState, status: 'submitted', updatedAt: nowIso() };
  submitIdempotency.set(applicationId, structuredClone(serverState));
  return structuredClone(serverState);
}

export async function pollKycStatus(): Promise<KycApplication> {
  await delay();
  if (serverState.status !== 'submitted') {
    return structuredClone(serverState); // already terminal -> caller stops polling
  }
  if (pollsRemaining > 0) {
    pollsRemaining -= 1;
    return structuredClone(serverState); // still verifying
  }

  const resolved: KycApplication = {
    ...serverState,
    status: intendedOutcome,
    updatedAt: nowIso(),
    ...(intendedOutcome === 'rejected'
      ? { rejectionReason: 'Document could not be verified.' }
      : {}),
    ...(intendedOutcome === 'requires_more_info'
      ? { requiredFields: [...MORE_INFO_FIELDS] }
      : {}),
  };
  serverState = resolved;
  if (intendedOutcome === 'requires_more_info') {
    // Fixing the requested fields and resubmitting is a NEW submission, so drop the
    // idempotency record keyed on this id (allowed transition: requires_more_info -> submitted).
    submitIdempotency.delete(resolved.id);
  }
  return structuredClone(resolved);
}

/**
 * Discard the committed application so the next `fetchKycApplication` returns a fresh
 * not_started state — the simulated equivalent of creating a new application after a
 * terminal outcome. Called by the store's `reset()` (e.g. "Start over").
 */
export function startNewApplication(): void {
  clearServerState();
}

/** The functions bundled as the `KycService` contract a real adapter would also satisfy. */
export const fakeKycService: KycService = {
  fetchKycApplication,
  saveKycDraft,
  submitKycApplication,
  pollKycStatus,
  startNewApplication,
};

// --- Test-only helpers (prefixed `__`; never used by app code) ----------------

export function __resetFakeService(): void {
  clearServerState();
  latencyMs = DEFAULT_LATENCY_MS;
}

/** Override simulated latency. Tests set 0 to run fast; the app keeps the default. */
export function __setLatency(ms: number): void {
  latencyMs = ms;
}

export function __seedServer(seed: Partial<KycApplication>): void {
  serverState = { ...serverState, ...seed };
}
