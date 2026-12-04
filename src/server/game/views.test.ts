import { describe, expect, it } from 'vitest';
import { initialState } from './engine.ts';
import { answer, atFirstQuestion, join, next, play, testQuiz } from './test-fixtures.ts';
import { buildHostView, buildPlayerView } from './views.ts';

const quiz = testQuiz();

describe('buildPlayerView', () => {
  it('has no "me" before joining, and the player count', () => {
    const s = play(initialState(), [[join('a'), 0]]);
    expect(buildPlayerView(s, quiz, null, 0)).toMatchObject({
      phase: 'LOBBY',
      me: null,
      playerCount: 1,
    });
  });

  it('never contains the correct answer while the question is open', () => {
    const s = play(atFirstQuestion(), [[answer('a', 'q1', 'ai'), 2000]]);
    const view = buildPlayerView(s, quiz, 'a', 2000);
    expect(view.question).toMatchObject({
      id: 'q1',
      number: 1,
      total: 3,
      myAnswer: 'ai',
      text: null,
    });
    expect(view.result).toBeNull();
    // Belt and braces: nothing that looks like the solution or a score is in the payload.
    const json = JSON.stringify(view);
    expect(json).not.toMatch(/correct(OptionId)?"/i);
    expect(view.me?.score).toBe(0);
  });

  it('shows the text of text questions on the phone, but not image paths', () => {
    let s = play(atFirstQuestion(['a']), [[answer('a', 'q1', 'ai'), 2000]]);
    expect(JSON.stringify(buildPlayerView(s, quiz, 'a', 2000))).not.toContain('images/');
    s = play(s, [[next, 3000]]);
    expect(buildPlayerView(s, quiz, 'a', 3000).question?.text).toBe('Hi');
  });

  it('shows result, points, total and position after the reveal', () => {
    const s = play(atFirstQuestion(), [
      [answer('a', 'q1', 'human'), 2000],
      [answer('b', 'q1', 'ai'), 4000], // 3 s -> 900
    ]);
    expect(s.phase).toBe('REVEAL');
    expect(buildPlayerView(s, quiz, 'b', 4000)).toMatchObject({
      me: { score: 900, position: 1, correctCount: 1, streak: 1 },
      result: { optionId: 'ai', correct: true, points: 900, correctOptionId: 'ai' },
    });
    expect(buildPlayerView(s, quiz, 'a', 4000)).toMatchObject({
      me: { score: 0, position: 2 },
      result: { optionId: 'human', correct: false, points: 0 },
    });
  });

  it('reports "no answer" for players who missed the question', () => {
    const s = play(atFirstQuestion(), [[{ type: 'timeUp' }, 16_000]]);
    expect(buildPlayerView(s, quiz, 'a', 16_000).result).toMatchObject({
      optionId: null,
      correct: false,
      points: 0,
    });
  });

  it('gives a final summary', () => {
    let s = atFirstQuestion(['a']);
    s = play(s, [
      [answer('a', 'q1', 'ai'), 1000],
      [next, 2000],
      [answer('a', 'q2', 'ai'), 2000],
      [next, 3000],
      [next, 3000],
      [next, 3000],
      [answer('a', 'f1', 'real'), 3000],
      [next, 4000],
      [next, 4000],
    ]);
    expect(buildPlayerView(s, quiz, 'a', 4000).final).toEqual({
      position: 1,
      totalPlayers: 1,
      score: 2000,
      correctCount: 2,
      totalQuestions: 3,
    });
  });
});

describe('buildHostView', () => {
  it('lists players, images to preload and the join URL in the lobby', () => {
    const s = play(initialState(), [[join('a', 'Ana'), 0]]);
    expect(buildHostView(s, quiz, 0, 'https://q.example')).toMatchObject({
      phase: 'LOBBY',
      joinUrl: 'https://q.example',
      players: [{ id: 'a', nickname: 'Ana', connected: true }],
      imageUrls: ['/content/images/q1.webp'],
      totalQuestions: 3,
      question: null,
    });
  });

  it('counts answers during a question without revealing them', () => {
    const s = play(atFirstQuestion(['a', 'b', 'c']), [
      [answer('a', 'q1', 'ai'), 2000],
      [{ type: 'disconnect', playerId: 'c' }, 2500],
    ]);
    const view = buildHostView(s, quiz, 3000, null);
    expect(view.question).toMatchObject({
      imageUrl: '/content/images/q1.webp',
      answered: 1,
      expected: 2,
    });
    expect(view.question?.timer).toEqual({
      durationMs: 15_000,
      remainingMs: 13_000,
      endsAt: 16_000,
      paused: false,
      closed: false,
    });
    expect(view.reveal).toBeNull();
  });

  it('shows votes and the correct option on reveal', () => {
    const s = play(atFirstQuestion(), [
      [answer('a', 'q1', 'ai'), 2000],
      [answer('b', 'q1', 'human'), 2000],
    ]);
    expect(buildHostView(s, quiz, 2000, null).reveal).toEqual({
      correctOptionId: 'ai',
      votes: { human: 1, ai: 1 },
      text: null,
    });
  });

  it('shows the top 5 with previous positions on the leaderboard', () => {
    let s = atFirstQuestion(['a', 'b']);
    s = play(s, [
      [answer('a', 'q1', 'ai'), 1000], // a leads after q1
      [answer('b', 'q1', 'human'), 1000],
      [next, 2000], // q2
      [answer('a', 'q2', 'ai'), 2000],
      [answer('b', 'q2', 'human'), 2000], // b: 1000
      [next, 3000], // leaderboard
    ]);
    expect(s.phase).toBe('LEADERBOARD');
    const rows = buildHostView(s, quiz, 3000, null).leaderboard!;
    expect(rows.map((r) => [r.playerId, r.position, r.previousPosition])).toEqual([
      ['a', 1, 1],
      ['b', 1, 2],
    ]);
  });
});
