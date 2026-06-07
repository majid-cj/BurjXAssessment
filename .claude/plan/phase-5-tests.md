# Phase 5 — Tests (≈10 min to fill gaps)

The PDF lists **9 required test areas**. Map each to a concrete test. Most already exist from phases
1–3; this phase fills the gaps. Everything runs with `npm test`.

| # | Required area | File | What to assert |
|---|---|---|---|
| 1 | Step validation | `validation.test.ts` | each step's schema passes valid / fails invalid; `missingRequiredFields` correct |
| 2 | Allowed state transitions | `stateMachine.test.ts` | `canTransition` true for every allowed edge; false for a sample of illegal edges; `assertTransition` throws |
| 3 | Resume from local draft | `resume.test.ts` | persist a draft at a non-first step → new store + `bootstrap()` → step + data restored |
| 4 | Service vs local-draft conflict | `reconcile.test.ts` | one test per branch (matrix below) |
| 5 | `requires_more_info` routing | `reconcile.test.ts` / `stateMachine.test.ts` | server `requires_more_info` with `requiredFields` → step = first field's step; local edits to those fields preserved |
| 6 | Approved & rejected outcomes | `fakeKycService.test.ts` | `documentNumber` triggers reach `approved` / `rejected` (+ reason) after polling |
| 7 | Service failure & retry | `fakeKycService.test.ts` | `'FAIL'` → submit rejects, status unchanged; second submit (changed doc) succeeds |
| 8 | Polling cleanup / bounded | `pollController.test.ts` | with fake timers: stops at terminal; stops at maxAttempts; `cancel()` halts further polls |
| 9 | No sensitive-data logging | `logger.test.ts` | `redact()` masks PII; `safeLog` spy → console never receives raw PII strings |

## reconcile branch matrix (test #4 + #5)
- `local=null, server=draft` → `no_local`, server, server.currentStep.
- `server=draft, local.updatedAt > server.updatedAt` → `local_wins`, local kept, `currentStep=local`.
- `server=draft, local older` → `server_wins`.
- `server=submitted` + local edits → `server_wins`, `droppedLocalChanges=true`, step `status`.
- `server=approved` + local edits → `server_wins`, dropped true, step `status`.
- `server=rejected` + local edits → `server_wins`, dropped true, step `status`.
- `server=requires_more_info`, requiredFields=`['address.line1']`, local has new `address.line1` →
  `merged_more_info`, local value for `address.line1` preserved on server base, step `address`.

## Polling test setup (test #8)
- Use `jest.useFakeTimers()` and inject `setTimer/clearTimer`.
- Provide a `poll` mock returning `submitted` twice then `approved`; advance timers; assert `onUpdate`
  called 3×, then no more after terminal.
- Separate test: `poll` always `submitted`, `maxAttempts=3` → exactly 3 calls then stop.
- Separate test: call `cancel()` after first tick → no further `poll` calls.

## Exit criteria
- [ ] `npm test` green, single command.
- [ ] All 9 areas covered. Note in NOTES which are unit vs integration.
