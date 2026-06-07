// Pure input masks for text fields. Kept React-free so they're unit-testable and
// reusable across forms. A mask maps raw keystrokes → the display string; it never
// validates (yup does that on submit) — it only shapes what the user sees.

/**
 * Progressive `YYYY-MM-DD` mask. Strips non-digits, caps at 8 digits, and inserts a
 * hyphen only *between* segments (never trailing) so backspace deletes naturally.
 *
 *   "1996"      → "1996"
 *   "19960"     → "1996-0"
 *   "19960630"  → "1996-06-30"
 *   "1996-06-3" → "1996-06-3"  (idempotent on already-masked input)
 */
export function maskDate(input: string): string {
  const digits = input.replace(/\D/g, '').slice(0, 8);
  const parts = [digits.slice(0, 4)];
  if (digits.length > 4) parts.push(digits.slice(4, 6));
  if (digits.length > 6) parts.push(digits.slice(6, 8));
  return parts.join('-');
}
