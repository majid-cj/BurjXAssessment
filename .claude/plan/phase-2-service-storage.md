# Phase 2 — Fake Service + Storage (≈15 min)

## A. `src/services/fakeKycService.ts`  (full contract in `specs/fake-service.md`)

Implements the four PDF functions against in-module "server" state. Deterministic, idempotent, bounded.

Key points (see spec for exact code):
- Module-level `serverState: KycApplication` + `submitIdempotency: Map<string, KycApplication>`
  + `pollsRemaining` + `intendedOutcome`.
- `delay(ms = 300)` latency helper.
- **Determinism keyed off `document.documentNumber`** (uppercased/trimmed):
  - `'FAIL'` → `submit` rejects with `NETWORK_ERROR` (status unchanged ⇒ retry works).
  - `'REJECT'` → outcome `rejected` (+ `rejectionReason`).
  - `'MOREINFO'` → outcome `requires_more_info` (+ `requiredFields`, e.g. `['address.line1']`).
  - anything else → outcome `approved`.
- `saveKycDraft` only mutates server when status is editable (`not_started|draft|requires_more_info`);
  if locked (`submitted|approved|rejected`) it returns server unchanged (server is source of truth).
- `submitKycApplication(id)` idempotent by `id`; sets `submitted`; arms poll countdown.
- `pollKycStatus()` decrements countdown; resolves to `intendedOutcome` at 0; if already terminal,
  returns as-is (so the caller stops).
- Test helpers behind `__`: `__resetFakeService()`, `__seedServer(partial)` — for conflict tests.

## B. Storage — interface + two adapters

`src/storage/types.ts`:
```ts
export interface KycStorage {
  getString(key: string): string | null;
  set(key: string, value: string): void;
  delete(key: string): void;
}
```

`src/storage/mmkvStorage.ts` (app):
```ts
import { createMMKV } from 'react-native-mmkv';
import type { KycStorage } from './types';
const mmkv = createMMKV(); // v4 Nitro
export const mmkvStorage: KycStorage = {
  getString: (k) => mmkv.getString(k) ?? null,
  set: (k, v) => mmkv.set(k, v),
  delete: (k) => mmkv.delete(k),
};
```

`src/storage/inMemoryStorage.ts` (tests/dev):
```ts
import type { KycStorage } from './types';
export function createInMemoryStorage(): KycStorage {
  const m = new Map<string, string>();
  return {
    getString: (k) => m.get(k) ?? null,
    set: (k, v) => { m.set(k, v); },
    delete: (k) => { m.delete(k); },
  };
}
```

> Production note for NOTES.md: swap `createMMKV()` for `createMMKV({ encryptionKey })` with the key
> sourced from `expo-secure-store` (Keychain/Keystore), and move `document.documentNumber` out of MMKV
> into SecureStore entirely. See `specs/security.md`.

## Tests now
- `fakeKycService.test.ts`: approved/rejected/more-info outcomes; `FAIL` rejects + retry succeeds;
  submit idempotency (same id → same result); poll returns terminal then stops changing.

## Exit criteria
- [ ] Service deterministic; all 5 statuses + failure reachable.
- [ ] Storage interface + both adapters; app never imports MMKV outside `mmkvStorage.ts`.
