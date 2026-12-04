import { describe, expect, it } from 'vitest';
import { scoreAnswer } from './scoring.ts';

const timerMs = 15_000;

describe('scoreAnswer (Kahoot formula)', () => {
  it('gives 1000 points for a correct answer at 0 s', () => {
    expect(scoreAnswer({ correct: true, responseMs: 0, timerMs })).toBe(1000);
  });

  it('gives 500 points for a correct answer at exactly the limit', () => {
    expect(scoreAnswer({ correct: true, responseMs: timerMs, timerMs })).toBe(500);
  });

  it('gives 750 points at half time', () => {
    expect(scoreAnswer({ correct: true, responseMs: 7_500, timerMs })).toBe(750);
  });

  it('rounds to the nearest point', () => {
    // (1 - (1000 / 15000) / 2) * 1000 = 966.67
    expect(scoreAnswer({ correct: true, responseMs: 1_000, timerMs })).toBe(967);
    // 3 s of 20 s: (1 - 0.075) * 1000 = 925
    expect(scoreAnswer({ correct: true, responseMs: 3_000, timerMs: 20_000 })).toBe(925);
  });

  it('always stays within 500..1000 for correct answers', () => {
    for (let ms = 0; ms <= timerMs; ms += 137) {
      const points = scoreAnswer({ correct: true, responseMs: ms, timerMs });
      expect(points).toBeGreaterThanOrEqual(500);
      expect(points).toBeLessThanOrEqual(1000);
    }
  });

  it('gives 0 for a wrong answer, however fast', () => {
    expect(scoreAnswer({ correct: false, responseMs: 0, timerMs })).toBe(0);
    expect(scoreAnswer({ correct: false, responseMs: timerMs, timerMs })).toBe(0);
  });

  it('refuses late answers (after the limit) and nonsense input', () => {
    expect(() => scoreAnswer({ correct: true, responseMs: timerMs + 1, timerMs })).toThrow(
      RangeError,
    );
    expect(() => scoreAnswer({ correct: true, responseMs: -1, timerMs })).toThrow(RangeError);
    expect(() => scoreAnswer({ correct: true, responseMs: Number.NaN, timerMs })).toThrow(
      RangeError,
    );
    expect(() => scoreAnswer({ correct: true, responseMs: 0, timerMs: 0 })).toThrow(RangeError);
  });
});
