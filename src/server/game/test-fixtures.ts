import type { Quiz } from '../../shared/content-schema.ts';
import { applyCommand, initialState } from './engine.ts';
import type { Command, GameState } from './types.ts';

/** Two rounds: r1 (q1 = ai, q2 = human, 10 s) and r2 (f1 = real). Default timer 15 s. */
export function testQuiz(): Quiz {
  return {
    title: 'Test quiz',
    defaultTimeSeconds: 15,
    rounds: [
      {
        id: 'r1',
        title: 'Round 1',
        options: [
          { id: 'human', label: 'Human', icon: 'user' },
          { id: 'ai', label: 'AI', icon: 'bot' },
        ],
        questions: [
          { id: 'q1', type: 'image', image: 'images/q1.webp', correct: 'ai' },
          { id: 'q2', type: 'text', text: 'Hi', correct: 'human', timeSeconds: 10 },
        ],
      },
      {
        id: 'r2',
        title: 'Round 2',
        options: [
          { id: 'real', label: 'Real', icon: 'check' },
          { id: 'fake', label: 'Fake', icon: 'x' },
        ],
        questions: [{ id: 'f1', type: 'text', text: 'Fact', correct: 'real' }],
      },
    ],
  };
}

/**
 * Applies commands in order, each at its own time, and fails loudly on the first rejection.
 * `[command, now]` pairs keep tests readable: `play(state, [[{ type: 'next' }, 0]])`.
 */
export function play(
  state: GameState,
  steps: [Command, number][],
  quiz: Quiz = testQuiz(),
): GameState {
  for (const [command, now] of steps) {
    const result = applyCommand(state, command, { quiz, now });
    if (!result.ok) {
      throw new Error(
        `${command.type} rejected at ${now}: ${result.error} ${result.message ?? ''}`,
      );
    }
    state = result.state;
  }
  return state;
}

export const join = (id: string, nickname = id): Command => ({
  type: 'join',
  playerId: id,
  nickname,
});
export const next: Command = { type: 'next' };
export const answer = (playerId: string, questionId: string, optionId: string): Command => ({
  type: 'answer',
  playerId,
  questionId,
  optionId,
});

/** Lobby with players a, b (and c if asked), then straight into the first question at t=1000. */
export function atFirstQuestion(players = ['a', 'b'], quiz: Quiz = testQuiz()): GameState {
  return play(
    initialState(),
    [...players.map((p): [Command, number] => [join(p), 0]), [next, 0], [next, 1000]],
    quiz,
  );
}
