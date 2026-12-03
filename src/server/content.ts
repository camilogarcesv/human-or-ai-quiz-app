import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { QuizSchema, formatIssues, type Quiz } from '../shared/content-schema.ts';

export const MAX_IMAGE_BYTES = 400 * 1024;

export class ContentError extends Error {
  readonly problems: string[];
  constructor(file: string, problems: string[]) {
    super(`Invalid content in ${file}:\n  - ${problems.join('\n  - ')}`);
    this.name = 'ContentError';
    this.problems = problems;
  }
}

export interface ImageReport {
  missing: string[];
  oversized: { image: string; bytes: number }[];
}

/** Reads and validates content/quiz.json. Throws ContentError with readable problems. */
export async function loadQuiz(contentDir: string): Promise<Quiz> {
  const file = path.join(contentDir, 'quiz.json');
  let raw: string;
  try {
    raw = await readFile(file, 'utf8');
  } catch {
    throw new ContentError(file, ['file not found or not readable']);
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (err) {
    throw new ContentError(file, [`not valid JSON (${(err as Error).message})`]);
  }
  const parsed = QuizSchema.safeParse(json);
  if (!parsed.success) throw new ContentError(file, formatIssues(parsed.error));
  return parsed.data;
}

/** Lists image questions whose file is missing, or larger than MAX_IMAGE_BYTES. */
export async function inspectImages(quiz: Quiz, contentDir: string): Promise<ImageReport> {
  const report: ImageReport = { missing: [], oversized: [] };
  for (const round of quiz.rounds) {
    for (const q of round.questions) {
      if (q.type !== 'image') continue;
      try {
        const { size } = await stat(path.join(contentDir, q.image));
        if (size > MAX_IMAGE_BYTES) report.oversized.push({ image: q.image, bytes: size });
      } catch {
        report.missing.push(q.image);
      }
    }
  }
  return report;
}

/** Loads the quiz and fails if any image is missing. Oversized images are returned as warnings. */
export async function loadContent(
  contentDir: string,
): Promise<{ quiz: Quiz; images: ImageReport }> {
  const quiz = await loadQuiz(contentDir);
  const images = await inspectImages(quiz, contentDir);
  if (images.missing.length > 0) {
    throw new ContentError(
      path.join(contentDir, 'quiz.json'),
      images.missing.map((img) => `image "${img}" does not exist in ${contentDir}`),
    );
  }
  return { quiz, images };
}
