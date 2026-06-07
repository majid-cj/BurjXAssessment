import { reconcile } from '~/domain/kyc';
import type { KycApplication } from '~/domain/kyc';

const OLD = '2026-01-01T00:00:00.000Z';
const NEW = '2026-02-01T00:00:00.000Z';

function makeApp(overrides: Partial<KycApplication> = {}): KycApplication {
  return {
    id: 'app_local',
    status: 'draft',
    currentStep: 'personal_info',
    updatedAt: OLD,
    ...overrides,
  };
}

describe('reconcile — branch matrix', () => {
  it('no_local: takes the server when there is no local draft', () => {
    const server = makeApp({ status: 'draft', currentStep: 'document', updatedAt: NEW });
    const r = reconcile(null, server);
    expect(r.resolution).toBe('no_local');
    expect(r.application).toBe(server);
    expect(r.step).toBe('document');
    expect(r.droppedLocalChanges).toBe(false);
  });

  it('local_wins: draft window, local newer wins by updatedAt', () => {
    const server = makeApp({ status: 'draft', currentStep: 'personal_info', updatedAt: OLD });
    const local = makeApp({ status: 'draft', currentStep: 'address', updatedAt: NEW });
    const r = reconcile(local, server);
    expect(r.resolution).toBe('local_wins');
    expect(r.application).toBe(local);
    expect(r.step).toBe('address');
    expect(r.droppedLocalChanges).toBe(false);
  });

  it('server_wins: draft window, local older loses', () => {
    const server = makeApp({ status: 'draft', currentStep: 'document', updatedAt: NEW });
    const local = makeApp({ status: 'draft', currentStep: 'address', updatedAt: OLD });
    const r = reconcile(local, server);
    expect(r.resolution).toBe('server_wins');
    expect(r.application).toBe(server);
    expect(r.step).toBe('document');
    expect(r.droppedLocalChanges).toBe(false);
  });

  it.each(['submitted', 'approved', 'rejected'] as const)(
    'server_wins + droppedLocalChanges when server is %s and local has unsynced edits',
    (status) => {
      const server = makeApp({ status, updatedAt: OLD });
      const local = makeApp({ status: 'draft', currentStep: 'address', updatedAt: NEW });
      const r = reconcile(local, server);
      expect(r.resolution).toBe('server_wins');
      expect(r.application).toBe(server); // never overwritten by local
      expect(r.step).toBe('status');
      expect(r.droppedLocalChanges).toBe(true);
    },
  );

  it('locked server but local not newer => not flagged as dropped', () => {
    const server = makeApp({ status: 'submitted', updatedAt: NEW });
    const local = makeApp({ status: 'draft', updatedAt: OLD });
    const r = reconcile(local, server);
    expect(r.resolution).toBe('server_wins');
    expect(r.step).toBe('status');
    expect(r.droppedLocalChanges).toBe(false);
  });

  it('merged_more_info: preserves local required-field value on server base, routes to first step', () => {
    const server = makeApp({
      status: 'requires_more_info',
      requiredFields: ['address.line1'],
      currentStep: 'status',
      updatedAt: OLD,
      address: { country: 'AE', city: 'Dubai', line1: 'Old St 1' },
    });
    const local = makeApp({
      status: 'draft',
      updatedAt: NEW,
      address: { country: 'AE', city: 'Dubai', line1: 'New St 123' },
    });
    const r = reconcile(local, server);
    expect(r.resolution).toBe('merged_more_info');
    expect(r.step).toBe('address'); // first required field's step
    expect(r.application.status).toBe('requires_more_info'); // server authoritative for status
    expect(r.application.address?.line1).toBe('New St 123'); // local required value merged in
  });
});
