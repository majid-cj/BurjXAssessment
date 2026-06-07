# NOTES — BurjX KYC Onboarding State Machine

Frontend-only Expo + React Native + TypeScript KYC onboarding wizard. A user enters personal
info → address → document → reviews → submits into a **simulated** verification process. All
"service" behaviour is local TypeScript — no backend, no network, no real KYC provider, no secrets.

## Setup

```bash
npm install
npx expo prebuild        # required: react-native-mmkv v4 is a Nitro native module (no Expo Go)
npx expo run:ios         # or: npx expo run:android  (a dev build, not Expo Go)
```

## Run tests

```bash
npm test                 # 50 tests, ~0.7s, single command
npm run typecheck        # tsc --noEmit, strict + noUncheckedIndexedAccess
```

## Stack

Expo SDK 56 · React Native 0.85 · TypeScript (strict) · **Zustand** (slice + `persist`) ·
**react-native-mmkv v4** (Nitro) behind a `KycStorage` interface · **react-hook-form + yup** ·
**jest-expo + @testing-library/react-native** · store-driven `WizardHost` (no navigation library).

> The brief locked "Expo SDK 54 / RN 0.85.x". The current stable scaffold is **SDK 56 with RN 0.85.3**
> — the RN version matches exactly; only the SDK label advanced. MMKV v4 / Nitro / prebuild guidance
> is unchanged.

## Architecture — separation of concerns

The business logic lives in a **pure, React-free core**; everything else is a thin, replaceable layer.

| Layer | Folder | Responsibility |
|---|---|---|
| Domain (pure) | `src/domain/kyc` | types, state machine, **reconcile**, validation. No React/RN/Expo imports. |
| Service | `src/services` | the fake KYC backend (4 PDF functions); same signatures a real adapter would implement (`KycService`). |
| Storage | `src/storage` | `KycStorage` interface + MMKV adapter (app) + in-memory adapter (tests). |
| Store | `src/store` | thin Zustand glue: orchestrates, persists, polls. Delegates every decision to domain. |
| Polling | `src/polling` | bounded, cancellable, timer-injectable poll controller. |
| UI | `src/ui` | store-driven `WizardHost` + 5 RHF screens. No business logic. |

**Three orthogonal axes, kept deliberately separate:**
- **`KycStatus`** — application lifecycle, owned by the (fake) service. The domain source of truth.
- **`KycStep`** — wizard position, owned by the client. Persisted so we can resume.
- **`AsyncPhase`** — operational state of the in-flight network op (`loading|saving|submitting|polling|error|idle`).

"Network busy" (`AsyncPhase`) is never conflated with a business outcome (`KycStatus`): a request can be
`loading` while the application is still `draft`; a network `error` is not a `rejected` decision.

**Why no navigation library:** the wizard position is *part of the state machine and must be
persisted/resumed*. A single store-driven `WizardHost` has fewer moving parts, no nav-state/persist
desync, and is trivially testable. React Navigation is the production alternative (deep links,
hardware back, screen-level code-splitting) — see Tradeoffs.

## Conflict strategy — `reconcile(local, server)` (the key decision)

Two sources of truth — a local draft and a service state that can move underneath you — make this the
real problem. The policy, stated as policy (not an accident):

- **`submitted | approved | rejected`** → **server is authoritative**; local edits never overwrite a
  committed application (the dangerous case in any KYC system). If local had unsynced edits they are
  dropped, but **surfaced** via `droppedLocalChanges` (a banner on `WizardHost`) — the requirement is
  "don't lose them *silently*", not "never drop". Routes to `status`.
- **`requires_more_info`** → server authoritative for status; **merge** local edits for the
  **required fields only**, and route to the step of the first required field.
- **`draft | not_started`** → **last-write-wins by `updatedAt`** (local newer ⇒ local wins). The only
  window where the local draft can win, because nothing has been committed yet.

Every branch has a test (see `__tests__/reconcile.test.ts` and the bootstrap-conflict test in
`__tests__/store.test.ts`).

## Testing strategy

Unit tests on the pure core + integration tests on the store glue. Storage is injected (no native
mocking), service latency is overridable, and the poll controller's timers are injected/faked — so the
whole suite is **deterministic** and runs in <1s with one command. All **9 required areas** covered:

| # | Area | Suite | Type |
|---|---|---|---|
| 1 | Step validation | `validation` | unit |
| 2 | Allowed state transitions | `stateMachine` | unit |
| 3 | Resume from local draft | `resume` | integration (store + persist) |
| 4 | Service vs local-draft conflict | `reconcile` + `store` | unit + integration |
| 5 | `requires_more_info` routing | `reconcile` + `stateMachine` | unit |
| 6 | Approved & rejected outcomes | `fakeKycService` + `store` (full flow) | unit + integration |
| 7 | Service failure & retry | `fakeKycService` | unit |
| 8 | Polling cleanup / bounded | `pollController` (fake timers) | unit |
| 9 | No sensitive-data logging | `logger` | unit |

**Not tested: the screens.** They bind to the app's store singleton, which imports the native MMKV
module (can't load in jest). The store *logic* they render is fully covered via `makeKycStore(inMemory)`
plus the end-to-end `submit → poll → approved/rejected` integration tests; the UI itself is validated by
a clean Metro bundle (`expo export`, 638 modules). Making screens unit-testable would mean injecting the
store into the component tree — a deliberate timebox cut.

## AI usage (honest)

This was built with heavy AI assistance (Claude Code) under a **spec-driven workflow**: the contracts in
`.claude/specs` (state machine, fake service, validation, security) and a phase plan were written first,
then AI implemented each layer against them. My role was directing the decomposition, reviewing every
phase, and verifying against the test matrix and type checker rather than hand-typing each module.

- **What AI drafted:** the type model, the `reconcile` branch table, the yup schemas, the fake service,
  the Zustand store + persist wiring, the bounded poll controller, and the RHF screens — each from a
  written spec.
- **What was accepted:** the layered architecture, the orthogonal `KycStatus`/`KycStep`/`AsyncPhase`
  split, and the reconcile policy (after walking each branch by hand and writing a test per branch).
- **What was rejected / corrected during review:** several first drafts were wrong and were fixed —
  - the spec's MMKV adapter used the **v3 API**; v4 renamed `delete()` → `remove()` and `getString`
    returns `string | undefined` — caught by typechecking against the real installed types;
  - a Zustand v5 pitfall: a selector that builds a **fresh object each call** caused an infinite
    re-render until wrapped in `useShallow`;
  - submit **idempotency** cached the result across a `requires_more_info` outcome, which would block a
    legitimate resubmit — fixed by clearing the cache on that resolution (+ a test);
  - `assertTransition` carried a redundant dead branch in the spec — simplified to a single guard;
  - the injectable timer's return type needed a `number | Timeout` union (node vs DOM);
  - `noUncheckedIndexedAccess` forced assertion-free patterns (`?? step`, guarded destructuring).
- **How I verified:** 50 tests (every reconcile branch, both terminal outcomes, failure + retry,
  bounded polling under fake timers, PII redaction, persist→reload→resume, and the full store flow),
  strict `tsc --noEmit`, a grep sweep for stray `console.`/`fetch(`/secrets, and a clean Metro bundle.

## Security / reliability

- **No PII in logs.** `utils/logger.ts` exposes `redact()` (masks `legalName`, `dateOfBirth`,
  `documentNumber` at any depth) and a DEV-only `safeLog()`. App code logs only through `safeLog`;
  errors surface `error.message`, never the payload. `console.*` appears in exactly one file.
- **Minimal persistence.** Zustand `persist` `partialize`s to **only** `{ draft, server, currentStep }`
  — never `phase`, errors, or polling handles. Persisted PII surface = exactly what's needed to resume.
- **Production hardening (named, not built):** encrypt MMKV via `createMMKV({ id, encryptionKey })` with
  the key in **expo-secure-store** (Keychain/Keystore); move `document.documentNumber` into SecureStore
  directly; clear local PII on a terminal outcome; TLS-only transport, no PII in URLs/analytics; a CI
  lint rule forbidding bare logging of app objects; cert pinning / jailbreak detection / screenshot
  prevention on KYC screens; a server-side audit trail for status transitions.
- **Bounded polling** — max attempts + interval, cancelled on terminal / stop / unmount and dropped if
  cancelled mid-flight. An explicit reliability decision, not a leaked timer.

## Assumptions

- **"First relevant required field"** = the earliest *step* (by `STEP_ORDER`) containing any required
  field. Stable and sensible; surfaced here because it's an interpretation.
- The fake "server" state is **in-memory and resets on app reload**, which is *why* the local draft
  drives resume. A true cross-reload server-vs-local conflict therefore only appears in tests (via
  `__seedServer`) — exercised deterministically in `store.test.ts` / `reconcile.test.ts`.
- `approved` / `rejected` are **terminal**. "Start over" is an explicit `reset()` that clears local
  state — a deliberate product choice, not a status edge.
- Deterministic outcomes are driven by `document.documentNumber` (trim + uppercase): `FAIL` → submit
  throws `NETWORK_ERROR` (status unchanged → retry); `REJECT` → rejected; `MOREINFO` →
  requires_more_info; anything else → approved. Documented so reviewers can reproduce every state.

## Tradeoffs

- **Store-driven nav vs React Navigation** — simpler and more testable now (the resume target is just
  persisted state); production would want React Navigation for deep links, hardware back, and
  screen-level code-splitting.
- **In-memory fake "server"** can't show a cross-reload server↔local conflict in the *running* app;
  tests cover it deterministically instead.
- **`AsyncResult<T>` vs `AsyncPhase`** — the coding standard suggested an `AsyncResult` envelope; I model
  in-flight operations with the richer `AsyncPhase` discriminator (it captures *which* operation is
  running, which the orthogonal-axes design needs) and expose `AsyncResult` to the UI via a selector.

## Intentionally left out (timebox)

UI polish/theming beyond a small token set, document-image upload, real encryption wiring, a navigation
library, i18n, analytics, a server-side audit trail, and screen-level render tests.

## One thing I'd challenge before merging

`hasNonRequiredLocalEdits` is **conservative**: it flags "changes dropped" whenever the local draft is
newer, rather than diffing field-by-field. That means the discarded-edits banner can fire even when the
only local edits were to the required (merged) fields. Before shipping I'd make it a precise per-field
diff so the banner is accurate. (Runner-up: persist the simulated server too, so a real cross-reload
conflict is demoable in-app, not only in tests.)
