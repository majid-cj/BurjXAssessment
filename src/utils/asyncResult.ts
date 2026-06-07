// Typed envelope for a single async operation's result. Available to screens that
// want a compact {loading, response, error} shape. The store itself models in-flight
// operations with the richer `AsyncPhase` discriminator (see store/kycStore.ts).

export interface AsyncResult<T> {
  loading: boolean;
  response: T | null;
  error: string | null;
}

export const idle = <T>(): AsyncResult<T> => ({ loading: false, response: null, error: null });
export const loading = <T>(): AsyncResult<T> => ({ loading: true, response: null, error: null });
export const ok = <T>(response: T): AsyncResult<T> => ({ loading: false, response, error: null });
export const fail = <T>(error: string): AsyncResult<T> => ({ loading: false, response: null, error });
