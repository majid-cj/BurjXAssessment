# BurjX KYC Onboarding

A frontend-only **Expo + React Native + TypeScript** KYC onboarding wizard for a crypto exchange.
A user enters personal info → address → document → reviews → submits into a **simulated** verification
process. All "service" behaviour is local TypeScript — no backend, no network, no real KYC provider, no
secrets.

The interesting part isn't the wizard; it's the **two sources of truth** — a local draft and a service
state that can move underneath you — and the conflict strategy that reconciles them safely.

## Quick start

```bash
npm install
npx expo prebuild        # react-native-mmkv v4 is a Nitro native module → no Expo Go
npx expo run:ios         # or: npx expo run:android  (a dev build)
```

```bash
npm test                 # 50 tests, ~0.7s, one command
npm run typecheck        # tsc --noEmit (strict)
```

> Driving the simulated outcomes: on the Document step, set the **document number** to `REJECT`,
> `MOREINFO`, or `FAIL` (anything else → approved). `FAIL` throws a network error so you can retry.

## Stack

Expo SDK 56 · RN 0.85 · TS strict · **Zustand** (`persist`) · **react-native-mmkv v4** behind a
`KycStorage` interface · **react-hook-form + yup** · **jest-expo + RNTL** · store-driven `WizardHost`
(no navigation library).

## Architecture

Business logic is isolated in a **pure, React-free core**; everything else is a thin, replaceable layer.

```
src/
├── domain/kyc/    # PURE: types, state machine, reconcile, validation (the scoring core)
├── services/      # fake KYC backend — deterministic, idempotent, bounded (KycService contract)
├── storage/       # KycStorage interface + MMKV adapter (app) + in-memory adapter (tests)
├── store/         # thin Zustand glue: orchestrates, persists, polls — delegates to domain
├── polling/       # bounded, cancellable, timer-injectable poll controller
├── utils/         # PII-safe logger (redact/safeLog), AsyncResult
└── ui/            # store-driven WizardHost + 5 RHF screens (no business logic)
```

Three axes are kept deliberately separate: **`KycStatus`** (lifecycle, service-owned) vs **`KycStep`**
(wizard position, client-owned) vs **`AsyncPhase`** (operational state of the current network op).

### Conflict strategy (`reconcile`)

- `submitted | approved | rejected` → **server wins**; local never overwrites a committed application.
  Dropped local edits are **surfaced** (a banner), never lost silently.
- `requires_more_info` → merge local edits for the **required fields only**; route to the first one.
- `draft | not_started` → **last-write-wins by `updatedAt`**.

## Where to look

- **`NOTES.md`** — architecture, the conflict strategy, testing strategy, **AI usage**, security,
  assumptions, and tradeoffs. Start here.
- `src/domain/kyc/reconcile.ts` — the core decision, with a test per branch in `__tests__/reconcile.test.ts`.
- `.claude/specs/` — the written contracts the code satisfies (state machine, fake service, validation, security).
