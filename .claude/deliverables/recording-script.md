# Recording Script (~8–10 min, with audio)

The PDF requires the video to show six beats. Hit all six, in roughly this order. Speak as the owner
of the code — explain decisions, don't just read. Set the Drive link to "anyone with the link".

## 0. Setup (15s)
"BurjX KYC onboarding state machine. Frontend-only Expo/RN/TS. I'll walk through how I understood it,
the architecture, the tests, and what I'd challenge before merging."

## 1. Understanding & decomposition  (REQUIRED beat 1)  — ~90s
- The real problem isn't the wizard, it's **two sources of truth**: a local draft and a service state
  that can move underneath you. State that up front.
- Show the decomposition: pure domain (state machine + reconcile + validation) → fake service →
  storage interface → thin Zustand glue → replaceable UI.
- Call out the orthogonal axes: KycStatus vs KycStep vs AsyncPhase, and why keeping them separate matters.

## 2. Where AI was used + how verified  (REQUIRED beat 2)  — ~90s
- Be specific and honest: what you asked for, what you took, what you rejected and why, how you checked.
- Example framing: "I had AI draft the reconcile branch table; I rejected its first version because it
  let local overwrite a submitted application — the exact bug this assessment is testing for. I rewrote
  the locked-status branch and added a test per branch to prove it."

## 3. A test, written or explained  (REQUIRED beat 3)  — ~2 min
- Open `reconcile.test.ts`. Walk the `server=submitted` + local-edits branch: server wins,
  `droppedLocalChanges=true`, step routes to `status`. Run `npm test` live; show green.
- Optionally show the bounded-polling test with fake timers stopping at maxAttempts.

## 4. Core app behaviour  (REQUIRED beat 4)  — ~2.5 min
- Dev build. Fill personal info → address → document → review → submit.
- Show each deterministic outcome via `documentNumber`: default → **approved**; `REJECT` → **rejected**
  with reason; `MOREINFO` → **requires_more_info** routing back to address; `FAIL` → failure + retry.
- **Resume:** kill and relaunch mid-flow; show it resumes the last step from the persisted draft.
- Point at the "unsynced edits discarded" banner when it fires.

## 5. Self-review: what to challenge before merging  (REQUIRED beat 5)  — ~45s
Pick ONE real thing, e.g.:
- "`hasNonRequiredLocalEdits` is conservative — it flags drift whenever local is newer rather than
  diffing fields. Before merge I'd make it a precise per-field diff so the 'changes dropped' banner is
  accurate."
- or: "The in-memory fake server resets on reload, so a true cross-reload server/local conflict only
  shows in tests. For a real demo I'd persist the simulated server too."

## 6. One product/security/production question to ask before shipping  (REQUIRED beat 6)  — ~30s
Pick ONE, e.g.:
- "What's our data-retention policy for a *rejected* application — do we wipe local PII immediately, and
  is the document number ever allowed to touch unencrypted storage or analytics?"
- or: "On `requires_more_info`, does compliance want us to preserve the user's prior answers for the
  re-requested fields, or force a clean re-entry for audit reasons?"

## Tips
- Keep it tight; reviewers value signal over length.
- Have `npm test` and the dev build already running before you start to avoid dead air.
- It's fine to acknowledge timebox cuts — naming them *is* the senior signal.
