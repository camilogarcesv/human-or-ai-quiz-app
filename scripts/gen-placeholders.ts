/**
 * Writes simple placeholder images for every image question in content/quiz.json
 * whose file does not exist yet. Existing files are never overwritten.
 *
 *   npm run gen-placeholders
 */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { loadQuiz } from '../src/server/content.ts';

const contentDir = path.resolve('content');
const palettes = [
  ['#f59e0b', '#7c2d12'],
  ['#8b5cf6', '#0e7490'],
  ['#ec4899', '#1e3a8a'],
  ['#10b981', '#312e81'],
];

const quiz = await loadQuiz(contentDir);
await mkdir(path.join(contentDir, 'images'), { recursive: true });

let i = 0;
for (const round of quiz.rounds) {
  for (const q of round.questions) {
    if (q.type !== 'image') continue;
    const [from, to] = palettes[i++ % palettes.length]!;
    const file = path.join(contentDir, q.image);
    if (existsSync(file)) {
      console.log(`skip   ${q.image} (exists)`);
      continue;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/>
      </linearGradient></defs>
      <rect width="1600" height="900" fill="url(#g)"/>
      <circle cx="1250" cy="250" r="180" fill="#ffffff" fill-opacity="0.12"/>
      <circle cx="300" cy="700" r="260" fill="#000000" fill-opacity="0.12"/>
      <text x="800" y="450" font-family="Helvetica, Arial, sans-serif" font-size="120" font-weight="700"
        fill="#ffffff" text-anchor="middle" dominant-baseline="middle">Placeholder ${q.id}</text>
      <text x="800" y="580" font-family="Helvetica, Arial, sans-serif" font-size="44"
        fill="#ffffff" fill-opacity="0.8" text-anchor="middle">Replace ${q.image}</text>
    </svg>`;
    await sharp(Buffer.from(svg)).webp({ quality: 80 }).toFile(file);
    console.log(`wrote  ${q.image}`);
  }
}
