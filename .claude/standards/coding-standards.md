# Standards — Coding (BurjX-aligned mobile)

These are the senior signals the reviewer reads between the lines. Apply consistently; they're cheap.

## TypeScript
- `strict: true`, `noUncheckedIndexedAccess: true`. **Zero `any`** — use `unknown` + narrowing.
- Prefer discriminated unions over boolean flags for state.
- Export types from `types.ts`; never inline complex types at call sites.

## State (Zustand)
- One store via the **slice / `StateCreator` pattern**, composed with `persist`.
- Storage is **injected** (`makeKycStore(storage: KycStorage)`), so tests use in-memory.
- `persist` + `createJSONStorage` over a `KycStorage` adapter; `partialize` to persist only
  `{ draft, server, currentStep }`.
- Async results use the typed wrapper: `AsyncResult<T> = { loading, response, error }`.

## Architecture / separation (this is the rubric)
- **`domain/`** is pure: no React, no RN, no Expo imports. State machine, reconcile, validation live here.
- **`services/`** is the fake backend; same signatures a real adapter would have.
- **`storage/`** is an interface + adapters. App code imports the interface, never `react-native-mmkv`
  except inside `mmkvStorage.ts`.
- **`store/`** is thin glue; it orchestrates, it doesn't decide.
- **`ui/`** is replaceable; screens hold no business logic.

## Conventions
- **Barrel exports** (`index.ts`) per folder.
- **`~/` path alias** → `./src` (babel-plugin-module-resolver + tsconfig paths).
- Folder-per-unit where it earns it; don't over-nest a 90-min project.
- Pure functions over classes for domain logic (easier to test).
- Time: store `updatedAt` as ISO strings (matches PDF `KycApplication.updatedAt: string`).
- `structuredClone` when handing objects across boundaries to avoid shared-reference bugs.

## What NOT to do (timebox discipline)
- No navigation library unless you have spare time — the WizardHost is enough.
- No design system / theming polish — labelled inputs + error text is sufficient.
- No animation libraries.
- No premature abstraction; the interface that matters is `KycStorage` and the service signatures.
