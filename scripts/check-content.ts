/**
 * Validates content/quiz.json and its images.
 *
 *   npm run check-content
 *
 * Exits with code 1 on schema errors or missing images. Oversized images only warn.
 */
import path from 'node:path';
import { ContentError, MAX_IMAGE_BYTES, inspectImages, loadQuiz } from '../src/server/content.ts';

const contentDir = path.resolve('content');

try {
  const quiz = await loadQuiz(contentDir);
  const { missing, oversized } = await inspectImages(quiz, contentDir);
  const questions = quiz.rounds.flatMap((r) => r.questions);
  const totalSeconds = questions.reduce(
    (s, q) => s + (q.timeSeconds ?? quiz.defaultTimeSeconds),
    0,
  );

  console.log(`"${quiz.title}": ${quiz.rounds.length} rounds, ${questions.length} questions`);
  for (const round of quiz.rounds) {
    const [a, b] = round.options;
    console.log(
      `  - ${round.title} (${round.questions.length} questions, ${a.label} / ${b.label})`,
    );
  }
  console.log(
    `  Answer time if every timer runs out: ${Math.round(totalSeconds / 60)} min ${totalSeconds % 60} s`,
  );

  for (const { image, bytes } of oversized) {
    console.warn(
      `WARN   ${image} is ${Math.round(bytes / 1024)} KB (keep images under ${MAX_IMAGE_BYTES / 1024} KB)`,
    );
  }
  for (const image of missing) console.error(`ERROR  ${image} is missing in content/`);

  if (missing.length > 0) process.exit(1);
  console.log(oversized.length ? 'OK with warnings.' : 'OK.');
} catch (err) {
  if (err instanceof ContentError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}
