import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Host password check and host session tokens. A token lets the host page reconnect after
 * a refresh without typing the password again. Tokens live in memory only.
 */
export class HostAuth {
  private readonly passwordHash: Buffer;
  private readonly tokens = new Set<string>();

  constructor(password: string) {
    this.passwordHash = sha256(password);
  }

  /** Constant-time comparison (hashing first makes the lengths equal). */
  checkPassword(candidate: string): boolean {
    return timingSafeEqual(sha256(candidate), this.passwordHash);
  }

  issueToken(): string {
    const token = randomBytes(32).toString('base64url');
    this.tokens.add(token);
    return token;
  }

  isValidToken(token: string): boolean {
    return this.tokens.has(token);
  }
}

function sha256(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}
