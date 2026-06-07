import { createMMKV } from 'react-native-mmkv';

import type { KycStorage } from './types';

// MMKV v4 (Nitro) instance backing the app's persisted KYC draft.
//
// IMPORTANT: this module pulls in the native Nitro module, so it is imported ONLY
// by the app entry — never by the domain, the store, or tests. The storage barrel
// deliberately does not re-export it (see ./index.ts).
//
// Production hardening (see specs/security.md): pass an `encryptionKey` sourced from
// expo-secure-store (Keychain/Keystore), and move `document.documentNumber` into
// SecureStore directly rather than this general app-state store.
const mmkv = createMMKV({ id: 'burjx-kyc' });

export const mmkvStorage: KycStorage = {
  getString: (key) => mmkv.getString(key) ?? null,
  set: (key, value) => {
    mmkv.set(key, value);
  },
  delete: (key) => {
    mmkv.remove(key); // v4 renamed delete() -> remove()
  },
};
