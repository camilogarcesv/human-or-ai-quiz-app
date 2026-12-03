import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { QuizSchema, formatIssues } from './content-schema.ts';

const valid = () => ({
  title: 'T',
  defaultTimeSeconds: 15,
  rounds: [
    {
      id: 'r1',
      title: 'Round',
      options: [
        { id: 'human', label: 'Human', icon: 'user' },
        { id: 'ai', label: 'AI', icon: 'bot' },
      ],
      questions: [
        { id: 'q1', type: 'image', image: 'images/q1.webp', correct: 'ai' },
        { id: 'q2', type: 'text', text: 'Hello', correct: 'human' },
      ],
    },
  ],
});

function issues(input: unknown): string[] {
  const r = QuizSchema.safeParse(input);
  return r.success ? [] : formatIssues(r.error);
}

describe('QuizSchema', () => {
  it('accepts the shipped content/quiz.json', () => {
    const json: unknown = JSON.parse(readFileSync('content/quiz.json', 'utf8'));
    expect(issues(json)).toEqual([]);
  });

  it('accepts a minimal valid quiz', () => {
    expect(issues(valid())).toEqual([]);
  });

  it('rejects a correct answer that is not one of the round options', () => {
    const q = valid();
    q.rounds[0]!.questions[0]!.correct = 'robot';
    expect(issues(q)).toEqual([
      expect.stringMatching(/^rounds\[0\]\.questions\[0\]\.correct: "robot" is not one/),
    ]);
  });

  it('rejects duplicate question ids across rounds', () => {
    const q = valid();
    q.rounds.push({ ...structuredClone(q.rounds[0]!), id: 'r2' });
    expect(issues(q).some((m) => m.includes('duplicate question id "q1"'))).toBe(true);
  });

  it('requires exactly two options', () => {
    const q = valid() as { rounds: { options: unknown[] }[] };
    q.rounds[0]!.options.push({ id: 'x', label: 'X', icon: 'x' });
    expect(issues(q).length).toBeGreaterThan(0);
  });

  it('rejects image paths that escape content/images', () => {
    const q = valid();
    (q.rounds[0]!.questions[0] as { image: string }).image = 'images/../../etc/passwd.png';
    expect(issues(q).length).toBeGreaterThan(0);
  });

  it('rejects text questions without text', () => {
    const q = valid();
    delete (q.rounds[0]!.questions[1] as { text?: string }).text;
    expect(issues(q).length).toBeGreaterThan(0);
  });
});
