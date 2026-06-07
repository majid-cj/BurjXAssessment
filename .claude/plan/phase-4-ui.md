# Phase 4 — UI: RHF screens + WizardHost (≈20 min)

UI is intentionally thin. Each screen is an RHF form bound to a yup schema; on submit it calls the
store. The `WizardHost` renders the screen for `currentStep`. **UI polish is secondary** — clean,
labelled, accessible-enough. Don't gold-plate.

## `src/ui/WizardHost.tsx`
- On mount: `useEffect(() => { store.bootstrap(); }, [])` (resume + reconcile).
- `switch (currentStep)` → render the matching screen. Show a loading view while `phase==='loading'`.
- If `droppedLocalChanges` is true, show a non-blocking banner: "Your unsynced edits were discarded
  because the application was already <status>." (satisfies "don't lose silently").

## Screens (`src/ui/screens/`)
Each uses `useForm({ resolver: yupResolver(schema), defaultValues: fromStore })`.

- **PersonalInfoScreen** — legalName, dateOfBirth, nationality.
- **AddressScreen** — country, city, line1.
- **DocumentScreen** — type (passport/national_id/drivers_license picker), documentNumber.
- **ReviewScreen** — read-only summary of all fields + `missingRequiredFields()` check; a Submit button
  (disabled while `phase==='submitting'`). On submit → `store.submit()`.
- **StatusScreen** — branches on `server.status`:
  - `submitted` / polling → spinner + "Verifying…" + attempts indicator.
  - `approved` → success.
  - `rejected` → show `rejectionReason` (no PII), optional "start over".
  - `requires_more_info` → list required fields + a "Fix now" button → `goToStep(stepForRequiredFields(...))`.
  - max-attempts reached → "Verification taking longer than expected" + Retry (`startPolling` again).

## `src/ui/components/`
- **FormField** — `Controller`-wrapped labelled `TextInput` + error text. Reused by all forms.
- **StepHeader** — step title + progress (e.g., "Step 2 of 4").

## Rules
- **No `<form>` semantics from web**; use RHF `handleSubmit` + a `<Pressable>`/`<Button>`.
- On a valid step submit: `store.updateField(values)` (which calls `saveKycDraft` then advances).
- Never render raw `documentNumber` in logs/analytics; on screen is fine (user's own data).
- Use `~/` imports and barrels.

## Exit criteria
- [ ] Full happy path runs on a dev build: fill → review → submit → poll → approved.
- [ ] `documentNumber='REJECT'|'MOREINFO'|'FAIL'` reach their outcomes in-app.
- [ ] `requires_more_info` "Fix now" routes to the right step.
- [ ] Reload mid-flow resumes the last step.
