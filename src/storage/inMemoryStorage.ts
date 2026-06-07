import type { KycStorage } from './types';

/**
 * In-memory KycStorage adapter for tests and dev. No native dependency, so it runs
 * in jest. Each call to the factory yields an isolated store.
 */
export function createInMemoryStorage(): KycStorage {
  const map = new Map<string, string>();
  return {
    getString: (key) => map.get(key) ?? null,
    set: (key, value) => {
      map.set(key, value);
    },
    delete: (key) => {
      map.delete(key);
    },
  };
}
