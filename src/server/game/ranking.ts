import type { AnswerRecord, Player } from './types.ts';

export interface RankedPlayer {
  playerId: string;
  nickname: string;
  connected: boolean;
  score: number;
  correctCount: number;
  /** Sum of response times of correct answers; the last tie-breaker (lower wins). */
  correctResponseMs: number;
  /** Consecutive correct answers ending with the latest closed question. Display only. */
  streak: number;
  /** 1-based. Players tied on every criterion share a position. */
  position: number;
}

/**
 * Ranks players on the closed questions only (in play order).
 * Order: score, then number of correct answers, then total correct response time (lower wins).
 */
export function rankPlayers(
  players: readonly Player[],
  answers: readonly AnswerRecord[],
  closedQuestionIds: readonly string[],
): RankedPlayer[] {
  const closed = new Set(closedQuestionIds);
  const byPlayer = new Map<string, Map<string, AnswerRecord>>();
  for (const a of answers) {
    if (!closed.has(a.questionId)) continue;
    let own = byPlayer.get(a.playerId);
    if (!own) byPlayer.set(a.playerId, (own = new Map()));
    own.set(a.questionId, a);
  }

  const rows = players.map((p) => {
    const own = byPlayer.get(p.id) ?? new Map<string, AnswerRecord>();
    let score = 0;
    let correctCount = 0;
    let correctResponseMs = 0;
    for (const a of own.values()) {
      score += a.points;
      if (a.correct) {
        correctCount++;
        correctResponseMs += a.responseMs;
      }
    }
    let streak = 0;
    for (let i = closedQuestionIds.length - 1; i >= 0; i--) {
      if (!own.get(closedQuestionIds[i]!)?.correct) break;
      streak++;
    }
    return {
      playerId: p.id,
      nickname: p.nickname,
      connected: p.connected,
      score,
      correctCount,
      correctResponseMs,
      streak,
      position: 0,
    };
  });

  const compare = (a: RankedPlayer, b: RankedPlayer) =>
    b.score - a.score ||
    b.correctCount - a.correctCount ||
    a.correctResponseMs - b.correctResponseMs;
  rows.sort((a, b) => compare(a, b) || a.nickname.localeCompare(b.nickname));
  rows.forEach((row, i) => {
    const prev = rows[i - 1];
    row.position = prev && compare(prev, row) === 0 ? prev.position : i + 1;
  });
  return rows;
}
