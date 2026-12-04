import { describe, expect, it } from 'vitest';
import { applyCommand, initialState } from './engine.ts';
import { deadline } from './quiz-nav.ts';
import { answer, atFirstQuestion, join, next, play, testQuiz } from './test-fixtures.ts';
import { MAX_PLAYERS, type Command, type GameState } from './types.ts';

const quiz = testQuiz();
const apply = (state: GameState, command: Command, now = 0) =>
  applyCommand(state, command, { quiz, now });

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

describe('initial state', () => {
  it('starts in an empty LOBBY', () => {
    expect(initialState()).toMatchObject({
      phase: 'LOBBY',
      roundIndex: -1,
      players: [],
      answers: [],
    });
  });
});

describe('join', () => {
  it('adds a connected player with a cleaned nickname', () => {
    const s = play(initialState(), [[join('id1', '  Ana  '), 42]]);
    expect(s.players).toEqual([{ id: 'id1', nickname: 'Ana', connected: true, joinedAt: 42 }]);
  });

  it('rejects a nickname that is taken, ignoring case', () => {
    const s = play(initialState(), [[join('a', 'Ana'), 0]]);
    expect(apply(s, join('b', 'ANA'))).toMatchObject({ ok: false, error: 'nickname_taken' });
  });

  it('rejects invalid nicknames with a friendly message', () => {
    const r = apply(initialState(), join('a', '   '));
    expect(r).toMatchObject({ ok: false, error: 'invalid_nickname', message: expect.any(String) });
  });

  it('rejects a second join with the same playerId', () => {
    const s = play(initialState(), [[join('a', 'Ana'), 0]]);
    expect(apply(s, join('a', 'Bob'))).toMatchObject({ ok: false, error: 'not_allowed' });
  });

  it(`caps the game at ${MAX_PLAYERS} players`, () => {
    let s = initialState();
    for (let i = 0; i < MAX_PLAYERS; i++) s = play(s, [[join(`p${i}`), 0]]);
    expect(apply(s, join('late'))).toMatchObject({ ok: false, error: 'game_full' });
  });

  it('lets late joiners in mid-question, with 0 points, and they may still answer', () => {
    const s = play(atFirstQuestion(), [
      [join('late'), 2000],
      [answer('late', 'q1', 'ai'), 2000],
    ]);
    expect(s.phase).toBe('QUESTION');
    expect(s.answers.find((a) => a.playerId === 'late')).toMatchObject({ correct: true });
  });
});

describe('flow', () => {
  it('walks every phase in order, with leaderboards after the last question of each round', () => {
    let s = play(initialState(), [[join('a'), 0]]);
    const phases: string[] = [s.phase];
    const step = (cmd: Command, now: number) => {
      s = play(s, [[cmd, now]]);
      phases.push(
        `${s.phase}${s.phase === 'QUESTION' ? `:${s.roundIndex}.${s.questionIndex}` : ''}`,
      );
    };
    step(next, 0); // round 1 intro
    step(next, 0); // q1
    step({ type: 'timeUp' }, 15_000); // reveal q1
    step(next, 15_000); // q2 (no leaderboard: not last of round)
    step({ type: 'timeUp' }, 25_000); // reveal q2 (10 s timer)
    step(next, 25_000); // leaderboard (last of round)
    step(next, 25_000); // round 2 intro
    step(next, 25_000); // f1
    step({ type: 'timeUp' }, 40_000);
    step(next, 40_000); // leaderboard
    step(next, 40_000); // final
    expect(phases).toEqual([
      'LOBBY',
      'ROUND_INTRO',
      'QUESTION:0.0',
      'REVEAL',
      'QUESTION:0.1',
      'REVEAL',
      'LEADERBOARD',
      'ROUND_INTRO',
      'QUESTION:1.0',
      'REVEAL',
      'LEADERBOARD',
      'FINAL',
    ]);
    expect(s.finalView).toBe('podium');
  });

  it('can start with nobody joined (rehearsal)', () => {
    expect(apply(initialState(), next)).toMatchObject({
      ok: true,
      state: { phase: 'ROUND_INTRO' },
    });
  });

  it('enters ROUND_INTRO with no question and no timer', () => {
    const s = play(initialState(), [[next, 0]]);
    expect(s).toMatchObject({
      phase: 'ROUND_INTRO',
      roundIndex: 0,
      questionIndex: -1,
      timer: null,
    });
  });

  it('starts each question with its own timer (default or per-question)', () => {
    const s = atFirstQuestion(['a']);
    expect(s.timer).toEqual({
      startedAt: 1000,
      durationMs: 15_000,
      pausedAt: null,
      pausedMs: 0,
      closedAt: null,
    });
    const q2 = play(s, [
      [{ type: 'timeUp' }, 16_000],
      [next, 17_000],
    ]);
    expect(q2.timer?.durationMs).toBe(10_000);
  });

  it('ignores Next while a question is running', () => {
    expect(apply(atFirstQuestion(), next, 2000)).toMatchObject({ ok: false, error: 'not_allowed' });
  });

  it('honours showLeaderboardAfter overrides in the content', () => {
    const custom = testQuiz();
    custom.rounds[0]!.questions[0]!.showLeaderboardAfter = true;
    custom.rounds[0]!.questions[1]!.showLeaderboardAfter = false;
    let s = atFirstQuestion(['a'], custom);
    s = play(
      s,
      [
        [{ type: 'timeUp' }, 16_000],
        [next, 16_000],
      ],
      custom,
    );
    expect(s.phase).toBe('LEADERBOARD');
    s = play(
      s,
      [
        [next, 17_000],
        [{ type: 'timeUp' }, 27_000],
        [next, 27_000],
      ],
      custom,
    );
    expect(s.phase).toBe('ROUND_INTRO');
  });

  it('switches between podium and stats on the final screen', () => {
    let s = play(initialState(), [
      [next, 0],
      [next, 0],
      [{ type: 'timeUp' }, 15_000],
      [next, 0],
      [{ type: 'timeUp' }, 30_000],
    ]);
    s = play(s, [
      [next, 0],
      [next, 0],
      [next, 0],
      [{ type: 'timeUp' }, 60_000],
      [next, 0],
      [next, 0],
    ]);
    expect(s).toMatchObject({ phase: 'FINAL', finalView: 'podium' });
    s = play(s, [[next, 0]]);
    expect(s.finalView).toBe('stats');
    s = play(s, [[next, 0]]);
    expect(s.finalView).toBe('podium');
  });

  it('restart goes back to LOBBY, keeps players and resets every score', () => {
    let s = play(atFirstQuestion(), [[answer('a', 'q1', 'ai'), 2000]]);
    s = play(s, [[{ type: 'restart' }, 3000]]);
    expect(s).toEqual({ ...initialState(), players: s.players });
    expect(s.players.map((p) => p.id)).toEqual(['a', 'b']);
  });

  it('never mutates the state it is given', () => {
    const s = deepFreeze(atFirstQuestion());
    expect(() => apply(s, answer('a', 'q1', 'ai'), 2000)).not.toThrow();
    expect(() => apply(s, { type: 'pause' }, 2000)).not.toThrow();
    expect(() => apply(s, { type: 'kick', playerId: 'a' }, 2000)).not.toThrow();
  });
});

describe('answers', () => {
  it('scores a correct answer from server time since the question opened', () => {
    const s = play(atFirstQuestion(), [[answer('a', 'q1', 'ai'), 1000 + 3000]]);
    // 3 s of 15 s -> (1 - 0.1) * 1000
    expect(s.answers).toEqual([
      {
        playerId: 'a',
        questionId: 'q1',
        optionId: 'ai',
        correct: true,
        responseMs: 3000,
        points: 900,
      },
    ]);
  });

  it('records wrong answers with 0 points', () => {
    const s = play(atFirstQuestion(), [[answer('a', 'q1', 'human'), 1500]]);
    expect(s.answers[0]).toMatchObject({ correct: false, points: 0 });
  });

  it('accepts an answer at 0 s (1000 points) and at exactly the limit (500 points)', () => {
    const fast = play(atFirstQuestion(), [[answer('a', 'q1', 'ai'), 1000]]);
    expect(fast.answers[0]?.points).toBe(1000);
    const lastMoment = play(atFirstQuestion(), [[answer('a', 'q1', 'ai'), 16_000]]);
    expect(lastMoment.answers[0]?.points).toBe(500);
  });

  it('rejects late answers even before the time-up tick is processed', () => {
    expect(apply(atFirstQuestion(), answer('a', 'q1', 'ai'), 16_001)).toMatchObject({
      ok: false,
      error: 'late',
    });
  });

  it('locks the first answer: a second one is a duplicate', () => {
    const s = play(atFirstQuestion(), [[answer('a', 'q1', 'ai'), 2000]]);
    expect(apply(s, answer('a', 'q1', 'human'), 2500)).toMatchObject({
      ok: false,
      error: 'duplicate',
    });
  });

  it.each([
    ['unknown player', answer('ghost', 'q1', 'ai'), 'unknown_player'],
    ['another question', answer('a', 'q2', 'human'), 'wrong_question'],
    ['an option from another round', answer('a', 'q1', 'real'), 'invalid_option'],
  ] as const)('rejects %s', (_label, cmd, error) => {
    expect(apply(atFirstQuestion(), cmd, 2000)).toMatchObject({ ok: false, error });
  });

  it('rejects answers outside QUESTION', () => {
    const lobby = play(initialState(), [[join('a'), 0]]);
    expect(apply(lobby, answer('a', 'q1', 'ai'))).toMatchObject({ ok: false, error: 'not_open' });
    const reveal = play(atFirstQuestion(), [[{ type: 'timeUp' }, 16_000]]);
    expect(apply(reveal, answer('a', 'q1', 'ai'), 16_000)).toMatchObject({
      ok: false,
      error: 'not_open',
    });
  });
});

describe('question closing', () => {
  it('closes as soon as every connected player has answered', () => {
    let s = play(atFirstQuestion(), [[answer('a', 'q1', 'ai'), 2000]]);
    expect(s.phase).toBe('QUESTION');
    s = play(s, [[answer('b', 'q1', 'human'), 4000]]);
    expect(s.phase).toBe('REVEAL');
    expect(s.timer?.closedAt).toBe(4000);
  });

  it('does not wait for disconnected players', () => {
    const s = play(atFirstQuestion(), [
      [{ type: 'disconnect', playerId: 'b' }, 1500],
      [answer('a', 'q1', 'ai'), 2000],
    ]);
    expect(s.phase).toBe('REVEAL');
  });

  it('closes when the last player who has not answered disconnects or is kicked', () => {
    const answered = play(atFirstQuestion(['a', 'b', 'c']), [[answer('a', 'q1', 'ai'), 2000]]);
    const afterDisconnect = play(answered, [
      [{ type: 'disconnect', playerId: 'b' }, 2500],
      [{ type: 'kick', playerId: 'c' }, 2600],
    ]);
    expect(afterDisconnect.phase).toBe('REVEAL');
  });

  it('keeps running when nobody is connected', () => {
    const s = play(atFirstQuestion(['a']), [[{ type: 'disconnect', playerId: 'a' }, 2000]]);
    expect(s.phase).toBe('QUESTION');
  });

  it('closes on timeUp only once the time has really run out', () => {
    const s = atFirstQuestion();
    expect(apply(s, { type: 'timeUp' }, 15_999)).toMatchObject({ ok: false, error: 'not_allowed' });
    expect(apply(s, { type: 'timeUp' }, 16_000)).toMatchObject({
      ok: true,
      state: { phase: 'REVEAL' },
    });
  });

  it('marks players who rejoin as connected again', () => {
    const s = play(atFirstQuestion(), [
      [{ type: 'disconnect', playerId: 'a' }, 2000],
      [{ type: 'connect', playerId: 'a' }, 3000],
    ]);
    expect(s.players.find((p) => p.id === 'a')?.connected).toBe(true);
    expect(apply(s, { type: 'connect', playerId: 'ghost' })).toMatchObject({
      ok: false,
      error: 'unknown_player',
    });
  });
});

describe('pause / resume', () => {
  it('excludes paused time from response time and shifts the deadline', () => {
    const s = play(atFirstQuestion(), [
      [{ type: 'pause' }, 3000], // 2 s elapsed
      [{ type: 'resume' }, 13_000], // paused 10 s
      [answer('a', 'q1', 'ai'), 14_000], // 3 s of active time
    ]);
    expect(s.answers[0]?.responseMs).toBe(3000);
    expect(deadline(s.timer!)).toBe(1000 + 10_000 + 15_000);
  });

  it('rejects answers and time-up while paused', () => {
    const s = play(atFirstQuestion(), [[{ type: 'pause' }, 3000]]);
    expect(apply(s, answer('a', 'q1', 'ai'), 4000)).toMatchObject({ ok: false, error: 'paused' });
    expect(apply(s, { type: 'timeUp' }, 99_000)).toMatchObject({ ok: false, error: 'not_allowed' });
    expect(deadline(s.timer!)).toBeNull();
  });

  it('only pauses a running question, and only resumes a paused one', () => {
    expect(apply(initialState(), { type: 'pause' })).toMatchObject({
      ok: false,
      error: 'not_allowed',
    });
    expect(apply(atFirstQuestion(), { type: 'resume' }, 2000)).toMatchObject({
      ok: false,
      error: 'not_allowed',
    });
    const paused = play(atFirstQuestion(), [[{ type: 'pause' }, 2000]]);
    expect(apply(paused, { type: 'pause' }, 2500)).toMatchObject({
      ok: false,
      error: 'not_allowed',
    });
  });

  it('counts a pause that is still running when the question closes as paused time', () => {
    const s = play(atFirstQuestion(['a', 'b']), [
      [answer('a', 'q1', 'ai'), 2000],
      [{ type: 'pause' }, 3000],
      [{ type: 'kick', playerId: 'b' }, 8000],
    ]);
    expect(s.phase).toBe('REVEAL');
    expect(s.timer).toMatchObject({ pausedAt: null, pausedMs: 5000, closedAt: 8000 });
  });
});

describe('kick', () => {
  it('removes the player and their answers', () => {
    const s = play(atFirstQuestion(), [
      [answer('a', 'q1', 'ai'), 2000],
      [{ type: 'kick', playerId: 'a' }, 3000],
    ]);
    expect(s.players.map((p) => p.id)).toEqual(['b']);
    expect(s.answers).toEqual([]);
  });

  it('rejects unknown players', () => {
    expect(apply(initialState(), { type: 'kick', playerId: 'x' })).toMatchObject({
      ok: false,
      error: 'unknown_player',
    });
  });

  it('frees the nickname so the kicked person can rejoin as a new player', () => {
    const s = play(atFirstQuestion(), [
      [{ type: 'kick', playerId: 'a' }, 2000],
      [join('a2', 'a'), 2500],
    ]);
    expect(s.players.map((p) => p.nickname)).toEqual(['b', 'a']);
  });
});
