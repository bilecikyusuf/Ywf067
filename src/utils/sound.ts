// Studio-quality procedural Web Audio API sound engine (zero external audio files, 100% offline-ready!)
let audioCtx: AudioContext | null = null;
let noiseBufferCache: AudioBuffer | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextCtor) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const len = Math.floor(ctx.sampleRate * 0.4);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBufferCache = buf;
  return buf;
}

function playTone(
  frequency: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainValue = 0.08,
  delay = 0,
  endFrequency?: number,
  attack = 0.01
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(30, frequency), now);
  if (endFrequency !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFrequency), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainValue, now + Math.min(attack, duration * 0.4));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

function playNoise(
  duration: number,
  filterFreq: number,
  filterType: BiquadFilterType = 'bandpass',
  gainValue = 0.06,
  delay = 0,
  q = 1.6,
  endFilterFreq?: number
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(filterFreq, now);
  if (endFilterFreq !== undefined) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, endFilterFreq), now + duration);
  }
  filter.Q.setValueAtTime(q, now);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainValue, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
  src.stop(now + duration + 0.03);
}

// --- Core Shared UI & Arena Sounds (Upgraded!) ---

export function playTapSound(enabled: boolean) {
  if (!enabled) return;
  playTone(620, 0.045, 'triangle', 0.055, 0, 410, 0.004);
  playNoise(0.025, 2200, 'highpass', 0.02, 0, 0.8);
}

export function playLaunchSound(enabled: boolean) {
  if (!enabled) return;
  const notes = [392, 523.25, 659.25, 783.99];
  notes.forEach((n, i) => {
    playTone(n, 0.22, 'triangle', 0.07, i * 0.045);
    playTone(n * 2, 0.16, 'sine', 0.025, i * 0.045);
  });
}

export function playCorrectSound(enabled: boolean, streak = 1) {
  if (!enabled) return;
  const s = Math.max(1, Math.min(streak, 10));
  const semitones = Math.min(s - 1, 7);
  const mult = Math.pow(2, semitones / 12);
  // Warm major chime triad
  playTone(523.25 * mult, 0.14, 'triangle', 0.085, 0);
  playTone(659.25 * mult, 0.17, 'triangle', 0.085, 0.055);
  playTone(783.99 * mult, 0.26, 'sine', 0.07, 0.11);
  if (s >= 3) {
    // High sparkle bonus for hot streaks!
    playTone(1046.5 * mult, 0.24, 'sine', 0.05, 0.15);
  }
}

export function playWrongSound(enabled: boolean) {
  if (!enabled) return;
  // Soft rounded cartoon wobble (friendly on smartboards!)
  playTone(230, 0.15, 'triangle', 0.08, 0, 155);
  playTone(175, 0.22, 'sine', 0.075, 0.08, 125);
  playNoise(0.08, 420, 'lowpass', 0.025, 0, 1.0);
}

export function playRopePullSound(enabled: boolean) {
  if (!enabled) return;
  playTone(155, 0.14, 'sine', 0.12, 0, 72);
  playNoise(0.11, 700, 'bandpass', 0.07, 0.01, 2.2, 320);
}

export function playMatchSound(enabled: boolean) {
  if (!enabled) return;
  playTone(587.33, 0.12, 'sine', 0.075, 0);
  playTone(880, 0.2, 'triangle', 0.085, 0.055);
  playTone(1174.66, 0.26, 'sine', 0.05, 0.11);
}

export function playVictorySound(enabled: boolean) {
  if (!enabled) return;
  const fanfare = [
    { f: 523.25, t: 0, d: 0.12 },
    { f: 659.25, t: 0.09, d: 0.12 },
    { f: 783.99, t: 0.18, d: 0.12 },
    { f: 1046.5, t: 0.29, d: 0.45 },
  ];
  for (const n of fanfare) {
    playTone(n.f, n.d, 'triangle', 0.09, n.t);
    playTone(n.f * 0.5, n.d, 'sine', 0.04, n.t);
  }
  // Final shimmering chord
  playTone(1318.5, 0.48, 'sine', 0.045, 0.29);
  playTone(1567.98, 0.48, 'sine', 0.035, 0.31);
}

export function playTickSound(enabled: boolean) {
  if (!enabled) return;
  playTone(940, 0.038, 'sine', 0.04, 0, 720, 0.003);
}

// --- Rich 3D World, Interior & RPG Sounds ---

export function playJumpSound(enabled: boolean) {
  if (!enabled) return;
  playTone(210, 0.16, 'sine', 0.08, 0, 520, 0.008);
  playTone(315, 0.11, 'triangle', 0.03, 0.02, 620, 0.008);
}

export function playTrampolineSound(enabled: boolean) {
  if (!enabled) return;
  playTone(170, 0.28, 'sine', 0.1, 0, 680, 0.008);
  playTone(340, 0.22, 'triangle', 0.055, 0.03, 860, 0.01);
  playTone(680, 0.16, 'sine', 0.035, 0.09, 1020);
}

export function playDoorSound(enabled: boolean) {
  if (!enabled) return;
  // Soft wood creak + friendly chime
  playTone(240, 0.08, 'triangle', 0.06, 0, 180);
  playNoise(0.11, 520, 'bandpass', 0.045, 0.02, 2.0, 950);
  playTone(587.33, 0.12, 'sine', 0.05, 0.08);
}

export function playBlockPlaceSound(enabled: boolean) {
  if (!enabled) return;
  playTone(190, 0.075, 'triangle', 0.095, 0, 110, 0.004);
  playNoise(0.05, 1100, 'bandpass', 0.05, 0, 1.8);
}

export function playBlockBreakSound(enabled: boolean) {
  if (!enabled) return;
  playNoise(0.11, 900, 'bandpass', 0.08, 0, 1.2, 280);
  playTone(320, 0.08, 'triangle', 0.055, 0, 120);
}

export function playCoinSound(enabled: boolean) {
  if (!enabled) return;
  playTone(987.77, 0.09, 'sine', 0.075, 0);
  playTone(1318.51, 0.24, 'sine', 0.08, 0.065);
  playTone(1975.53, 0.18, 'sine', 0.025, 0.065);
}

export function playLevelUpSound(enabled: boolean) {
  if (!enabled) return;
  const notes = [440, 554.37, 659.25, 880, 1108.73];
  notes.forEach((f, idx) => {
    playTone(f, idx === notes.length - 1 ? 0.42 : 0.12, 'triangle', 0.085, idx * 0.075);
    playTone(f * 2, 0.16, 'sine', 0.025, idx * 0.075);
  });
}

export function playCarStartSound(enabled: boolean) {
  if (!enabled) return;
  playTone(85, 0.24, 'sawtooth', 0.055, 0, 165, 0.02);
  playTone(125, 0.2, 'triangle', 0.05, 0.08, 210);
  playNoise(0.22, 280, 'lowpass', 0.05, 0, 1.5, 650);
}

export function playTeleportSound(enabled: boolean) {
  if (!enabled) return;
  playTone(280, 0.28, 'sine', 0.065, 0, 1180, 0.01);
  playTone(420, 0.26, 'triangle', 0.045, 0.03, 1480, 0.01);
  playNoise(0.22, 1400, 'highpass', 0.025, 0.02, 1.2, 3400);
}

export function playSleepSound(enabled: boolean) {
  if (!enabled) return;
  // Gentle lullaby descending harp chord
  const notes = [783.99, 659.25, 587.33, 523.25];
  notes.forEach((f, i) => {
    playTone(f, 0.48, 'sine', 0.06, i * 0.14, undefined, 0.03);
  });
}

export function playChatSound(enabled: boolean) {
  if (!enabled) return;
  playTone(540, 0.08, 'sine', 0.055, 0, 820, 0.006);
}

export function playEquipSound(enabled: boolean) {
  if (!enabled) return;
  playNoise(0.09, 1800, 'bandpass', 0.04, 0, 1.5, 900);
  playTone(698.46, 0.12, 'triangle', 0.065, 0.03);
  playTone(1046.5, 0.16, 'sine', 0.05, 0.075);
}

export function playWhooshSound(enabled: boolean) {
  if (!enabled) return;
  playNoise(0.2, 420, 'bandpass', 0.055, 0, 1.4, 1850);
  playTone(320, 0.16, 'sine', 0.03, 0, 560);
}

export function playAttackSound(enabled: boolean) {
  if (!enabled) return;
  playNoise(0.09, 1600, 'bandpass', 0.075, 0, 1.4, 420);
  playTone(220, 0.12, 'sawtooth', 0.065, 0.015, 78, 0.005);
}

export function playFireballSound(enabled: boolean) {
  if (!enabled) return;
  playNoise(0.28, 320, 'bandpass', 0.1, 0, 1.1, 1650);
  playTone(190, 0.24, 'sawtooth', 0.06, 0, 68, 0.01);
  playNoise(0.16, 950, 'lowpass', 0.08, 0.2, 0.8, 220);
}

export function playIceSpellSound(enabled: boolean) {
  if (!enabled) return;
  const notes = [1174.66, 1567.98, 2093, 2637.02];
  notes.forEach((f, i) => {
    playTone(f, 0.22, 'sine', 0.045, i * 0.04, f * 1.04, 0.005);
  });
  playNoise(0.18, 3800, 'highpass', 0.045, 0.02, 1.4, 1800);
}

export function playHealSound(enabled: boolean) {
  if (!enabled) return;
  const chord = [523.25, 659.25, 783.99, 1046.5];
  chord.forEach((f, i) => {
    playTone(f, 0.34, 'sine', 0.06, i * 0.055, f * 1.01, 0.015);
  });
}

export function playCritSound(enabled: boolean) {
  if (!enabled) return;
  playTone(110, 0.28, 'sawtooth', 0.095, 0, 42, 0.004);
  playNoise(0.18, 2200, 'bandpass', 0.095, 0, 1.6, 520);
  playTone(880, 0.18, 'triangle', 0.08, 0.02, 1320, 0.004);
  playTone(1318.51, 0.26, 'sine', 0.06, 0.06);
}

export function playRoundStartSound(enabled: boolean) {
  if (!enabled) return;
  playTone(196, 0.24, 'triangle', 0.09, 0, 98, 0.01);
  playNoise(0.18, 900, 'bandpass', 0.055, 0.02, 1.5, 420);
  playTone(392, 0.16, 'triangle', 0.075, 0.1);
  playTone(523.25, 0.28, 'triangle', 0.085, 0.18);
}

export function playBossIntroSound(enabled: boolean) {
  if (!enabled) return;
  // Deep ominous war gong + low brass swell + high tension sting
  playTone(73.42, 0.85, 'sawtooth', 0.09, 0, 69, 0.06);
  playTone(110, 0.78, 'triangle', 0.085, 0.05, 103.8, 0.08);
  playTone(146.83, 0.68, 'sawtooth', 0.045, 0.14, 155.56, 0.08);
  playNoise(0.45, 380, 'lowpass', 0.09, 0, 1.2, 110);
  playTone(587.33, 0.45, 'triangle', 0.04, 0.36, 554.37, 0.03);
  playTone(440, 0.52, 'sine', 0.04, 0.48, 220, 0.02);
}

// --- Looping Boss Battle Suspense Music (Zero external MP3s, 100% offline!) ---
let bossMusicTimer: number | null = null;
let bossStep = 0;
let bossMasterGain: GainNode | null = null;

export function stopBossMusic() {
  if (bossMusicTimer !== null) {
    window.clearInterval(bossMusicTimer);
    bossMusicTimer = null;
  }
  if (bossMasterGain && audioCtx) {
    try {
      const now = audioCtx.currentTime;
      bossMasterGain.gain.cancelScheduledValues(now);
      bossMasterGain.gain.setValueAtTime(Math.max(0.0001, bossMasterGain.gain.value), now);
      bossMasterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    } catch {
      // ignore gain automation errors
    }
  }
  bossStep = 0;
}

export function startBossMusic(enabled: boolean) {
  stopBossMusic();
  if (!enabled || typeof window === 'undefined') return;
  const ctx = getCtx();
  if (!ctx) return;

  if (!bossMasterGain) {
    bossMasterGain = ctx.createGain();
    bossMasterGain.connect(ctx.destination);
  }
  bossMasterGain.gain.cancelScheduledValues(ctx.currentTime);
  bossMasterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  bossMasterGain.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 0.35);

  const playBossNote = (
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    endFreq?: number
  ) => {
    if (!ctx || !bossMasterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(type === 'sawtooth' ? 920 : 1800, now);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(28, endFreq), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(bossMasterGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  };

  // D Phrygian tense bassline & arpeggio (16-step suspense loop)
  const bassNotes = [
    73.42, 73.42, 77.78, 73.42, 73.42, 87.31, 77.78, 73.42,
    65.41, 65.41, 73.42, 65.41, 73.42, 77.78, 82.41, 77.78,
  ];
  const leadNotes = [
    293.66, 0, 311.13, 0, 349.23, 0, 311.13, 293.66,
    261.63, 0, 293.66, 0, 311.13, 349.23, 392.0, 311.13,
  ];

  const triggerStep = () => {
    const idx = bossStep % 16;
    // Driving dark bass pulse
    const bFreq = bassNotes[idx];
    playBossNote(bFreq, 0.19, 'sawtooth', 0.095);
    // Heartbeat war-drum kick on strong beats
    if (idx % 4 === 0 || idx === 14) {
      playBossNote(118, 0.16, 'sine', 0.16, 42);
    }
    // Tense ticking percussion
    if (idx % 2 === 1) {
      const src = ctx.createBufferSource();
      src.buffer = getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3600, ctx.currentTime);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.025, ctx.currentTime);
      ng.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.055);
      src.connect(hp);
      hp.connect(ng);
      ng.connect(bossMasterGain!);
      src.start(ctx.currentTime);
      src.stop(ctx.currentTime + 0.06);
    }
    // Suspenseful melody motif
    const lFreq = leadNotes[idx];
    if (lFreq > 0) {
      playBossNote(lFreq, 0.22, 'triangle', 0.055);
    }
    bossStep += 1;
  };

  triggerStep();
  bossMusicTimer = window.setInterval(triggerStep, 205); // ~146 BPM urgency!
}

export function playCarHornSound(enabled: boolean) {
  if (!enabled) return;
  playTone(392, 0.24, 'sawtooth', 0.055, 0, 390, 0.02);
  playTone(493.88, 0.24, 'sawtooth', 0.055, 0, 492, 0.02);
  playTone(392, 0.16, 'sawtooth', 0.05, 0.28, 390, 0.02);
  playTone(493.88, 0.16, 'sawtooth', 0.05, 0.28, 492, 0.02);
}

export function playNitroSound(enabled: boolean) {
  if (!enabled) return;
  playNoise(0.35, 1600, 'bandpass', 0.09, 0, 1.4, 3400);
  playTone(180, 0.34, 'sawtooth', 0.045, 0, 460, 0.02);
}

export function playTrapAlarmSound(enabled: boolean) {
  if (!enabled) return;
  playNoise(0.22, 2400, 'highpass', 0.09, 0, 2.0, 900);
  playTone(620, 0.14, 'square', 0.06, 0, 310, 0.01);
  playTone(420, 0.18, 'square', 0.06, 0.14, 190, 0.01);
}

export function playChestOpenSound(enabled: boolean) {
  if (!enabled) return;
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
  notes.forEach((f, i) => {
    playTone(f, 0.28, 'triangle', 0.07, i * 0.055, f * 1.01, 0.01);
  });
}

export function playRaceBeepSound(enabled: boolean, go = false) {
  if (!enabled) return;
  playTone(go ? 880 : 440, go ? 0.34 : 0.14, 'triangle', 0.08, 0, go ? 920 : 440, 0.01);
}

