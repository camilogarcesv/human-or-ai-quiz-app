import { describe, expect, it } from 'vitest';
import { initialState } from './engine.ts';
import { closedQuestionIds } from './quiz-nav.ts';
import { computeStats, voteCounts } from './stats.ts';
import { answer, atFirstQuestion, join, next, play, testQuiz } from './test-fixtures.ts';

const quiz = testQuiz();

/** Full game: q1 (ai), q2 (human), f1 (real). */
function finishedGame() {
  let s = atFirstQuestion(['a', 'b', 'c']); // q1 opens at 1000
  s = play(s, [
    [answer('a', 'q1', 'ai'), 2000], // correct, 1 s
    [answer('b', 'q1', 'human'), 3000], // fooled
    [answer('c', 'q1', 'human'), 4000], // fooled
    [next, 5000], // q2 opens at 5000
    [answer('a', 'q2', 'human'), 5500], // correct, 0.5 s  <- fastest
    [answer('b', 'q2', 'human'), 6000], // correct
    [answer('c', 'q2', 'ai'), 7000],
    [next, 8000], // leaderboard
    [next, 8000], // round 2 intro
    [next, 9000], // f1 opens at 9000
    [answer('a', 'f1', 'real'), 10_000],
    [answer('b', 'f1', 'real'), 11_000],
    [answer('c', 'f1', 'real'), 12_000],
    [next, 13_000], // leaderboard
    [next, 13_000], // final
  ]);
  expect(s.phase).toBe('FINAL');
  return s;
}

describe('computeStats', () => {
  it('computes the final-screen numbers', () => {
    const s = finishedGame();
    const stats = computeStats(quiz, s.players, s.answers, closedQuestionIds(s, quiz));
    expect(stats.totalAnswers).toBe(9);
    expect(stats.accuracy).toBeCloseTo(6 / 9);
    expect(stats.aiFooledUs).toEqual({ rate: 2 / 3, aiAnswers: 3, markedHuman: 2 });
    expect(stats.hardest?.questionId).toBe('q1');
    expect(stats.easiest?.questionId).toBe('f1');
    expect(stats.fastestCorrect).toEqual({
      playerId: 'a',
      nickname: 'a',
      questionId: 'q2',
      responseMs: 500,
    });
    expect(stats.rounds).toEqual([
      { roundId: 'r1', title: 'Round 1', answers: 6, accuracy: 3 / 6 },
      { roundId: 'r2', title: 'Round 2', answers: 3, accuracy: 1 },
    ]);
    expect(stats.questions.map((q) => [q.number, q.votes])).toEqual([
      [1, { human: 2, ai: 1 }],
      [2, { human: 2, ai: 1 }],
      [3, { real: 3, fake: 0 }],
    ]);
  });

  it('handles a game where nobody answered', () => {
    const s = play(initialState(), [[join('a'), 0]]);
    const stats = computeStats(quiz, s.players, s.answers, ['q1', 'q2', 'f1']);
    expect(stats).toMatchObject({
      totalAnswers: 0,
      accuracy: null,
      aiFooledUs: { rate: null },
      hardest: null,
      easiest: null,
      fastestCorrect: null,
    });
  });

  it('never counts the question that is still open', () => {
    const s = play(atFirstQuestion(), [[answer('a', 'q1', 'ai'), 2000]]);
    expect(closedQuestionIds(s, quiz)).toEqual([]);
    expect(computeStats(quiz, s.players, s.answers, closedQuestionIds(s, quiz)).totalAnswers).toBe(
      0,
    );
  });
});

describe('closedQuestionIds', () => {
  it('includes the current question only once it has closed', () => {
    const open = atFirstQuestion(['a']);
    expect(closedQuestionIds(open, quiz)).toEqual([]);
    const revealed = play(open, [[{ type: 'timeUp' }, 16_000]]);
    expect(closedQuestionIds(revealed, quiz)).toEqual(['q1']);
    const intro2 = play(revealed, [
      [next, 0],
      [{ type: 'timeUp' }, 30_000],
      [next, 0],
      [next, 0],
    ]);
    expect(intro2.phase).toBe('ROUND_INTRO');
    expect(closedQuestionIds(intro2, quiz)).toEqual(['q1', 'q2']);
  });
});

describe('voteCounts', () => {
  it('counts each option, starting at zero', () => {
    const s = play(atFirstQuestion(['a', 'b', 'c']), [[answer('a', 'q1', 'ai'), 2000]]);
    expect(voteCounts(s.answers, 'q1', quiz.rounds[0]!.options)).toEqual({ human: 0, ai: 1 });
  });
});
