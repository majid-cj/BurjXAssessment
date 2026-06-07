# NOTES.md — template (fill in honestly as you build)

> Copy this to the repo root as `NOTES.md`. Every section below is required by the assessment.

## Setup
```bash
npm install
npx expo prebuild          # required: react-native-mmkv v4 is a native module (no Expo Go)
npx expo run:ios           # or: npx expo run:android
```

## Run tests
```bash
npm test
```

## Architecture choices
- Two orthogonal state axes: **KycStatus** (lifecycle, service-owned) vs **KycStep** (wizard position,
  client-owned), with a separate **AsyncPhase** for network/operational state so "busy" is never
  confused with a business outcome.
- **Pure domain core** (`src/domain/kyc`): state machine, conflict reconciliation, validation — no
  React/RN imports, unit-tested in isolation. This is where the real logic lives.
- **Zustand** store is thin glue; storage injected behind a `KycStorage` interface (MMKV adapter for
  the app, in-memory for tests). Persist writes only `{ draft, server, currentStep }`.
- **Store-driven navigation** (a `WizardHost` renders the current step) instead of a nav library —
  fewer moving parts and the resume target is just persisted state. _(Trade-off below.)_

## Conflict strategy (the key decision)
Service is authoritative for committed states; local draft wins only in the draft window; more-info merges.
- `submitted | approved | rejected` → server wins; local edits never overwrite. If local had unsynced
  edits they're dropped **but surfaced** to the user (`droppedLocalChanges` banner) — not lost silently.
- `requires_more_info` → server status wins; local edits to the **required fields** are merged and the
  wizard routes to the first required field's step.
- `draft | not_started` → **last-write-wins** by `updatedAt` (local newer ⇒ local wins).

## Testing strategy
Unit tests on the pure core (transitions, reconcile branches, validation, fake service outcomes,
bounded polling, redaction) + one store-level resume test. Storage injected so no native mocking. One
command: `npm test`. Covers all 9 required areas — see the test files / Phase 5 mapping.

## AI usage summary  ← FILL IN TRUTHFULLY
- **What I asked AI:** _e.g. scaffold the reconcile branch table, draft the yup schemas, propose the
  polling controller shape._
- **What I accepted:** _e.g. the transition table and reconcile structure (after reviewing each branch)._
- **What I rejected / changed:** _e.g. rewrote X because it conflated AsyncPhase with KycStatus;
  tightened the more-info merge to required fields only; replaced Y._
- **How I verified:** _ran the test matrix, traced each reconcile branch by hand, confirmed no PII in
  logs via the logger test, manually exercised all 5 outcomes on a dev build._

## Security / reliability considerations
- No PII in logs (`redact()` + `safeLog`, DEV-only). Minimal persistence (`partialize`).
- Production: encrypt MMKV via `createMMKV({ encryptionKey })` keyed from **expo-secure-store**; move
  `documentNumber` to SecureStore; clear local PII on terminal status. No PII in transport/analytics.
- Polling is **bounded** (max attempts + interval) and **cancelled** on terminal/stop/unmount — no
  runaway timers.

## Assumptions
- "First relevant required field" = earliest step (by step order) containing a required field.
- Fake service "server" state is in-memory and resets on app reload; this is *why* the local draft
  drives resume. Conflict cases against committed server states are exercised in tests via seed helpers.
- `approved`/`rejected` are terminal; "start over" (if implemented) is an explicit reset, not a status edge.

## Tradeoffs
- Store-driven nav vs React Navigation: simpler/testable now; production would want RN Navigation for
  deep links, hardware back, and screen-level code splitting.
- In-memory fake "server" can't show a cross-reload server-vs-local conflict in the *running app*;
  tests cover it deterministically instead.

## Intentionally left out (timebox)
- UI polish / theming, document image upload, real encryption wiring, navigation library, i18n,
  analytics, server-side audit trail.

## One thing I'd challenge before merging
_(pick a real one — see recording script; e.g. `hasNonRequiredLocalEdits` is conservative and should
be a precise field diff before this ships.)_
