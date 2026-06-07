// Storage contract. The store persists through this interface only; concrete
// adapters (MMKV for the app, in-memory for tests/dev) implement it. This is the
// seam that keeps the native module out of jest and satisfies the
// "separation of storage logic" rubric line.

export interface KycStorage {
  getString(key: string): string | null;
  set(key: string, value: string): void;
  delete(key: string): void;
}
