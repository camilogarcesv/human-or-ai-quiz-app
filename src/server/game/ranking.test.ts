import { describe, expect, it } from 'vitest';
import { rankPlayers } from './ranking.ts';
import type { AnswerRecord, Player } from './types.ts';

const player = (id: string): Player => ({
  id,
  nickname: id.toUpperCase(),
  connected: true,
  joinedAt: 0,
});
const ans = (
  playerId: string,
  questionId: string,
  correct: boolean,
  responseMs: number,
  points: number,
): AnswerRecord => ({
  playerId,
  questionId,
  optionId: correct ? 'ok' : 'no',
  correct,
  responseMs,
  points,
});

describe('rankPlayers', () => {
  it('orders by score', () => {
    const rows = rankPlayers(
      [player('a'), player('b')],
      [ans('a', 'q1', true, 9000, 700), ans('b', 'q1', true, 1000, 967)],
      ['q1'],
    );
    expect(rows.map((r) => [r.playerId, r.position, r.score])).toEqual([
      ['b', 1, 967],
      ['a', 2, 700],
    ]);
  });

  it('breaks score ties by number of correct answers', () => {
    // a: one perfect answer (1000). b: two slow answers (500 + 500).
    const answers = [
      ans('a', 'q1', true, 0, 1000),
      ans('b', 'q1', true, 15000, 500),
      ans('b', 'q2', true, 15000, 500),
    ];
    expect(
      rankPlayers([player('a'), player('b')], answers, ['q1', 'q2']).map((r) => r.playerId),
    ).toEqual(['b', 'a']);
  });

  it('then by total response time of correct answers (lower wins)', () => {
    // Same score (1500) and same correct count (2), different total time.
    const answers = [
      ans('a', 'q1', true, 0, 1000),
      ans('a', 'q2', true, 15000, 500), // 15 000 ms
      ans('b', 'q1', true, 6000, 800),
      ans('b', 'q2', true, 6000, 700), // 12 000 ms (points made up to tie)
    ];
    const rows = rankPlayers([player('a'), player('b')], answers, ['q1', 'q2']);
    expect(rows.map((r) => [r.playerId, r.position])).toEqual([
      ['b', 1],
      ['a', 2],
    ]);
  });

  it('shares a position when players tie on every criterion', () => {
    const rows = rankPlayers([player('b'), player('a'), player('c')], [], ['q1']);
    expect(rows.map((r) => [r.playerId, r.position])).toEqual([
      ['a', 1],
      ['b', 1],
      ['c', 1],
    ]);
  });

  it('ignores answers to questions that are not closed yet', () => {
    const rows = rankPlayers(
      [player('a')],
      [ans('a', 'q1', true, 0, 1000), ans('a', 'q2', true, 0, 1000)],
      ['q1'],
    );
    expect(rows[0]).toMatchObject({ score: 1000, correctCount: 1 });
  });

  it('counts the streak of correct answers ending at the latest question (display only)', () => {
    const answers = [
      ans('a', 'q1', false, 0, 0),
      ans('a', 'q2', true, 0, 1000),
      ans('a', 'q3', true, 0, 1000),
      ans('b', 'q1', true, 0, 1000),
    ];
    const rows = rankPlayers([player('a'), player('b')], answers, ['q1', 'q2', 'q3']);
    expect(rows.find((r) => r.playerId === 'a')?.streak).toBe(2);
    // b missed q2 and q3: no answer breaks the streak.
    expect(rows.find((r) => r.playerId === 'b')?.streak).toBe(0);
    // Streaks never add points.
    expect(rows.find((r) => r.playerId === 'a')?.score).toBe(2000);
  });
});
