import type { KycApplication } from '~/domain/kyc';
import { __resetFakeService, __seedServer, __setLatency, fakeKycService } from '~/services';
import { createInMemoryStorage } from '~/storage';
import { makeKycStore, type KycStore } from '~/store';

beforeEach(() => {
  __resetFakeService();
  __setLatency(0);
});

function fullDraft(overrides: Partial<KycApplication> = {}): KycApplication {
  return {
    id: 'app_local',
    status: 'draft',
    currentStep: 'review',
    updatedAt: '2026-05-01T00:00:00.000Z',
    personalInfo: { legalName: 'Jane Doe', dateOfBirth: '1990-01-01', nationality: 'AE' },
    address: { country: 'AE', city: 'Dubai', line1: '123 Example Road' },
    document: { type: 'passport', documentNumber: 'PASS123' },
    ...overrides,
  };
}

async function fillAllSteps(store: KycStore, documentNumber: string): Promise<void> {
  await store.getState().bootstrap();
  await store.getState().updateField({
    personalInfo: { legalName: 'Jane Doe', dateOfBirth: '1990-01-01', nationality: 'AE' },
  });
  await store.getState().updateField({
    address: { country: 'AE', city: 'Dubai', line1: '123 Example Road' },
  });
  await store.getState().updateField({ document: { type: 'passport', documentNumber } });
}

async function waitFor(predicate: () => boolean, timeoutMs = 1000): Promise<void> {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new Error('waitFor: condition not met in time');
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

describe('kycStore — orchestration', () => {
  it('updateField persists the patch and advances the wizard', async () => {
    const store = makeKycStore(createInMemoryStorage());
    store.setState({ currentStep: 'personal_info' });

    await store.getState().updateField({
      personalInfo: { legalName: 'Jane Doe', dateOfBirth: '1990-01-01', nationality: 'AE' },
    });

    const s = store.getState();
    expect(s.draft?.personalInfo?.legalName).toBe('Jane Doe');
    expect(s.draft?.status).toBe('draft'); // promoted from not_started
    expect(s.currentStep).toBe('address'); // advanced
    expect(s.phase).toBe('idle');
  });

  it('submit on an incomplete draft routes to the earliest missing step and does not submit', async () => {
    const store = makeKycStore(createInMemoryStorage());
    store.setState({ draft: fullDraft({ address: undefined }) });

    await store.getState().submit();

    const s = store.getState();
    expect(s.lastError).toBe('MISSING_REQUIRED_FIELDS');
    expect(s.currentStep).toBe('address'); // earliest step with a missing field
    expect(s.server?.status ?? 'not_started').not.toBe('submitted'); // never submitted
  });

  it('bootstrap surfaces a committed-server conflict (server wins, local edits flagged dropped)', async () => {
    // The cross-reload conflict that only the tests can construct: server already approved.
    __seedServer({ status: 'approved', updatedAt: '2026-01-01T00:00:00.000Z' });
    const store = makeKycStore(createInMemoryStorage());
    store.setState({ draft: fullDraft({ updatedAt: '2026-05-01T00:00:00.000Z' }) }); // newer local

    await store.getState().bootstrap();

    const s = store.getState();
    expect(s.lastResolution).toBe('server_wins');
    expect(s.droppedLocalChanges).toBe(true);
    expect(s.currentStep).toBe('status');
    expect(s.server?.status).toBe('approved');
  });

  it('full flow: fill -> submit -> poll -> approved, routed to status', async () => {
    const store = makeKycStore(createInMemoryStorage(), fakeKycService, { pollIntervalMs: 2 });
    await fillAllSteps(store, 'PASS123');

    await store.getState().submit();
    expect(store.getState().server?.status).toBe('submitted'); // polling armed

    await waitFor(() => store.getState().server?.status === 'approved');
    const s = store.getState();
    expect(s.server?.status).toBe('approved');
    expect(s.currentStep).toBe('status');
    expect(s.phase).toBe('idle');
  });

  it('full flow: REJECT document -> poll -> rejected with reason', async () => {
    const store = makeKycStore(createInMemoryStorage(), fakeKycService, { pollIntervalMs: 2 });
    await fillAllSteps(store, 'REJECT');

    await store.getState().submit();
    await waitFor(() => store.getState().server?.status === 'rejected');

    const s = store.getState();
    expect(s.server?.status).toBe('rejected');
    expect(s.server?.rejectionReason).toBeTruthy();
    expect(s.currentStep).toBe('status');
  });

  it('clears the local draft on a terminal outcome so a reload starts fresh', async () => {
    const store = makeKycStore(createInMemoryStorage(), fakeKycService, { pollIntervalMs: 2 });
    await fillAllSteps(store, 'PASS123');

    await store.getState().submit();
    await waitFor(() => store.getState().server?.status === 'approved');

    const s = store.getState();
    expect(s.draft).toBeNull(); // completed application is no longer a resumable draft
    expect(s.server?.status).toBe('approved'); // result still shown this session
  });

  it('reset() lets the user start a brand-new application after a terminal outcome', async () => {
    const store = makeKycStore(createInMemoryStorage(), fakeKycService, { pollIntervalMs: 2 });
    await fillAllSteps(store, 'REJECT');
    await store.getState().submit();
    await waitFor(() => store.getState().server?.status === 'rejected');

    store.getState().reset();
    expect(store.getState().draft).toBeNull();
    expect(store.getState().currentStep).toBe('personal_info');

    // Backend is fresh: the new draft saves as 'draft' rather than being refused as the
    // still-locked 'rejected' state — proves reset() also cleared the simulated backend.
    await store.getState().updateField({
      personalInfo: { legalName: 'New User', dateOfBirth: '1991-02-02', nationality: 'AE' },
    });
    expect(store.getState().draft?.personalInfo?.legalName).toBe('New User');
    expect(store.getState().draft?.status).toBe('draft');
  });
});
