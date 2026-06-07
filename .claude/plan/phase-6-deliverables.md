# Phase 6 — Deliverables & Final Checklist

Write NOTES.md *as you build* (don't leave it to the end). Record once everything is green.

## 1. NOTES.md
Use `deliverables/notes-template.md`. Must cover: setup, run app, run tests, architecture choices,
testing strategy, **AI usage (asked / accepted / rejected / how verified)**, security & reliability,
assumptions, tradeoffs, what was intentionally left out for the timebox.

## 2. Repo
- Push to GitHub. Public is fine; if private, grant the BurjX reviewer access **before** sending.
- `.gitignore` correct (no `node_modules`, no `.expo`, no secrets — there are none anyway).
- Tests run with **one command**: `npm test`. Verify on a clean clone if time allows.

## 3. Recording (audio)
Follow `deliverables/recording-script.md`. Upload to Google Drive; set link to "anyone with the link
can view" so reviewers don't request access. The recording MUST show all six beats the PDF lists.

## 4. Email reply
Reply to Mohammed Anwar with **both** links (repo + video) before **Mon 8 Jun 2026, 23:59 GST**.

## Final pre-send checklist
- [ ] `npm test` green on a fresh clone.
- [ ] Happy path + all 5 outcomes demoable on a dev build.
- [ ] Resume-after-reload works.
- [ ] No PII anywhere in logs (grep the source for `console.` and confirm only redacted).
- [ ] No backend / network / secrets / real provider anywhere (grep for `fetch(`, `axios`, `firebase`).
- [ ] NOTES.md complete incl. honest AI section.
- [ ] Video link public; covers the six beats.
- [ ] Both links in the email.

## Senior signals to make explicit (in NOTES + recording)
- Domain/state machine is **pure and isolated**; UI is replaceable.
- Conflict strategy is **stated as a policy**, not an accident: server-authoritative for committed
  states, last-write-wins for drafts, merge for more-info.
- KYC sensitivity handled: redacted logs, minimal persistence, **named production change**
  (MMKV encryptionKey from SecureStore; move documentNumber to SecureStore).
- Polling is **bounded** — explicitly a reliability decision, not a leak.
- The one thing you'd challenge before merging (pick a real one — see recording script).
