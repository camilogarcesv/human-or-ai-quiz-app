import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { logger } from '../logger.ts';
import { testQuiz } from '../game/test-fixtures.ts';
import { GameRuntime, type StateChange } from './runtime.ts';

let runtime: GameRuntime;
let changes: StateChange[];

beforeEach(() => {
  vi.useFakeTimers({ now: 0 });
  runtime = new GameRuntime(testQuiz(), logger);
  changes = [];
  runtime.subscribe((c) => changes.push(c));
  runtime.dispatch({ type: 'join', playerId: 'a', nickname: 'Ana' });
  runtime.dispatch({ type: 'join', playerId: 'b', nickname: 'Bob' });
  runtime.dispatch({ type: 'next' }); // round intro
});

afterEach(() => {
  runtime.dispose();
  vi.useRealTimers();
});

describe('GameRuntime', () => {
  it('reveals automatically when the server timer runs out', () => {
    runtime.dispatch({ type: 'next' }); // q1, 15 s
    vi.advanceTimersByTime(14_999);
    expect(runtime.state.phase).toBe('QUESTION');
    vi.advanceTimersByTime(1);
    expect(runtime.state.phase).toBe('REVEAL');
    expect(changes.at(-1)?.command).toEqual({ type: 'timeUp' });
  });

  it('moves the deadline by the length of a pause', () => {
    runtime.dispatch({ type: 'next' });
    vi.advanceTimersByTime(5_000);
    runtime.dispatch({ type: 'pause' });
    vi.advanceTimersByTime(60_000);
    expect(runtime.state.phase).toBe('QUESTION');
    runtime.dispatch({ type: 'resume' });
    vi.advanceTimersByTime(9_999);
    expect(runtime.state.phase).toBe('QUESTION');
    vi.advanceTimersByTime(1);
    expect(runtime.state.phase).toBe('REVEAL');
  });

  it('cancels the timer when everyone answers early', () => {
    runtime.dispatch({ type: 'next' });
    vi.advanceTimersByTime(2_000);
    runtime.dispatch({ type: 'answer', playerId: 'a', questionId: 'q1', optionId: 'ai' });
    runtime.dispatch({ type: 'answer', playerId: 'b', questionId: 'q1', optionId: 'ai' });
    expect(runtime.state.phase).toBe('REVEAL');
    expect(vi.getTimerCount()).toBe(0);
    expect(runtime.state.answers.map((a) => a.responseMs)).toEqual([2000, 2000]);
  });

  it('clears the timer on restart', () => {
    runtime.dispatch({ type: 'next' });
    runtime.dispatch({ type: 'restart' });
    expect(runtime.state.phase).toBe('LOBBY');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('only notifies listeners about accepted commands', () => {
    const before = changes.length;
    const result = runtime.dispatch({
      type: 'answer',
      playerId: 'a',
      questionId: 'q1',
      optionId: 'ai',
    });
    expect(result).toMatchObject({ ok: false, error: 'not_open' });
    expect(changes.length).toBe(before);
  });
});
