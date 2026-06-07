# Spec — State Machine, Step Routing & Conflict Reconciliation

This is the highest-value spec in the repo. Implement it exactly; test every branch.

## Two orthogonal concepts (keep them separate)

- **`KycStatus`** — application lifecycle, *owned by the (fake) service*. The domain source of truth.
- **`KycStep`** — wizard position, *owned by the client*. Persisted so we can resume.
- **`AsyncPhase`** (internal) — operational state of the current network op
  (`idle|loading|saving|submitting|polling|error`). **Never** conflate with `KycStatus`. A request can
  be `loading` while status is still `draft`; `error` (network) is not `rejected` (business outcome).

## Allowed status transitions

```ts
export const ALLOWED_STATUS_TRANSITIONS: Record<KycStatus, KycStatus[]> = {
  not_started:        ['draft'],
  draft:              ['draft', 'submitted'],            // draft→draft = repeated autosave
  submitted:          ['approved', 'rejected', 'requires_more_info'],
  requires_more_info: ['submitted'],                     // resubmit after fixing
  approved:           [],                                 // terminal
  rejected:           [],                                 // terminal
};

export function canTransition(from: KycStatus, to: KycStatus): boolean {
  return ALLOWED_STATUS_TRANSITIONS[from].includes(to);
}

export function assertTransition(from: KycStatus, to: KycStatus): void {
  if (from === to && !ALLOWED_STATUS_TRANSITIONS[from].includes(to)) {
    throw new Error(`ILLEGAL_KYC_TRANSITION:${from}->${to}`);
  }
  if (!canTransition(from, to)) {
    throw new Error(`ILLEGAL_KYC_TRANSITION:${from}->${to}`);
  }
}
```
> Product note: `rejected`/`approved` are terminal. A "start over" UX (reset to `not_started`) is a
> deliberate product choice — if you add it, do it via an explicit `reset()` that clears local state,
> not via a status edge. Document the choice in NOTES.

## Step order & required-field routing

```ts
export const STEP_ORDER: KycStep[] = ['personal_info', 'address', 'document', 'review', 'status'];

export const FIELD_TO_STEP: Record<KycRequiredField, KycStep> = {
  'personalInfo.legalName':   'personal_info',
  'personalInfo.dateOfBirth': 'personal_info',
  'personalInfo.nationality': 'personal_info',
  'address.country':          'address',
  'address.city':             'address',
  'address.line1':            'address',
  'document.type':            'document',
  'document.documentNumber':  'document',
};

// Route to the EARLIEST step (by STEP_ORDER) among the required fields — stable & sensible.
export function stepForRequiredFields(fields: KycRequiredField[]): KycStep {
  const steps = fields.map((f) => FIELD_TO_STEP[f]);
  return STEP_ORDER.find((s) => steps.includes(s)) ?? 'personal_info';
}

export function nextStep(s: KycStep): KycStep {
  const i = STEP_ORDER.indexOf(s);
  return STEP_ORDER[Math.min(i + 1, STEP_ORDER.length - 1)]!;
}
export function prevStep(s: KycStep): KycStep {
  const i = STEP_ORDER.indexOf(s);
  return STEP_ORDER[Math.max(i - 1, 0)]!;
}
```
> "First relevant required field": interpreted as the earliest *step* containing any required field.
> State this interpretation in NOTES (it's an assumption worth surfacing).

## Conflict reconciliation — `reconcile()`

The policy, in one line: **the service is authoritative for committed lifecycle states; the local
draft wins only while nothing has been committed; more-info merges.** Last-write-wins by `updatedAt`
applies *only* in the draft window.

```ts
const LOCKED: KycStatus[] = ['submitted', 'approved', 'rejected'];

export function reconcile(
  local: KycApplication | null,
  server: KycApplication,
): ReconcileResult {
  // No local draft → nothing to reconcile.
  if (!local) {
    return {
      application: server,
      step: server.status === 'requires_more_info'
        ? stepForRequiredFields(server.requiredFields ?? [])
        : server.currentStep,
      resolution: 'no_local',
      droppedLocalChanges: false,
    };
  }

  // Service has committed → server is authoritative; never overwrite with local edits.
  if (LOCKED.includes(server.status)) {
    const droppedLocalChanges = local.updatedAt > server.updatedAt; // local had unsynced edits
    return {
      application: server,
      step: 'status',
      resolution: 'server_wins',
      droppedLocalChanges,
    };
  }

  // Service needs more info → keep server base, MERGE local edits for required fields only.
  if (server.status === 'requires_more_info') {
    const required = server.requiredFields ?? [];
    const merged = mergeRequiredFields(server, local, required); // see helper below
    return {
      application: merged,
      step: stepForRequiredFields(required),
      resolution: 'merged_more_info',
      droppedLocalChanges: hasNonRequiredLocalEdits(local, server, required),
    };
  }

  // Service still in draft/not_started → last-write-wins by updatedAt.
  const localNewer = local.updatedAt > server.updatedAt;
  return localNewer
    ? { application: local,  step: local.currentStep,  resolution: 'local_wins',  droppedLocalChanges: false }
    : { application: server, step: server.currentStep, resolution: 'server_wins', droppedLocalChanges: false };
}
```

Helpers:
```ts
// Copy only the required-field values from local onto a clone of server.
function mergeRequiredFields(
  server: KycApplication,
  local: KycApplication,
  required: KycRequiredField[],
): KycApplication {
  const out = structuredClone(server);
  for (const field of required) {
    const [group, key] = field.split('.') as ['personalInfo'|'address'|'document', string];
    const localGroup = local[group] as Record<string, unknown> | undefined;
    if (localGroup && localGroup[key] !== undefined) {
      out[group] = { ...(out[group] as object), [key]: localGroup[key] } as never;
    }
  }
  out.updatedAt = new Date().toISOString();
  return out;
}

function hasNonRequiredLocalEdits(
  local: KycApplication, server: KycApplication, required: KycRequiredField[],
): boolean {
  // True if local edited fields outside `required` that differ from server.
  // Simple, explicit implementation; fine to approximate and note in NOTES.
  return local.updatedAt > server.updatedAt; // conservative: assume yes if local is newer
}
```

## Why this is defensible (say this in the recording)
- **Safety:** you can never clobber a `submitted/approved/rejected` application with stale local input —
  the dangerous case in any KYC system.
- **No silent loss:** when local edits *are* dropped, `droppedLocalChanges` flips and the UI tells the
  user (banner on WizardHost). The requirement is "don't lose them *silently*", not "never drop".
- **Progress preserved:** in the safe draft window the user's newest input wins, so an offline edit
  isn't thrown away on reconnect.
- **More-info is humane:** we keep what the user typed for the fields being re-requested.

## Test matrix → `reconcile.test.ts`
See `plan/phase-5-tests.md` → reconcile branch matrix. One test per row, plus the two more-info merge
assertions (required field preserved; routed to first step).
