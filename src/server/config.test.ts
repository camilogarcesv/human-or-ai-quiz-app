import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';

describe('loadConfig', () => {
  it('refuses to start without HOST_PASSWORD', () => {
    expect(() => loadConfig({})).toThrow(/HOST_PASSWORD is required/);
    expect(() => loadConfig({ HOST_PASSWORD: '' })).toThrow(/HOST_PASSWORD is required/);
  });

  it('applies defaults and trims a trailing slash from PUBLIC_URL', () => {
    const c = loadConfig({ HOST_PASSWORD: 'pw', PUBLIC_URL: 'https://quiz.example.com/' }, '/app');
    expect(c).toMatchObject({
      port: 3000,
      publicUrl: 'https://quiz.example.com',
      contentDir: '/app/content',
    });
  });

  it('treats an empty PUBLIC_URL as unset and rejects a non-URL', () => {
    expect(loadConfig({ HOST_PASSWORD: 'pw', PUBLIC_URL: '' }).publicUrl).toBeUndefined();
    expect(() => loadConfig({ HOST_PASSWORD: 'pw', PUBLIC_URL: 'not a url' })).toThrow(
      /PUBLIC_URL/,
    );
  });
});
