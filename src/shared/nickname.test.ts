import { describe, expect, it } from 'vitest';
import { nicknameKey, normalizeNickname } from './nickname.ts';

describe('normalizeNickname', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeNickname('  Ana   María ')).toEqual({ ok: true, nickname: 'Ana María' });
  });

  it('rejects empty and whitespace-only names', () => {
    expect(normalizeNickname('').ok).toBe(false);
    expect(normalizeNickname('    ').ok).toBe(false);
  });

  it('allows exactly 16 characters and rejects 17', () => {
    expect(normalizeNickname('a'.repeat(16)).ok).toBe(true);
    expect(normalizeNickname('a'.repeat(17)).ok).toBe(false);
  });

  it('counts an emoji as one character', () => {
    expect(normalizeNickname('👩‍💻'.repeat(16)).ok).toBe(true);
  });

  it('rejects control and invisible formatting characters', () => {
    expect(normalizeNickname('Ana\u0007').ok).toBe(false);
    expect(normalizeNickname('An​a').ok).toBe(false);
  });
});

describe('nicknameKey', () => {
  it('makes uniqueness case-insensitive', () => {
    expect(nicknameKey('ANA')).toBe(nicknameKey('ana'));
  });
});
