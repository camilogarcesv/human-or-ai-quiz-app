import type { Quiz } from '../../shared/content-schema.ts';
import { applyCommand, initialState } from '../game/engine.ts';
import { currentQuestion, deadline } from '../game/quiz-nav.ts';
import type { Command, CommandResult, GameState } from '../game/types.ts';
import type { Logger } from '../logger.ts';

export interface StateChange {
  previous: GameState;
  state: GameState;
  command: Command;
}

/**
 * Owns the single game: holds the current state, feeds commands to the pure engine with the
 * server clock, schedules the question time-out, logs everything and notifies listeners.
 */
export class GameRuntime {
  private current: GameState = initialState();
  private timeout: ReturnType<typeof setTimeout> | null = null;
  private readonly listeners = new Set<(change: StateChange) => void>();

  constructor(
    readonly quiz: Quiz,
    private readonly logger: Logger,
    private readonly now: () => number = Date.now,
  ) {}

  get state(): GameState {
    return this.current;
  }

  /** Called after every accepted command that changed the state. Returns an unsubscribe function. */
  subscribe(listener: (change: StateChange) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  dispatch(command: Command): CommandResult {
    const previous = this.current;
    const result = applyCommand(previous, command, { quiz: this.quiz, now: this.now() });
    if (!result.ok) {
      this.logger.info(
        {
          event: 'game.rejected',
          command: command.type,
          error: result.error,
          ...describe(command),
        },
        'command rejected',
      );
      return result;
    }
    this.current = result.state;
    this.log(previous, result.state, command);
    this.scheduleTimeUp();
    if (result.state !== previous) {
      for (const listener of this.listeners) listener({ previous, state: result.state, command });
    }
    return result;
  }

  dispose(): void {
    if (this.timeout) clearTimeout(this.timeout);
    this.timeout = null;
    this.listeners.clear();
  }

  /** Keeps exactly one timer armed for the running question's deadline (none when paused). */
  private scheduleTimeUp(): void {
    if (this.timeout) clearTimeout(this.timeout);
    this.timeout = null;
    const timer = this.current.phase === 'QUESTION' ? this.current.timer : null;
    const at = timer ? deadline(timer) : null;
    if (at === null) return;
    this.timeout = setTimeout(
      () => {
        this.timeout = null;
        // If the timer fired a hair early the engine refuses; just arm it again.
        if (!this.dispatch({ type: 'timeUp' }).ok) this.scheduleTimeUp();
      },
      Math.max(0, at - this.now()),
    );
  }

  private log(previous: GameState, state: GameState, command: Command): void {
    const details = describe(command);
    if (command.type === 'answer') {
      const record = state.answers.at(-1);
      this.logger.info({ event: 'answer.accepted', ...record }, 'answer');
    } else if (command.type === 'join') {
      this.logger.info(
        { event: 'player.joined', ...details, players: state.players.length },
        'player joined',
      );
    } else if (command.type !== 'next' && command.type !== 'timeUp') {
      this.logger.info({ event: `game.${command.type}`, ...details }, command.type);
    }
    if (
      previous.phase !== state.phase ||
      previous.roundIndex !== state.roundIndex ||
      previous.questionIndex !== state.questionIndex ||
      previous.finalView !== state.finalView
    ) {
      this.logger.info(
        {
          event: 'game.transition',
          from: previous.phase,
          to: state.phase,
          cause: command.type,
          round: state.roundIndex,
          question: currentQuestion(state, this.quiz)?.question.id ?? null,
          ...(state.phase === 'FINAL' && { view: state.finalView }),
        },
        `${previous.phase} -> ${state.phase}`,
      );
    }
  }
}

/** Loggable fields of a command (nicknames only on join). */
function describe(command: Command): Record<string, unknown> {
  const { type: _type, ...rest } = command;
  return rest;
}
