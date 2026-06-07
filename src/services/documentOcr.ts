// Simulated on-device OCR for the captured document image.
//
// Same signature a real on-device engine (Google ML Kit text recognition, Apple Vision)
// would expose — swap the body, keep the call site. Critically it stays ON-DEVICE: no
// network, no PII leaves the phone. The extraction here is a deterministic stand-in so the
// demo is reproducible; replace `scanDocumentImage` with the native module in production.

export interface DocumentScanResult {
  /** Extracted document number, or null when nothing legible was found. */
  documentNumber: string | null;
  /** 0..1 confidence — surfaced so the UI can ask the user to confirm low-confidence reads. */
  confidence: number;
}

const DEFAULT_SCAN_MS = 1200;

export async function scanDocumentImage(
  imageUri: string,
  delayMs = DEFAULT_SCAN_MS,
): Promise<DocumentScanResult> {
  await new Promise((resolve) => setTimeout(resolve, delayMs));

  // Deterministic pseudo-extraction so re-scanning the same image yields the same number.
  let hash = 0;
  for (let i = 0; i < imageUri.length; i += 1) {
    hash = (hash * 31 + imageUri.charCodeAt(i)) >>> 0;
  }
  const documentNumber = `P${String(hash).padStart(8, '0').slice(0, 8)}`;
  return { documentNumber, confidence: 0.82 };
}
