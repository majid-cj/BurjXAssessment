// Bounded, cancellable polling loop. Pure (no React/store): the store wires it up.
// Timers are injectable so tests drive it deterministically with fake timers.

import type { KycApplication, KycStatus } from '~/domain/kyc';

// Union covers both the DOM (`number`) and Node (`Timeout`) return shapes so the
// default `setTimeout` and any injected timer both satisfy it.
type TimerHandle = ReturnType<typeof setTimeout> | number;

export interface PollDeps {
  poll: () => Promise<KycApplication>;
  onUpdate: (app: KycApplication) => void;
  isTerminal: (status: KycStatus) => boolean;
  /** Max poll attempts before giving up (reliability bound). Default 6. */
  maxAttempts?: number;
  /** Delay between polls. Default 2000ms. */
  intervalMs?: number;
  setTimer?: (handler: () => void, timeoutMs: number) => TimerHandle;
  clearTimer?: (handle: TimerHandle) => void;
  /** Called once when attempts are exhausted without reaching a terminal state. */
  onExhausted?: () => void;
}

export interface PollHandle {
  cancel: () => void;
}

const DEFAULT_MAX_ATTEMPTS = 6;
const DEFAULT_INTERVAL_MS = 2000;

export function startPolling(deps: PollDeps): PollHandle {
  const {
    poll,
    onUpdate,
    isTerminal,
    maxAttempts = DEFAULT_MAX_ATTEMPTS,
    intervalMs = DEFAULT_INTERVAL_MS,
    setTimer = setTimeout,
    clearTimer = clearTimeout,
    onExhausted,
  } = deps;

  let cancelled = false;
  let attempts = 0;
  let handle: TimerHandle | null = null;

  const stop = (): void => {
    cancelled = true;
    if (handle !== null) {
      clearTimer(handle);
      handle = null;
    }
  };

  const schedule = (): void => {
    handle = setTimer(() => {
      void tick();
    }, intervalMs);
  };

  const finishExhausted = (): void => {
    stop();
    onExhausted?.();
  };

  const tick = async (): Promise<void> => {
    if (cancelled) return;
    attempts += 1;

    let app: KycApplication;
    try {
      app = await poll();
    } catch {
      // A failed poll still counts as an attempt; retry on schedule until exhausted.
      if (cancelled) return;
      if (attempts >= maxAttempts) finishExhausted();
      else schedule();
      return;
    }

    if (cancelled) return; // cancelled while awaiting -> drop the result
    onUpdate(app);

    if (isTerminal(app.status)) stop();
    else if (attempts >= maxAttempts) finishExhausted();
    else schedule();
  };

  schedule(); // first poll after one interval
  return { cancel: stop };
}
