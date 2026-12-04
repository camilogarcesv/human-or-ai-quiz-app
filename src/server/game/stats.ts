import type { Option, Question, Quiz } from '../../shared/content-schema.ts';
import type { GameStats, QuestionStat, RoundStat } from '../../shared/protocol.ts';
import { allQuestions } from './quiz-nav.ts';
import type { AnswerRecord, Player } from './types.ts';

const ratio = (part: number, whole: number) => (whole === 0 ? null : part / whole);

/** How many players picked each option of a question. */
export function voteCounts(
  answers: readonly AnswerRecord[],
  questionId: string,
  options: readonly Option[],
): Record<string, number> {
  const votes = Object.fromEntries(options.map((o) => [o.id, 0]));
  for (const a of answers)
    if (a.questionId === questionId && a.optionId in votes) votes[a.optionId]!++;
  return votes;
}

function labelFor(q: Question): string {
  if (q.type === 'image')
    return q.prompt ? `${q.prompt} (${q.image.replace(/^images\//, '')})` : q.image;
  return q.text.length > 80 ? `${q.text.slice(0, 77)}…` : q.text;
}

/** Group stats for the final screen, computed only from closed questions. */
export function computeStats(
  quiz: Quiz,
  players: readonly Player[],
  answers: readonly AnswerRecord[],
  closedQuestionIds: readonly string[],
): GameStats {
  const closed = new Set(closedQuestionIds);
  const counted = answers.filter((a) => closed.has(a.questionId));
  const refs = allQuestions(quiz).filter((r) => closed.has(r.question.id));

  const questions: QuestionStat[] = refs.map(({ round, question, number }) => {
    const own = counted.filter((a) => a.questionId === question.id);
    const correct = own.filter((a) => a.correct).length;
    return {
      questionId: question.id,
      roundId: round.id,
      number,
      label: labelFor(question),
      answers: own.length,
      correct,
      accuracy: ratio(correct, own.length),
      votes: voteCounts(own, question.id, round.options),
    };
  });

  const rounds: RoundStat[] = quiz.rounds
    .filter((round) => round.questions.some((q) => closed.has(q.id)))
    .map((round) => {
      const own = questions.filter((q) => q.roundId === round.id);
      const total = own.reduce((n, q) => n + q.answers, 0);
      const correct = own.reduce((n, q) => n + q.correct, 0);
      return {
        roundId: round.id,
        title: round.title,
        answers: total,
        accuracy: ratio(correct, total),
      };
    });

  // "AI fooled us": items whose right answer is "ai", in rounds that offer "human" as the other option.
  const aiItems = new Set(
    refs
      .filter((r) => r.question.correct === 'ai' && r.round.options.some((o) => o.id === 'human'))
      .map((r) => r.question.id),
  );
  const aiAnswers = counted.filter((a) => aiItems.has(a.questionId));
  const markedHuman = aiAnswers.filter((a) => a.optionId === 'human').length;

  const answered = questions.filter((q) => q.accuracy !== null);
  const hardest = answered.reduce<QuestionStat | null>(
    (m, q) => (!m || q.accuracy! < m.accuracy! ? q : m),
    null,
  );
  const easiest = answered.reduce<QuestionStat | null>(
    (m, q) => (!m || q.accuracy! > m.accuracy! ? q : m),
    null,
  );

  const fastest = counted
    .filter((a) => a.correct)
    .reduce<AnswerRecord | null>((m, a) => (!m || a.responseMs < m.responseMs ? a : m), null);
  const fastestPlayer = fastest && players.find((p) => p.id === fastest.playerId);

  return {
    totalAnswers: counted.length,
    accuracy: ratio(counted.filter((a) => a.correct).length, counted.length),
    aiFooledUs: {
      rate: ratio(markedHuman, aiAnswers.length),
      aiAnswers: aiAnswers.length,
      markedHuman,
    },
    hardest,
    easiest,
    fastestCorrect:
      fastest && fastestPlayer
        ? {
            playerId: fastest.playerId,
            nickname: fastestPlayer.nickname,
            questionId: fastest.questionId,
            responseMs: fastest.responseMs,
          }
        : null,
    rounds,
    questions,
  };
}
