# Spec — Fake KYC Service

Local async TypeScript implementing the four PDF functions. **Deterministic, idempotent, bounded.**
No network, no keys. Easy to swap for a real adapter later (same signatures).

## Contracts (from the PDF — match exactly)
```ts
export function fetchKycApplication(): Promise<KycApplication>;
export function saveKycDraft(patch: Partial<KycApplication>): Promise<KycApplication>;
export function submitKycApplication(applicationId: string): Promise<KycApplication>;
export function pollKycStatus(): Promise<KycApplication>;
```

## Module state
```ts
const delay = (ms = 300) => new Promise<void>((r) => setTimeout(r, ms));

let serverState: KycApplication = {
  id: 'app_local',
  status: 'not_started',
  currentStep: 'personal_info',
  updatedAt: new Date(0).toISOString(),
};

const submitIdempotency = new Map<string, KycApplication>();
let intendedOutcome: KycStatus = 'approved';
let pollsRemaining = 0;
```

## Deterministic triggers (keyed off `document.documentNumber`)
Normalise: `const code = (serverState.document?.documentNumber ?? '').trim().toUpperCase();`

| Code | Effect |
|---|---|
| `'FAIL'` | `submit` **rejects** with `Error('NETWORK_ERROR')`; status stays `submitted`-free (unchanged) so retry works |
| `'REJECT'` | intended outcome `rejected` + `rejectionReason` |
| `'MOREINFO'` | intended outcome `requires_more_info` + `requiredFields: ['address.line1']` |
| anything else | intended outcome `approved` |

> This mirrors the PDF's pattern (`twoFactorCode === '000000'`). Document the trigger table in NOTES so
> reviewers can reproduce every state.

## Functions
```ts
export async function fetchKycApplication(): Promise<KycApplication> {
  await delay();
  return structuredClone(serverState);
}

export async function saveKycDraft(patch: Partial<KycApplication>): Promise<KycApplication> {
  await delay();
  // Server is source of truth once committed — refuse silent overwrite of locked states.
  if (['submitted', 'approved', 'rejected'].includes(serverState.status)) {
    return structuredClone(serverState); // unchanged; caller reconciles
  }
  serverState = {
    ...serverState,
    ...patch,
    status: serverState.status === 'not_started' ? 'draft' : serverState.status,
    updatedAt: new Date().toISOString(),
  };
  return structuredClone(serverState);
}

export async function submitKycApplication(applicationId: string): Promise<KycApplication> {
  await delay();
  if (submitIdempotency.has(applicationId)) return structuredClone(submitIdempotency.get(applicationId)!);

  const code = (serverState.document?.documentNumber ?? '').trim().toUpperCase();
  if (code === 'FAIL') throw new Error('NETWORK_ERROR'); // status unchanged → retry path

  intendedOutcome =
    code === 'REJECT'   ? 'rejected' :
    code === 'MOREINFO' ? 'requires_more_info' : 'approved';
  pollsRemaining = 2; // resolves after a couple of polls

  serverState = { ...serverState, status: 'submitted', updatedAt: new Date().toISOString() };
  submitIdempotency.set(applicationId, structuredClone(serverState));
  return structuredClone(serverState);
}

export async function pollKycStatus(): Promise<KycApplication> {
  await delay();
  if (serverState.status !== 'submitted') return structuredClone(serverState); // terminal → caller stops
  if (pollsRemaining > 0) { pollsRemaining -= 1; return structuredClone(serverState); }

  const resolved: KycApplication = {
    ...serverState,
    status: intendedOutcome,
    updatedAt: new Date().toISOString(),
    ...(intendedOutcome === 'rejected' ? { rejectionReason: 'Document could not be verified.' } : {}),
    ...(intendedOutcome === 'requires_more_info' ? { requiredFields: ['address.line1'] } : {}),
  };
  serverState = resolved;
  return structuredClone(resolved);
}

// Test-only helpers (prefixed __; never used by app code)
export function __resetFakeService(): void {
  serverState = { id: 'app_local', status: 'not_started', currentStep: 'personal_info', updatedAt: new Date(0).toISOString() };
  submitIdempotency.clear(); intendedOutcome = 'approved'; pollsRemaining = 0;
}
export function __seedServer(s: Partial<KycApplication>): void {
  serverState = { ...serverState, ...s };
}
```

## Idempotency
`submitKycApplication` keys on `applicationId`. Re-submitting the same id returns the stored result
rather than re-deciding — matches the PDF's idempotency guidance and prevents double-submit on retry.

## Notes for tests
- Reset with `__resetFakeService()` in `beforeEach`.
- Drive outcomes by seeding `document.documentNumber` then calling `submit` + `poll` to completion.
- `__seedServer({ status:'submitted', updatedAt: ... })` to construct conflict fixtures for `reconcile`.
