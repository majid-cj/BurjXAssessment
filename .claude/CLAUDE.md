# CLAUDE.md — BurjX KYC Onboarding State Machine (Read First)

> Agent execution workspace for the BurjX Senior Mobile Engineer take-home.
> Owner: Majid. Deadline: **Mon 8 Jun 2026, 23:59 GST**. Timebox: **90 min target / 120 max**.

## Mission

Build a **frontend-only Expo + React Native + TypeScript** KYC onboarding wizard for a crypto
exchange. A user enters personal info → address → document → reviews → submits into a *simulated*
verification process. All "service" behaviour is local TypeScript. No backend, no network, no real
KYC provider, no secrets.

The assessment is **not** about UI polish. It scores: **state-machine design, separation of concerns
(UI / validation / storage / fake service), KYC data sensitivity, async handling, tests, and clear
communication of tradeoffs + AI usage.** Build to those signals.

## The one thing that decides this assessment

**The conflict strategy between the local draft and the fake service state.** Everything else is
table stakes. Get `specs/state-machine.md` → `reconcile()` exactly right, and write a test for every
branch. If you only have time for one thing, make it that.

Conflict rule (memorise this — say it out loud in the recording):
- Server status `submitted | approved | rejected` → **server is authoritative**, local edits must NOT
  overwrite it. Surface that local changes were dropped (do not lose them *silently*).
- Server status `requires_more_info` → server authoritative for status; **merge** local edits for the
  required fields only; route to the step of the first required field.
- Server status `draft | not_started` → **last-write-wins by `updatedAt`** (local newer ⇒ local wins).

## Stack (locked)

| Concern | Choice | Note |
|---|---|---|
| Framework | Expo SDK 54, RN 0.85.x, TS strict | New Arch default |
| State | **Zustand** (slice pattern + `persist`) | source of truth = the store |
| Persistence | **react-native-mmkv v4** (`createMMKV`, needs `react-native-nitro-modules`) | behind a `KycStorage` interface |
| Forms | **react-hook-form** + **yup** via `@hookform/resolvers/yup` | one schema per step |
| Tests | jest-expo + @testing-library/react-native | `npm test`, one command |
| Navigation | store-driven `WizardHost` (no nav lib) | simpler + more testable; React Navigation noted as alt |

> ⚠️ MMKV v4 is a Nitro native module → **no Expo Go**. You must `expo prebuild` and run a dev build.
> Tests never touch MMKV: domain logic is pure, storage is injected (`InMemoryStorage` in Jest).

## Execution order (follow the phase files)

0. `plan/phase-0-scaffold.md`     — project + deps + aliases + jest
1. `plan/phase-1-domain.md`       — types, state machine, reconcile, validation (PURE, tested first)
2. `plan/phase-2-service-storage.md` — fake KYC service + storage interface/adapters
3. `plan/phase-3-store.md`        — Zustand store: glue, persist, bounded polling, async phases
4. `plan/phase-4-ui.md`          — RHF screens + WizardHost
5. `plan/phase-5-tests.md`       — the 9 required test groups
6. `plan/phase-6-deliverables.md` — NOTES.md + recording + final checklist

**Build domain + tests before UI.** The rubric rewards the pure core; the screens are thin.

## Specs (the contracts the code must satisfy)

- `specs/state-machine.md` — KycStatus/KycStep, allowed transitions, step routing, `reconcile()`
- `specs/fake-service.md`  — deterministic triggers, idempotency, bounded polling
- `specs/validation.md`    — yup schemas per step, required-field mapping
- `specs/security.md`      — no PII logging, redaction, persistence minimisation, prod encryption
- `standards/coding-standards.md` — TS strict / zero-any / slices / barrels / `~/` alias

## Hard rules (do not violate)

1. No backend, server, HTTP, websocket, Firebase/Supabase, real KYC/exchange API, or secret keys.
2. Never `console.log` a `KycApplication` or any PII field. Use `utils/logger.ts` redaction.
3. Domain modules (`stateMachine`, `reconcile`, `validation`, `fakeKycService`, `pollController`)
   are **pure / React-free** and unit-tested without rendering.
4. Polling is **bounded** (max attempts) and **cancellable** (cleanup on stop/terminal/unmount).
5. Zero `any`. `unknown` + narrowing where needed. TS `strict: true`.
6. Tests must run with a single command: `npm test`.

## Definition of done

- [ ] Wizard runs on a dev build; resumes last step after reload.
- [ ] All 5 KycStatus outcomes reachable deterministically via fake service.
- [ ] `reconcile()` handles all conflict branches; tested.
- [ ] `requires_more_info` routes to the first required field's step; tested.
- [ ] Polling stops at terminal / max attempts; cleanup verified; tested.
- [ ] No PII in logs; redaction tested.
- [ ] `npm test` green, one command.
- [ ] NOTES.md complete (incl. honest AI-usage section).
- [ ] Recording covers the 6 required beats (see `deliverables/recording-script.md`).
