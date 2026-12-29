let ctx: AudioContext | null = null;
let droneGain: GainNode | null = null;
let droneOsc1: OscillatorNode | null = null;
let droneOsc2: OscillatorNode | null = null;
let droneOsc3: OscillatorNode | null = null;
let lfoOsc: OscillatorNode | null = null;
let heartbeatTimer: number | null = null;
let soundEnabledFlag = false;

function ensureCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
  }
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

function playHeartbeatBeat(intensity = 0.14): void {
  const a = ensureCtx();
  if (!a || !soundEnabledFlag) return;
  const t0 = a.currentTime;
  const beat = (offset: number, peak: number, freq: number) => {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, t0 + offset);
    o.frequency.exponentialRampToValueAtTime(32, t0 + offset + 0.14);
    g.gain.setValueAtTime(0.0001, t0 + offset);
    g.gain.exponentialRampToValueAtTime(peak, t0 + offset + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.16);
    o.connect(g);
    g.connect(a.destination);
    o.start(t0 + offset);
    o.stop(t0 + offset + 0.18);
  };
  beat(0, intensity, 68);
  beat(0.22, intensity * 0.72, 58);
}

export function startEscapeAmbience(enabled: boolean): void {
  soundEnabledFlag = enabled;
  if (!enabled) {
    stopEscapeAmbience();
    return;
  }
  const a = ensureCtx();
  if (!a || droneOsc1) return;

  const g = a.createGain();
  g.gain.value = 0.05;

  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 230;
  filter.Q.value = 4.5;

  // Dissonant tritone horror drone
  const o1 = a.createOscillator();
  o1.type = 'sawtooth';
  o1.frequency.value = 46.25; // F#1

  const o2 = a.createOscillator();
  o2.type = 'triangle';
  o2.frequency.value = 65.41; // C2 (tritone tension!)

  const o3 = a.createOscillator();
  o3.type = 'sine';
  o3.frequency.value = 98.0; // G2 eerie shimmer

  // Slow breathing LFO modulating filter cutoff
  const lfo = a.createOscillator();
  const lfoGain = a.createGain();
  lfo.type = 'sine';
  lfo.frequency.value = 0.14;
  lfoGain.gain.value = 95;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);

  o1.connect(filter);
  o2.connect(filter);
  o3.connect(filter);
  filter.connect(g);
  g.connect(a.destination);

  o1.start();
  o2.start();
  o3.start();
  lfo.start();

  droneGain = g;
  droneOsc1 = o1;
  droneOsc2 = o2;
  droneOsc3 = o3;
  lfoOsc = lfo;

  if (heartbeatTimer !== null) window.clearInterval(heartbeatTimer);
  heartbeatTimer = window.setInterval(() => {
    if (soundEnabledFlag && document.visibilityState === 'visible') {
      playHeartbeatBeat(0.085);
    }
  }, 1900);
}

export function stopEscapeAmbience(): void {
  soundEnabledFlag = false;
  if (heartbeatTimer !== null) {
    window.clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  try {
    droneOsc1?.stop();
    droneOsc2?.stop();
    droneOsc3?.stop();
    lfoOsc?.stop();
    droneOsc1?.disconnect();
    droneOsc2?.disconnect();
    droneOsc3?.disconnect();
    lfoOsc?.disconnect();
    droneGain?.disconnect();
  } catch {
    // ignore
  }
  droneOsc1 = null;
  droneOsc2 = null;
  droneOsc3 = null;
  lfoOsc = null;
  droneGain = null;
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType,
  vol: number,
  endFreq?: number,
  delay = 0
): void {
  const a = ensureCtx();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (endFreq !== undefined) {
    o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
  }
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function playNoiseBurst(dur: number, filterFreq: number, filterType: BiquadFilterType, vol: number, delay = 0): void {
  const a = ensureCtx();
  if (!a) return;
  const sampleCount = Math.max(1, Math.floor(a.sampleRate * dur));
  const buffer = a.createBuffer(1, sampleCount, a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  const src = a.createBufferSource();
  src.buffer = buffer;

  const filter = a.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = filterFreq;

  const g = a.createGain();
  const t0 = a.currentTime + delay;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  src.connect(filter);
  filter.connect(g);
  g.connect(a.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

export function playThunderCrack(enabled: boolean): void {
  if (!enabled) return;
  playNoiseBurst(0.28, 1800, 'bandpass', 0.16, 0);
  playNoiseBurst(1.9, 170, 'lowpass', 0.24, 0.08);
  tone(64, 0.85, 'sawtooth', 0.09, 28, 0.05);
}

export function playLightFlicker(enabled: boolean): void {
  if (!enabled) return;
  playNoiseBurst(0.06, 2600, 'highpass', 0.055, 0);
  tone(120, 0.05, 'sawtooth', 0.035, 90, 0.02);
}

export function playChestOpen(enabled: boolean): void {
  if (!enabled) return;
  tone(160, 0.26, 'sawtooth', 0.09, 290);
  tone(520, 0.18, 'triangle', 0.1, 780, 0.16);
  tone(880, 0.25, 'sine', 0.09, 1040, 0.28);
}

export function playJumpscareSting(enabled: boolean): void {
  if (!enabled) return;
  // Violent screeching chord + sub drop + white-noise scream burst
  playNoiseBurst(0.75, 2200, 'bandpass', 0.28, 0);
  playNoiseBurst(1.1, 480, 'lowpass', 0.26, 0.02);
  tone(110, 0.9, 'sawtooth', 0.24, 42);
  tone(987, 0.65, 'sawtooth', 0.14, 1180);
  tone(1046, 0.65, 'square', 0.11, 860, 0.02);
  tone(1480, 0.55, 'sawtooth', 0.1, 690, 0.04);
  playHeartbeatBeat(0.24);
}

export function playKeyPickup(enabled: boolean): void {
  if (!enabled) return;
  tone(880, 0.14, 'triangle', 0.14);
  tone(1320, 0.22, 'sine', 0.12, undefined, 0.08);
  tone(1760, 0.28, 'sine', 0.09, undefined, 0.16);
}

export function playKeypadBeep(enabled: boolean): void {
  if (!enabled) return;
  tone(620, 0.07, 'square', 0.06);
}

export function playLockError(enabled: boolean): void {
  if (!enabled) return;
  tone(190, 0.18, 'sawtooth', 0.12, 130);
  tone(140, 0.24, 'sawtooth', 0.1, 100, 0.14);
  playHeartbeatBeat(0.18);
}

export function playUnlockDoor(enabled: boolean): void {
  if (!enabled) return;
  tone(220, 0.2, 'triangle', 0.14, 140);
  tone(440, 0.22, 'sine', 0.12, 660, 0.12);
  tone(660, 0.35, 'triangle', 0.14, 880, 0.24);
}

export function playEscapeVictory(enabled: boolean): void {
  if (!enabled) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    tone(n, 0.35, 'triangle', 0.13, undefined, idx * 0.11);
  });
}

export function playInteractClick(enabled: boolean): void {
  if (!enabled) return;
  tone(360, 0.06, 'sine', 0.08, 480);
}

export function playFlashlightClick(enabled: boolean, turnedOn: boolean): void {
  if (!enabled) return;
  playNoiseBurst(0.035, 3200, 'bandpass', 0.11, 0);
  tone(turnedOn ? 1150 : 780, 0.045, 'square', 0.04, turnedOn ? 1480 : 520);
}

export function playLighterFlick(enabled: boolean, turnedOn: boolean): void {
  if (!enabled) return;
  if (turnedOn) {
    // Crisp flint wheel scratch + gas whoosh ignition
    playNoiseBurst(0.045, 4600, 'highpass', 0.14, 0);
    playNoiseBurst(0.18, 720, 'bandpass', 0.11, 0.035);
    tone(220, 0.12, 'triangle', 0.06, 95, 0.035);
  } else {
    // Metallic cap snap shut
    playNoiseBurst(0.03, 2800, 'bandpass', 0.1, 0);
    tone(880, 0.04, 'triangle', 0.06, 360);
  }
}

export function playIgniteSconce(enabled: boolean): void {
  if (!enabled) return;
  playNoiseBurst(0.24, 580, 'bandpass', 0.16, 0);
  tone(190, 0.2, 'sawtooth', 0.06, 320, 0.02);
  tone(520, 0.18, 'sine', 0.06, 720, 0.08);
}

export function playBatteryPickup(enabled: boolean): void {
  if (!enabled) return;
  tone(540, 0.09, 'triangle', 0.1, 740, 0);
  tone(820, 0.14, 'sine', 0.1, 1120, 0.06);
}

