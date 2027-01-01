// Pure Web Audio procedural ambient music loop for NovaPlay Launcher (zero external files)
export type LauncherMusicMode = 'off' | 'lofi' | 'epic';

const MUSIC_KEY = 'novaplay_music_v1';

export function loadLauncherMusicMode(): LauncherMusicMode {
  try {
    const v = window.localStorage.getItem(MUSIC_KEY);
    if (v === 'lofi' || v === 'epic' || v === 'off') return v;
  } catch {
    // ignore storage errors
  }
  return 'off';
}

export function saveLauncherMusicMode(mode: LauncherMusicMode): void {
  try {
    window.localStorage.setItem(MUSIC_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

class LauncherMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timer: number | null = null;
  private step = 0;
  private mode: LauncherMusicMode = 'off';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.08;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, dur: number, type: OscillatorType, vol = 0.28, whenOffset = 0) {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;
    const now = ctx.currentTime + whenOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  private tick() {
    if (this.mode === 'off') return;
    if (this.mode === 'lofi') {
      // Warm chill jazz-lofi progression (Fmaj7 - Em7 - Dm7 - Cmaj7)
      const chords = [
        [174.61, 220.0, 261.63, 329.63],
        [164.81, 196.0, 246.94, 293.66],
        [146.83, 174.61, 220.0, 261.63],
        [130.81, 164.81, 196.0, 246.94],
      ];
      const chord = chords[this.step % chords.length];
      chord.forEach((f, i) => this.playTone(f, 2.2, 'sine', 0.22 - i * 0.025, i * 0.05));
      // Soft bell melody note
      const melody = [523.25, 493.88, 440.0, 392.0];
      this.playTone(melody[this.step % melody.length], 0.9, 'triangle', 0.14, 0.9);
    } else if (this.mode === 'epic') {
      // Cinematic synth arpeggio (Dm - Bb - F - C)
      const roots = [146.83, 116.54, 174.61, 130.81];
      const root = roots[this.step % roots.length];
      this.playTone(root * 0.5, 1.5, 'sawtooth', 0.16);
      this.playTone(root, 0.5, 'triangle', 0.2, 0);
      this.playTone(root * 1.5, 0.45, 'triangle', 0.18, 0.35);
      this.playTone(root * 2, 0.5, 'sawtooth', 0.12, 0.7);
      this.playTone(root * 1.5, 0.4, 'triangle', 0.15, 1.05);
    }
    this.step += 1;
  }

  setMode(mode: LauncherMusicMode) {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.mode = mode;
    if (mode === 'off') {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    const intervalMs = mode === 'lofi' ? 2400 : 1450;
    this.tick();
    this.timer = window.setInterval(() => this.tick(), intervalMs);
  }

  stop() {
    this.setMode('off');
  }
}

export const launcherMusic = new LauncherMusicEngine();
