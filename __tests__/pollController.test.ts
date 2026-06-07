import type { KycApplication, KycStatus } from '~/domain/kyc';
import { startPolling } from '~/polling/pollController';

function appWith(status: KycStatus): KycApplication {
  return { id: 'a', status, currentStep: 'status', updatedAt: '2026-01-01T00:00:00.000Z' };
}

const isTerminal = (s: KycStatus): boolean =>
  s === 'approved' || s === 'rejected' || s === 'requires_more_info';

describe('pollController (bounded + cancellable)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('polls until terminal then stops (submitted, submitted, approved)', async () => {
    const poll = jest
      .fn(() => Promise.resolve(appWith('approved')))
      .mockResolvedValueOnce(appWith('submitted'))
      .mockResolvedValueOnce(appWith('submitted'))
      .mockResolvedValueOnce(appWith('approved'));
    const onUpdate = jest.fn();

    // Inject jest's (faked) timers to prove the seam is used.
    startPolling({ poll, onUpdate, isTerminal, intervalMs: 1000, setTimer: setTimeout, clearTimer: clearTimeout });

    await jest.advanceTimersByTimeAsync(1000); // tick 1 -> submitted
    await jest.advanceTimersByTimeAsync(1000); // tick 2 -> submitted
    await jest.advanceTimersByTimeAsync(1000); // tick 3 -> approved (terminal)
    await jest.advanceTimersByTimeAsync(5000); // no further ticks after terminal

    expect(poll).toHaveBeenCalledTimes(3);
    expect(onUpdate).toHaveBeenCalledTimes(3);
    expect(onUpdate).toHaveBeenLastCalledWith(appWith('approved'));
  });

  it('stops at maxAttempts when never terminal, and signals exhaustion', async () => {
    const poll = jest.fn(() => Promise.resolve(appWith('submitted')));
    const onUpdate = jest.fn();
    const onExhausted = jest.fn();

    startPolling({ poll, onUpdate, isTerminal, intervalMs: 1000, maxAttempts: 3, onExhausted });

    await jest.advanceTimersByTimeAsync(1000);
    await jest.advanceTimersByTimeAsync(1000);
    await jest.advanceTimersByTimeAsync(1000);
    await jest.advanceTimersByTimeAsync(10000); // would-be further ticks never fire

    expect(poll).toHaveBeenCalledTimes(3);
    expect(onExhausted).toHaveBeenCalledTimes(1);
  });

  it('cancel() halts further polls and clears the pending timer', async () => {
    const poll = jest.fn(() => Promise.resolve(appWith('submitted')));
    const onUpdate = jest.fn();

    const handle = startPolling({ poll, onUpdate, isTerminal, intervalMs: 1000 });

    await jest.advanceTimersByTimeAsync(1000); // tick 1
    expect(poll).toHaveBeenCalledTimes(1);

    handle.cancel();
    await jest.advanceTimersByTimeAsync(10000); // nothing scheduled survives cancel
    expect(poll).toHaveBeenCalledTimes(1);
  });
});
