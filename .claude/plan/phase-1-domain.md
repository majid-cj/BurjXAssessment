# Phase 1 — Domain Layer (≈20 min) — THE SCORING CORE

Pure, React-free, fully unit-tested. Build in this order, writing the test alongside each module.
Full contracts live in `specs/`. This file is the build sequence.

## 1. `src/domain/kyc/types.ts`
- Paste the PDF contracts **verbatim**: `KycStatus`, `KycStep`, `KycRequiredField`, `KycApplication`,
  and the four `fetch/save/submit/poll` function signatures (as the interface the service implements).
- Add internal types (do NOT change the PDF ones):
  - `AsyncPhase = 'idle'|'loading'|'saving'|'submitting'|'polling'|'error'` — operational state,
    deliberately separate from `KycStatus` (domain) so we never conflate "network busy" with "rejected".
  - `ConflictResolution = 'local_wins'|'server_wins'|'merged_more_info'|'no_local'` — for telemetry/tests.
  - `ReconcileResult = { application: KycApplication; step: KycStep; resolution: ConflictResolution; droppedLocalChanges: boolean }`

## 2. `src/domain/kyc/stateMachine.ts`  (see `specs/state-machine.md`)
- `ALLOWED_STATUS_TRANSITIONS: Record<KycStatus, KycStatus[]>`
- `canTransition(from, to): boolean`
- `assertTransition(from, to): void` (throws typed error on illegal move — used by the store)
- `STEP_ORDER`, `FIELD_TO_STEP`, `stepForRequiredFields(fields): KycStep`
- `nextStep(step)`, `prevStep(step)` for linear wizard nav.

## 3. `src/domain/kyc/reconcile.ts`  (see `specs/state-machine.md` → reconcile)
- `reconcile(local: KycApplication | null, server: KycApplication): ReconcileResult`
- Implement the branch table exactly. Keep it a **pure function** — easiest test target in the repo.

## 4. `src/domain/kyc/validation.ts`  (see `specs/validation.md`)
- `personalInfoSchema`, `addressSchema`, `documentSchema` (yup).
- `validateStep(step, data): { valid: boolean; errors: Partial<Record<KycRequiredField,string>> }`
- `missingRequiredFields(app): KycRequiredField[]` — used by Review + status routing.

## 5. `src/domain/kyc/index.ts` — barrel re-exporting all of the above.

## Tests to write now (don't wait for phase 5)
- `stateMachine.test.ts`: every allowed transition true; a sample of illegal ones false;
  `stepForRequiredFields(['document.documentNumber','address.line1'])` → `'address'` (earliest by STEP_ORDER).
- `reconcile.test.ts`: one test per branch (see spec's test matrix).
- `validation.test.ts`: each step valid/invalid; `missingRequiredFields` correctness.

## Exit criteria
- [ ] All domain modules pure (no RN/React imports). Grep to confirm.
- [ ] Three test files green.
- [ ] Zero `any`.
