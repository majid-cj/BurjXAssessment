// PII-safe logging. KYC fields (legal name, DOB, document number) are sensitive;
// never log them. App code uses `safeLog` only — never `console.log(application)`.

// `__DEV__` is injected by Metro/jest at runtime. Declared here (module-scoped) so
// this file typechecks even though react-native's globals aren't in our `types`.
declare const __DEV__: boolean;

const PII_KEYS = new Set(['legalName', 'dateOfBirth', 'documentNumber']);

/** Deep-clone `value`, replacing any PII-classified key's value with `'***'`. */
export function redact<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => redact(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      out[key] = PII_KEYS.has(key) ? '***' : redact(val);
    }
    return out as unknown as T;
  }
  return value;
}

/** DEV-only console log, always redacted. The only sanctioned logging in app code. */
export function safeLog(label: string, data?: unknown): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    // eslint-disable-next-line no-console
    console.log(`[kyc] ${label}`, data === undefined ? '' : redact(data));
  }
}
