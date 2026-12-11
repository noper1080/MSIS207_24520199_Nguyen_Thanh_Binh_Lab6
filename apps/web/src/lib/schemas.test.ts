import { describe, expect, it } from 'vitest';
import { LoginSchema, RegisterSchema, UploadSchema } from './schemas';

const login = { email: 'fan@example.com', password: 'x' };
const registration = { username: 'recoil_fan99', email: 'fan@example.com', password: 'a'.repeat(8) };

describe('LoginSchema', () => {
  it('accepts an email and any non-empty password', () => {
    expect(LoginSchema.safeParse(login).success).toBe(true);
  });

  it.each([
    ['malformed email', { ...login, email: 'fan@' }],
    ['empty email', { ...login, email: '' }],
    ['empty password', { ...login, password: '' }],
    ['missing password', { email: login.email }],
  ])('rejects %s', (_case, input) => {
    expect(LoginSchema.safeParse(input).success).toBe(false);
  });
});

describe('RegisterSchema', () => {
  it.each([
    ['a typical payload', registration],
    ['a 3 character username', { ...registration, username: 'abc' }],
    ['a 30 character username', { ...registration, username: 'a'.repeat(30) }],
    ['a 64 character password', { ...registration, password: 'a'.repeat(64) }],
  ])('accepts %s', (_case, input) => {
    expect(RegisterSchema.safeParse(input).success).toBe(true);
  });

  it.each([
    ['a 2 character username', 'username', { ...registration, username: 'ab' }],
    ['a 31 character username', 'username', { ...registration, username: 'a'.repeat(31) }],
    ['a username with a space', 'username', { ...registration, username: 'recoil fan' }],
    ['a username with a hyphen', 'username', { ...registration, username: 'recoil-fan' }],
    ['a malformed email', 'email', { ...registration, email: 'not-an-email' }],
    ['a 7 character password', 'password', { ...registration, password: 'a'.repeat(7) }],
    ['a 65 character password', 'password', { ...registration, password: 'a'.repeat(65) }],
  ])('rejects %s on the %s field', (_case, field, input) => {
    const result = RegisterSchema.safeParse(input);
    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual([field]);
  });
});

const file = (type: string, size = 1024) => new File([new Uint8Array(size)], 'evidence', { type });
const upload = { caption: 'Recoil pattern, round 3', file: file('image/png') };

describe('UploadSchema', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts %s', (type) => {
    expect(UploadSchema.safeParse({ ...upload, file: file(type) }).success).toBe(true);
  });

  it('accepts exactly 5 MB and a 500 character caption', () => {
    const input = { caption: 'a'.repeat(500), file: file('image/png', 5 * 1024 * 1024) };
    expect(UploadSchema.safeParse(input).success).toBe(true);
  });

  it.each([
    ['no file', 'file', { ...upload, file: undefined }],
    ['an SVG', 'file', { ...upload, file: file('image/svg+xml') }],
    ['an empty file', 'file', { ...upload, file: file('image/png', 0) }],
    ['5 MB + 1 byte', 'file', { ...upload, file: file('image/png', 5 * 1024 * 1024 + 1) }],
    ['a blank caption', 'caption', { ...upload, caption: '   ' }],
    ['a 501 character caption', 'caption', { ...upload, caption: 'a'.repeat(501) }],
  ])('rejects %s on the %s field', (_case, field, input) => {
    const result = UploadSchema.safeParse(input);
    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual([field]);
  });
});
