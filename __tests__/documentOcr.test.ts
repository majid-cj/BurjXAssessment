import { scanDocumentImage } from '~/services';

describe('scanDocumentImage (simulated on-device OCR)', () => {
  it('extracts a deterministic document number for a given image', async () => {
    const a = await scanDocumentImage('file:///doc-1.jpg', 0);
    const b = await scanDocumentImage('file:///doc-1.jpg', 0);
    expect(a.documentNumber).toMatch(/^P\d{8}$/);
    expect(a.documentNumber).toBe(b.documentNumber); // same image -> same number
    expect(a.confidence).toBeGreaterThan(0);
  });

  it('yields different numbers for different images', async () => {
    const a = await scanDocumentImage('file:///doc-1.jpg', 0);
    const b = await scanDocumentImage('file:///doc-2.jpg', 0);
    expect(a.documentNumber).not.toBe(b.documentNumber);
  });
});
