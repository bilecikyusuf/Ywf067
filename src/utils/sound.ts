let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextCtor) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(
  frequency: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainValue = 0.08,
  delay = 0,
  endFrequency?: number
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  if (endFrequency !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFrequency), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainValue, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playTapSound(enabled: boolean) {
  if (!enabled) return;
  playTone(520, 0.045, 'triangle', 0.045, 0, 380);
}

export function playCorrectSound(enabled: boolean, streak = 1) {
  if (!enabled) return;
  const boost = Math.min(streak, 8) * 28;
  playTone(523 + boost, 0.11, 'triangle', 0.09, 0);
  playTone(659 + boost, 0.16, 'triangle', 0.09, 0.065);
}

export function playWrongSound(enabled: boolean) {
  if (!enabled) return;
  playTone(210, 0.14, 'sawtooth', 0.055, 0, 155);
  playTone(170, 0.18, 'triangle', 0.06, 0.09, 130);
}

export function playRopePullSound(enabled: boolean) {
  if (!enabled) return;
  playTone(150, 0.12, 'sine', 0.11, 0, 82);
}

export function playMatchSound(enabled: boolean) {
  if (!enabled) return;
  playTone(587.33, 0.1, 'sine', 0.08, 0);
  playTone(880, 0.18, 'triangle', 0.09, 0.06);
}

export function playVictorySound(enabled: boolean) {
  if (!enabled) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, idx === notes.length - 1 ? 0.36 : 0.14, 'triangle', 0.09, idx * 0.095);
  });
}

export function playTickSound(enabled: boolean) {
  if (!enabled) return;
  playTone(880, 0.04, 'sine', 0.035, 0);
}
