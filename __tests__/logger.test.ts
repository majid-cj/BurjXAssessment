import { redact, safeLog } from '~/utils/logger';

describe('redact', () => {
  it('masks PII keys and preserves non-PII', () => {
    const appLike = {
      personalInfo: { legalName: 'Jane Doe', dateOfBirth: '1990-01-01', nationality: 'AE' },
      document: { type: 'passport', documentNumber: 'X1234567' },
    };
    const r = redact(appLike);
    expect(r.personalInfo.legalName).toBe('***');
    expect(r.personalInfo.dateOfBirth).toBe('***');
    expect(r.document.documentNumber).toBe('***');
    expect(r.personalInfo.nationality).toBe('AE'); // not PII-classified
    expect(r.document.type).toBe('passport');
  });

  it('recurses into arrays', () => {
    const r = redact([{ legalName: 'A' }, { legalName: 'B' }]);
    expect(r[0]?.legalName).toBe('***');
    expect(r[1]?.legalName).toBe('***');
  });
});

describe('safeLog', () => {
  it('never sends raw PII to the console', () => {
    const globalRef = globalThis as { __DEV__?: boolean };
    const previousDev = globalRef.__DEV__;
    globalRef.__DEV__ = true; // force the DEV logging path

    const spy = jest.spyOn(console, 'log').mockImplementation(() => {});
    safeLog('saved', {
      personalInfo: { legalName: 'Jane Doe', dateOfBirth: '1990-01-01', nationality: 'AE' },
    });

    const serialised = JSON.stringify(spy.mock.calls);
    expect(serialised).not.toContain('Jane Doe');
    expect(serialised).not.toContain('1990-01-01');
    expect(serialised).toContain('***'); // proves it logged, redacted

    spy.mockRestore();
    globalRef.__DEV__ = previousDev;
  });
});
