# Spec — Security & Sensitive-Data Handling

KYC data (legal name, DOB, nationality, document number) is sensitive PII. The rubric scores this
explicitly. Three commitments: **don't log it, persist the minimum, name the production hardening.**

## 1. Never log PII — `src/utils/logger.ts`
```ts
const PII_KEYS = new Set(['legalName','dateOfBirth','documentNumber']);

export function redact<T>(value: T): T {
  if (Array.isArray(value)) return value.map(redact) as unknown as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = PII_KEYS.has(k) ? '***' : redact(v);
    }
    return out as T;
  }
  return value;
}

// DEV-only, always redacted. Never pass raw KycApplication to console anywhere else.
export function safeLog(label: string, data?: unknown): void {
  if (__DEV__) console.log(`[kyc] ${label}`, data === undefined ? '' : redact(data));
}
```
- App code uses `safeLog` only. No bare `console.log(application)` anywhere.
- Don't log full objects in `catch` blocks — log `error.message`, not the payload.

## 2. Persist the minimum — `partialize`
The Zustand `persist` only writes `{ draft, server, currentStep }`. Never persist `phase`, errors, or
polling handles. Rationale: persisted PII surface = exactly what's needed to resume, nothing more.

## 3. Production encryption changes (state these in NOTES + recording)
For the assessment, MMKV stores the draft unencrypted (no real backend, local-only, time-boxed).
In production:
- **Encrypt MMKV at rest:** `createMMKV({ id, encryptionKey })` with the key generated once and stored
  in the OS keystore via **expo-secure-store** (Keychain on iOS, Keystore on Android).
- **Move the most sensitive field out of MMKV:** keep `document.documentNumber` in `expo-secure-store`
  directly rather than the general app-state store.
- **Don't persist a full draft of a submitted application** — once committed, clear local PII.
- **Transport:** real service over TLS only; tokenise/encrypt PII in flight; never put PII in URLs,
  query strings, or analytics events (PostHog/Sentry breadcrumbs scrub PII).
- **Retention:** clear local draft on approval/rejection; honour data-deletion requests.

## 4. No-logging test (`logger.test.ts`)
```ts
it('redacts PII', () => {
  const app = { personalInfo:{ legalName:'Jane Doe', dateOfBirth:'1990-01-01', nationality:'AE' },
                document:{ type:'passport', documentNumber:'X1234567' } };
  const r = redact(app) as typeof app;
  expect(r.personalInfo.legalName).toBe('***');
  expect(r.personalInfo.dateOfBirth).toBe('***');
  expect(r.document.documentNumber).toBe('***');
  expect(r.personalInfo.nationality).toBe('AE'); // not PII-classified
});

it('safeLog never sends raw PII to console', () => {
  const spy = jest.spyOn(console, 'log').mockImplementation(() => {});
  safeLog('saved', { personalInfo:{ legalName:'Jane Doe', dateOfBirth:'1990-01-01', nationality:'AE' } });
  const serialised = JSON.stringify(spy.mock.calls);
  expect(serialised).not.toContain('Jane Doe');
  expect(serialised).not.toContain('1990-01-01');
  spy.mockRestore();
});
```

## 5. Production hardening to *mention* (not build)
- ESLint rule (`no-console` / custom) to forbid bare logging of app objects in CI.
- Certificate pinning, jailbreak/root detection, screenshot prevention on KYC screens.
- Audit trail for status transitions on the server side.
