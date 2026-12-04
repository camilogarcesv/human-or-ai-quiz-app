import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Quiz } from '../../shared/content-schema.ts';
import type { GameStats } from '../../shared/protocol.ts';
import { closedQuestionIds } from './quiz-nav.ts';
import { rankPlayers } from './ranking.ts';
import { computeStats } from './stats.ts';
import type { GameState } from './types.ts';

export interface GameResults {
  quizTitle: string;
  generatedAt: string;
  finished: boolean;
  ranking: { position: number; nickname: string; score: number; correctCount: number }[];
  stats: Omit<GameStats, 'fastestCorrect'> & {
    fastestCorrect: Omit<NonNullable<GameStats['fastestCorrect']>, 'playerId'> | null;
  };
  answers: {
    nickname: string;
    questionId: string;
    optionId: string;
    correct: boolean;
    responseMs: number;
    points: number;
  }[];
}

/**
 * The results file. Player ids are left out on purpose: an id is enough to take over
 * a player's seat, so it must not end up in a downloaded file.
 */
export function buildResults(state: GameState, quiz: Quiz, now: number): GameResults {
  const closed = closedQuestionIds(state, quiz);
  const nickname = new Map(state.players.map((p) => [p.id, p.nickname]));
  const closedSet = new Set(closed);
  const { fastestCorrect, ...stats } = computeStats(quiz, state.players, state.answers, closed);
  return {
    quizTitle: quiz.title,
    generatedAt: new Date(now).toISOString(),
    finished: state.phase === 'FINAL',
    ranking: rankPlayers(state.players, state.answers, closed).map((r) => ({
      position: r.position,
      nickname: r.nickname,
      score: r.score,
      correctCount: r.correctCount,
    })),
    stats: {
      ...stats,
      fastestCorrect: fastestCorrect && {
        nickname: fastestCorrect.nickname,
        questionId: fastestCorrect.questionId,
        responseMs: fastestCorrect.responseMs,
      },
    },
    answers: state.answers
      .filter((a) => closedSet.has(a.questionId))
      .map((a) => ({
        nickname: nickname.get(a.playerId) ?? '(left)',
        questionId: a.questionId,
        optionId: a.optionId,
        correct: a.correct,
        responseMs: a.responseMs,
        points: a.points,
      })),
  };
}

/** Writes results/results-<timestamp>.json and returns its path. */
export async function writeResults(resultsDir: string, results: GameResults): Promise<string> {
  await mkdir(resultsDir, { recursive: true });
  const file = path.join(resultsDir, `results-${results.generatedAt.replace(/[:.]/g, '-')}.json`);
  await writeFile(file, `${JSON.stringify(results, null, 2)}\n`, 'utf8');
  return file;
}
