import { describe, expect, it } from 'vitest';
import { FORMAT_BY_MIME, MAX_UPLOAD_BYTES, SignRequestSchema } from './signSchemas';

describe('SignRequestSchema', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts %s', (mimeType) => {
    expect(SignRequestSchema.safeParse({ mimeType, size: 1024 }).success).toBe(true);
  });

  it('accepts exactly 5 MB', () => {
    expect(MAX_UPLOAD_BYTES).toBe(5 * 1024 * 1024);
    expect(SignRequestSchema.safeParse({ mimeType: 'image/png', size: MAX_UPLOAD_BYTES }).success).toBe(true);
  });

  it.each([
    ['an SVG (can carry scripts)', { mimeType: 'image/svg+xml', size: 1024 }],
    ['a GIF', { mimeType: 'image/gif', size: 1024 }],
    ['an executable', { mimeType: 'application/x-msdownload', size: 1024 }],
    ['a missing type', { size: 1024 }],
    ['an empty file', { mimeType: 'image/png', size: 0 }],
    ['a negative size', { mimeType: 'image/png', size: -1 }],
    ['a fractional size', { mimeType: 'image/png', size: 1.5 }],
    ['a size sent as text', { mimeType: 'image/png', size: '1024' }],
    ['5 MB + 1 byte', { mimeType: 'image/png', size: 5 * 1024 * 1024 + 1 }],
  ])('rejects %s', (_case, input) => {
    expect(SignRequestSchema.safeParse(input).success).toBe(false);
  });
});

describe('FORMAT_BY_MIME', () => {
  it('maps each type to the single format that will be signed', () => {
    expect(FORMAT_BY_MIME).toEqual({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' });
  });
});
