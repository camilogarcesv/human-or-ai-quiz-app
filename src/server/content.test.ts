import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ContentError, MAX_IMAGE_BYTES, loadContent } from './content.ts';

async function contentDir(quiz: unknown, images: Record<string, number> = {}): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'quiz-content-'));
  await mkdir(path.join(dir, 'images'));
  await writeFile(
    path.join(dir, 'quiz.json'),
    typeof quiz === 'string' ? quiz : JSON.stringify(quiz),
  );
  for (const [name, bytes] of Object.entries(images)) {
    await writeFile(path.join(dir, 'images', name), Buffer.alloc(bytes));
  }
  return dir;
}

const quiz = {
  title: 'T',
  defaultTimeSeconds: 15,
  rounds: [
    {
      id: 'r',
      title: 'R',
      options: [
        { id: 'human', label: 'Human', icon: 'user' },
        { id: 'ai', label: 'AI', icon: 'bot' },
      ],
      questions: [{ id: 'q', type: 'image', image: 'images/a.webp', correct: 'ai' }],
    },
  ],
};

describe('loadContent', () => {
  it('loads valid content and reports oversized images as warnings', async () => {
    const dir = await contentDir(quiz, { 'a.webp': MAX_IMAGE_BYTES + 1 });
    const { images } = await loadContent(dir);
    expect(images.oversized).toEqual([{ image: 'images/a.webp', bytes: MAX_IMAGE_BYTES + 1 }]);
  });

  it('fails fast when an image is missing', async () => {
    const dir = await contentDir(quiz);
    await expect(loadContent(dir)).rejects.toThrow(/image "images\/a.webp" does not exist/);
  });

  it('fails with a readable error on broken JSON', async () => {
    const dir = await contentDir('{ nope');
    await expect(loadContent(dir)).rejects.toBeInstanceOf(ContentError);
    await expect(loadContent(dir)).rejects.toThrow(/not valid JSON/);
  });
});
