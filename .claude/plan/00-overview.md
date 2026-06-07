# 00 — Overview, File Tree & Timebox Strategy

## Timebox plan (90 min target)

| Phase | Budget | Outcome |
|---|---|---|
| 0 Scaffold | 10 min | Project boots, deps in, alias + jest configured |
| 1 Domain | 20 min | Pure core + its tests (the scoring core) |
| 2 Service + Storage | 15 min | Deterministic fake service, storage interface |
| 3 Store | 15 min | Zustand glue, persist, bounded polling |
| 4 UI | 20 min | 5 screens via RHF, WizardHost |
| 5 Tests | 10 min | Fill gaps to the 9 required groups |
| 6 Deliverables | (parallel) | NOTES.md as you go; record at the end |

If you slip: **cut UI polish and one screen's niceties before you cut tests or `reconcile`.**

## Target file tree

```
burjx-kyc/
├── App.tsx
├── babel.config.js           # module-resolver: ~/  → ./src
├── tsconfig.json             # strict, paths ~/*
├── jest.config.js            # jest-expo preset (or package.json "jest")
├── package.json
├── NOTES.md                  # deliverable
└── src/
    ├── domain/kyc/
    │   ├── types.ts          # PDF contracts (verbatim) + internal types
    │   ├── stateMachine.ts   # ALLOWED_STATUS_TRANSITIONS, canTransition, step routing
    │   ├── reconcile.ts      # conflict resolution (the core)
    │   ├── validation.ts     # yup schemas + validateStep + errors→fields
    │   └── index.ts          # barrel
    ├── services/
    │   ├── fakeKycService.ts # deterministic backend, idempotency, poll countdown
    │   └── index.ts
    ├── storage/
    │   ├── types.ts          # KycStorage interface
    │   ├── mmkvStorage.ts     # createMMKV() adapter (app)
    │   ├── inMemoryStorage.ts # adapter for Jest/dev
    │   └── index.ts
    ├── store/
    │   ├── kycStore.ts       # zustand + persist (slice pattern), injectable storage
    │   ├── selectors.ts
    │   └── index.ts
    ├── polling/
    │   └── pollController.ts # bounded, cancellable loop (timer-injectable)
    ├── utils/
    │   ├── logger.ts         # redact() + safeLog() (DEV only)
    │   └── asyncResult.ts    # AsyncResult<T> = {loading,response,error}
    └── ui/
        ├── WizardHost.tsx
        ├── screens/{PersonalInfo,Address,Document,Review,Status}Screen.tsx
        └── components/{FormField,StepHeader}.tsx
__tests__/
    ├── stateMachine.test.ts
    ├── reconcile.test.ts
    ├── validation.test.ts
    ├── fakeKycService.test.ts
    ├── pollController.test.ts
    ├── logger.test.ts
    └── resume.test.ts        # store-level: persist → reload → resume
```

## Dependency decisions (current as of Jun 2026)

```bash
# 1. scaffold (TS by default)
npx create-expo-app@latest burjx-kyc
cd burjx-kyc

# 2. app deps
npx expo install zustand react-hook-form @hookform/resolvers yup
npx expo install react-native-mmkv react-native-nitro-modules   # v4, Nitro

# 3. alias + tests
npm i -D babel-plugin-module-resolver
# jest-expo + RNTL usually present via template; if not:
npx expo install jest-expo jest @testing-library/react-native

# 4. native (MMKV v4 = no Expo Go)
npx expo prebuild
# run a dev build: npx expo run:ios  (or run:android)
```

**Why no navigation library:** the wizard position (`currentStep`) is *part of the state machine and
must be persisted/resumed*. Driving a single `WizardHost` from the store is fewer moving parts, no
nav-state/persist desync, and trivially testable. Note React Navigation as the production alternative
in NOTES (deep links, back gestures, screen-level code splitting).

**Why storage behind an interface:** required for tests (MMKV is native, won't run in Jest), required
for the "separation of storage logic" rubric line, and lets the fake service / app swap adapters. The
app wires `MmkvStorage`; Jest wires `InMemoryStorage`. Same `KycStorage` contract.

## Build-domain-first discipline

Write `types.ts` → `stateMachine.ts` + test → `reconcile.ts` + test → `validation.ts` + test BEFORE
any screen. These are the artefacts the reviewer reads first. A screen that renders a half-baked
machine scores worse than a fully-tested machine with one rough screen.
