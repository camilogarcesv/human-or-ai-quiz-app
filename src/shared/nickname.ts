export const NICKNAME_MAX_LENGTH = 16;

export type NicknameResult = { ok: true; nickname: string } | { ok: false; error: string };

/**
 * Cleans a nickname: Unicode-normalized, trimmed, inner whitespace collapsed.
 * Length is counted in characters as people see them (an emoji counts as one).
 */
export function normalizeNickname(raw: string): NicknameResult {
  const nickname = raw.normalize('NFC').trim().replace(/\s+/g, ' ');
  // Control and invisible formatting characters would let two names look identical.
  // The zero-width joiner (U+200D) stays allowed because composed emoji like 👩‍💻 need it.
  if (/\p{Cc}|(?!\u200D)\p{Cf}/u.test(nickname)) {
    return { ok: false, error: 'Please use letters, numbers or emoji.' };
  }
  const length = [...new Intl.Segmenter().segment(nickname)].length;
  if (length < 1) return { ok: false, error: 'Please enter a nickname.' };
  if (length > NICKNAME_MAX_LENGTH) {
    return { ok: false, error: `Keep it to ${NICKNAME_MAX_LENGTH} characters or fewer.` };
  }
  return { ok: true, nickname };
}

/** Case-insensitive comparison used for uniqueness ("Ana" and "ana" clash). */
export function nicknameKey(nickname: string): string {
  return nickname.normalize('NFC').toLocaleLowerCase('en');
}
