import type { KycApplication } from '~/domain/kyc';
import { __resetFakeService, __setLatency } from '~/services';
import { createInMemoryStorage } from '~/storage';
import { makeKycStore } from '~/store';

beforeEach(() => {
  __resetFakeService();
  __setLatency(0);
});

describe('persist -> reload -> resume', () => {
  it('restores the persisted step + draft into a fresh store ("reload")', async () => {
    const storage = createInMemoryStorage();

    // First session: progress to the address step with a saved draft.
    const first = makeKycStore(storage);
    const draft: KycApplication = {
      id: 'app_local',
      status: 'draft',
      currentStep: 'address',
      updatedAt: '2026-05-01T00:00:00.000Z',
      personalInfo: { legalName: 'Jane Doe', dateOfBirth: '1990-01-01', nationality: 'AE' },
    };
    first.setState({ draft, currentStep: 'address' }); // persist writes synchronously

    // "Reload": a new store over the same storage rehydrates the persisted slice.
    const reloaded = makeKycStore(storage);
    await reloaded.persist.rehydrate();
    expect(reloaded.getState().currentStep).toBe('address');
    expect(reloaded.getState().draft?.personalInfo?.legalName).toBe('Jane Doe');
  });

  it('bootstrap reconciles the resumed draft against a fresh server (local_wins)', async () => {
    const storage = createInMemoryStorage();

    const first = makeKycStore(storage);
    first.setState({
      draft: {
        id: 'app_local',
        status: 'draft',
        currentStep: 'document',
        updatedAt: '2026-05-01T00:00:00.000Z',
        personalInfo: { legalName: 'Jane Doe', dateOfBirth: '1990-01-01', nationality: 'AE' },
        address: { country: 'AE', city: 'Dubai', line1: '123 Example Road' },
      },
      currentStep: 'document',
    });

    const reloaded = makeKycStore(storage);
    await reloaded.persist.rehydrate();
    await reloaded.getState().bootstrap();

    const state = reloaded.getState();
    expect(state.lastResolution).toBe('local_wins'); // newer local beats fresh epoch server
    expect(state.currentStep).toBe('document');
    expect(state.draft?.address?.line1).toBe('123 Example Road');
    expect(state.phase).toBe('idle');
  });
});
