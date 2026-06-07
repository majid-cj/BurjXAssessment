# Phase 3 — Zustand Store: glue, persist, polling (≈15 min)

The store is **thin glue** over the pure domain. It holds runtime state, calls the service, persists
the draft, and runs bounded polling. No business logic that isn't delegated to `domain/`.

## `src/utils/asyncResult.ts`
```ts
export type AsyncResult<T> = { loading: boolean; response: T | null; error: string | null };
export const idle = <T>(): AsyncResult<T> => ({ loading: false, response: null, error: null });
export const loading = <T>(): AsyncResult<T> => ({ loading: true, response: null, error: null });
export const ok = <T>(r: T): AsyncResult<T> => ({ loading: false, response: r, error: null });
export const fail = <T>(e: string): AsyncResult<T> => ({ loading: false, response: null, error: e });
```

## `src/store/kycStore.ts` — slice pattern + persist (injectable storage)

State:
```ts
interface KycState {
  draft: KycApplication | null;      // local, persisted
  server: KycApplication | null;     // last known server, persisted
  currentStep: KycStep;              // persisted (resume target)
  phase: AsyncPhase;                 // transient, NOT persisted
  lastError: string | null;          // transient
  lastResolution: ConflictResolution | null;
  droppedLocalChanges: boolean;      // surface to user; satisfies "don't lose silently"
  // actions:
  bootstrap(): Promise<void>;        // fetch + reconcile + set step (resume)
  updateField(patch): Promise<void>; // RHF onSubmit per step → saveKycDraft → advance
  goToStep(step): void;
  submit(): Promise<void>;           // validate all → submitKycApplication → start polling
  startPolling(): void;              // bounded; see pollController
  stopPolling(): void;
  reset(): void;
}
```

Wiring rules:
- `persist` with `createJSONStorage(() => zustandAdapter(storage))` where `storage: KycStorage` is
  **injected** via a `makeKycStore(storage)` factory. App passes `mmkvStorage`; tests pass in-memory.
- `partialize: (s) => ({ draft: s.draft, server: s.server, currentStep: s.currentStep })` — never
  persist `phase`/`lastError`/polling handles.
- All status changes go through `assertTransition(from, to)` from the state machine before applying.
- `bootstrap()`: `phase='loading'` → `fetchKycApplication()` → `reconcile(draft, server)` →
  set `draft/server/currentStep/lastResolution/droppedLocalChanges` → `phase='idle'`. This is the
  **resume + conflict** entry point.
- On `requires_more_info`: set `currentStep = stepForRequiredFields(server.requiredFields)`.

## `src/polling/pollController.ts` — bounded + cancellable (timer-injectable)
```ts
export interface PollDeps {
  poll: () => Promise<KycApplication>;
  onUpdate: (app: KycApplication) => void;
  isTerminal: (s: KycStatus) => boolean;   // approved|rejected|requires_more_info
  maxAttempts?: number;                      // default 6
  intervalMs?: number;                       // default 2000
  setTimer?: typeof setTimeout;              // injectable for fake timers
  clearTimer?: typeof clearTimeout;
}
export function startPolling(deps: PollDeps): { cancel: () => void };
```
Behaviour: poll → onUpdate → stop if terminal OR attempts exhausted (set a `retry` affordance). `cancel()`
prevents any further poll (store calls it on `stopPolling`, terminal, and screen unmount).

## Store-level test (`resume.test.ts`)
- Seed in-memory storage with a persisted draft at `address` step → `makeKycStore(inMem)` →
  `bootstrap()` → assert `currentStep==='address'` and draft restored.

## Exit criteria
- [ ] Store delegates all logic to domain; transitions guarded.
- [ ] persist `partialize` excludes transient state.
- [ ] Polling bounded + cancellable; store stops it on terminal/unmount.
