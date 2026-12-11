import { describe, expect, it } from 'vitest';
import { LoginSchema, RegisterSchema } from './schemas';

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
