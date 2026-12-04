/**
 * Host-only sound effects, synthesized with the Web Audio API: no audio files, so nothing to
 * license. Off by default. Browsers only allow audio after a click or key press, so the
 * context is created and resumed from those events.
 */
const STORAGE_KEY = 'human-or-ai.sound';

let context: AudioContext | null = null;

export function loadSoundSetting(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

export function saveSoundSetting(on: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    // ignore
  }
}

/** Call from a user gesture (click / key press). */
export function unlockAudio(): void {
  context ??= new AudioContext();
  if (context.state === 'suspended') void context.resume();
}

function tone(
  frequency: number,
  {
    at = 0,
    duration = 0.12,
    type = 'sine',
    volume = 0.15,
  }: {
    at?: number;
    duration?: number;
    type?: OscillatorType;
    volume?: number;
  } = {},
): void {
  if (!context || context.state !== 'running') return;
  const start = context.currentTime + at;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  // Short attack and exponential release: no clicks.
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(context.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** One tick per second of the countdown; higher in the last seconds. */
export function playTick(urgent: boolean): void {
  tone(urgent ? 1318.5 : 880, { duration: 0.06, type: 'square', volume: urgent ? 0.06 : 0.035 });
}

/** Rising arpeggio when the answer is revealed. */
export function playSting(): void {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
    tone(f, { at: i * 0.085, duration: 0.35, type: 'triangle', volume: 0.16 }),
  );
}
