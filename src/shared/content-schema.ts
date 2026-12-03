import { z } from 'zod';

/** Icons the content file may use. Mapped to lucide-react icons on the client. */
export const OPTION_ICONS = ['user', 'bot', 'check', 'x'] as const;

const id = z
  .string()
  .regex(/^[a-z0-9][a-z0-9_-]{0,31}$/, 'use 1-32 lowercase letters, digits, "-" or "_"');

const seconds = z.number().int().min(5).max(120);

/** Image paths are relative to content/ and must stay inside content/images/. */
const imagePath = z
  .string()
  .regex(
    /^images\/[A-Za-z0-9._-]+\.(webp|png|jpe?g|gif|avif|svg)$/i,
    'must look like "images/name.webp"',
  )
  .refine((p) => !p.includes('..'), 'must not contain ".."');

export const OptionSchema = z.object({
  id,
  label: z.string().trim().min(1).max(20),
  icon: z.enum(OPTION_ICONS),
});

const questionBase = {
  id,
  prompt: z.string().trim().min(1).max(120).optional(),
  correct: id,
  reveal: z.string().trim().min(1).max(300).optional(),
  timeSeconds: seconds.optional(),
  /** Show the leaderboard after this question. Default: only after a round's last question. */
  showLeaderboardAfter: z.boolean().optional(),
};

export const QuestionSchema = z.discriminatedUnion('type', [
  z.object({ ...questionBase, type: z.literal('image'), image: imagePath }),
  z.object({ ...questionBase, type: z.literal('text'), text: z.string().trim().min(1).max(600) }),
]);

export const RoundSchema = z
  .object({
    id,
    title: z.string().trim().min(1).max(80),
    subtitle: z.string().trim().min(1).max(120).optional(),
    options: z.tuple([OptionSchema, OptionSchema]),
    questions: z.array(QuestionSchema).min(1),
  })
  .superRefine((round, ctx) => {
    const [a, b] = round.options;
    if (a.id === b.id) {
      ctx.addIssue({
        code: 'custom',
        path: ['options', 1, 'id'],
        message: 'option ids must differ',
      });
    }
    round.questions.forEach((q, i) => {
      if (q.correct !== a.id && q.correct !== b.id) {
        ctx.addIssue({
          code: 'custom',
          path: ['questions', i, 'correct'],
          message: `"${q.correct}" is not one of this round's options (${a.id}, ${b.id})`,
        });
      }
    });
  });

export const QuizSchema = z
  .object({
    title: z.string().trim().min(1).max(80),
    defaultTimeSeconds: seconds,
    rounds: z.array(RoundSchema).min(1),
  })
  .superRefine((quiz, ctx) => {
    const seenRounds = new Set<string>();
    const seenQuestions = new Set<string>();
    quiz.rounds.forEach((round, r) => {
      if (seenRounds.has(round.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['rounds', r, 'id'],
          message: `duplicate round id "${round.id}"`,
        });
      }
      seenRounds.add(round.id);
      round.questions.forEach((q, i) => {
        if (seenQuestions.has(q.id)) {
          ctx.addIssue({
            code: 'custom',
            path: ['rounds', r, 'questions', i, 'id'],
            message: `duplicate question id "${q.id}"`,
          });
        }
        seenQuestions.add(q.id);
      });
    });
  });

export type Option = z.infer<typeof OptionSchema>;
export type OptionIcon = Option['icon'];
export type Question = z.infer<typeof QuestionSchema>;
export type Round = z.infer<typeof RoundSchema>;
export type Quiz = z.infer<typeof QuizSchema>;

/** Turns Zod issues into readable lines like `rounds[0].questions[2].correct: ...`. */
export function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path
      .map((part, i) =>
        typeof part === 'number' ? `[${part}]` : i === 0 ? String(part) : `.${String(part)}`,
      )
      .join('');
    return `${path || '(root)'}: ${issue.message}`;
  });
}
