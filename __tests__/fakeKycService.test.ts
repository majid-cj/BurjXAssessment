import type { KycApplication } from '~/domain/kyc';
import {
  __resetFakeService,
  __seedServer,
  __setLatency,
  fetchKycApplication,
  pollKycStatus,
  saveKycDraft,
  submitKycApplication,
} from '~/services';

beforeEach(() => {
  __resetFakeService();
  __setLatency(0); // exercise the async paths without the simulated network wait
});

async function setDocAndSubmit(documentNumber: string): Promise<KycApplication> {
  await saveKycDraft({ document: { type: 'passport', documentNumber } });
  return submitKycApplication('app_local');
}

async function pollToTerminal(maxPolls = 6): Promise<KycApplication> {
  let app = await pollKycStatus();
  let polls = 1;
  while (app.status === 'submitted' && polls < maxPolls) {
    app = await pollKycStatus();
    polls += 1;
  }
  return app;
}

describe('fakeKycService — draft persistence', () => {
  it('promotes not_started to draft on first save and advances updatedAt', async () => {
    const before = await fetchKycApplication();
    expect(before.status).toBe('not_started');

    const saved = await saveKycDraft({
      personalInfo: { legalName: 'Jane Doe', dateOfBirth: '1990-01-01', nationality: 'AE' },
    });
    expect(saved.status).toBe('draft');
    expect(saved.personalInfo?.legalName).toBe('Jane Doe');
    expect(saved.updatedAt > before.updatedAt).toBe(true);
  });

  it('refuses to overwrite a locked (submitted) application', async () => {
    await setDocAndSubmit('PASS123'); // -> submitted
    const attempted = await saveKycDraft({
      personalInfo: { legalName: 'Should Not Apply', dateOfBirth: '1990-01-01', nationality: 'AE' },
    });
    expect(attempted.status).toBe('submitted');
    expect(attempted.personalInfo?.legalName).toBeUndefined(); // unchanged
  });
});

describe('fakeKycService — deterministic outcomes (test areas #6)', () => {
  it('reaches approved for a normal document number', async () => {
    const submitted = await setDocAndSubmit('PASS123');
    expect(submitted.status).toBe('submitted');

    const terminal = await pollToTerminal();
    expect(terminal.status).toBe('approved');
  });

  it('reaches rejected with a (PII-free) reason for REJECT', async () => {
    await setDocAndSubmit('REJECT');
    const terminal = await pollToTerminal();
    expect(terminal.status).toBe('rejected');
    expect(terminal.rejectionReason).toBeTruthy();
  });

  it('reaches requires_more_info with requiredFields for MOREINFO', async () => {
    await setDocAndSubmit('MOREINFO');
    const terminal = await pollToTerminal();
    expect(terminal.status).toBe('requires_more_info');
    expect(terminal.requiredFields).toEqual(['address.line1']);
  });

  it('normalises the trigger code (case + whitespace insensitive)', async () => {
    await setDocAndSubmit('  reject  ');
    const terminal = await pollToTerminal();
    expect(terminal.status).toBe('rejected');
  });
});

describe('fakeKycService — failure & retry (test area #7)', () => {
  it('FAIL rejects submit and leaves status unchanged so retry succeeds', async () => {
    await saveKycDraft({ document: { type: 'passport', documentNumber: 'FAIL' } });
    await expect(submitKycApplication('app_local')).rejects.toThrow('NETWORK_ERROR');

    const afterFail = await fetchKycApplication();
    expect(afterFail.status).toBe('draft'); // never moved to submitted

    // Fix the document and retry -> succeeds and resolves to approved.
    await saveKycDraft({ document: { type: 'passport', documentNumber: 'PASS123' } });
    const submitted = await submitKycApplication('app_local');
    expect(submitted.status).toBe('submitted');
    const terminal = await pollToTerminal();
    expect(terminal.status).toBe('approved');
  });
});

describe('fakeKycService — idempotency & polling termination', () => {
  it('returns the stored result for a repeated submit id (no re-decide)', async () => {
    await saveKycDraft({ document: { type: 'passport', documentNumber: 'REJECT' } });
    const first = await submitKycApplication('app_local');
    const second = await submitKycApplication('app_local');
    expect(second.status).toBe('submitted');
    expect(second.updatedAt).toBe(first.updatedAt); // same stored result, not a fresh submit
  });

  it('polling past terminal returns the same terminal state (caller stops)', async () => {
    await setDocAndSubmit('PASS123');
    const terminal = await pollToTerminal();
    expect(terminal.status).toBe('approved');

    const again = await pollKycStatus();
    expect(again.status).toBe('approved');
    expect(again.updatedAt).toBe(terminal.updatedAt); // no further state change
  });

  it('allows resubmit after requires_more_info to re-decide (idempotency cleared)', async () => {
    await saveKycDraft({ document: { type: 'passport', documentNumber: 'MOREINFO' } });
    await submitKycApplication('app_local');
    const moreInfo = await pollToTerminal();
    expect(moreInfo.status).toBe('requires_more_info');

    // requires_more_info is editable: fix the document and resubmit the same id.
    await saveKycDraft({ document: { type: 'passport', documentNumber: 'PASS123' } });
    const resubmitted = await submitKycApplication('app_local');
    expect(resubmitted.status).toBe('submitted'); // re-decided, not the cached more-info result

    const terminal = await pollToTerminal();
    expect(terminal.status).toBe('approved');
  });

  it('__seedServer builds conflict fixtures (e.g. a committed server state)', async () => {
    __seedServer({ status: 'submitted', updatedAt: '2026-03-01T00:00:00.000Z' });
    const app = await fetchKycApplication();
    expect(app.status).toBe('submitted');
    expect(app.updatedAt).toBe('2026-03-01T00:00:00.000Z');
  });
});
