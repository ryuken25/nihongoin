export type SoundName = "select" | "correct" | "wrong" | "place" | "stamp";

type AudioContextConstructor = new () => AudioContext;

let audioContext: AudioContext | null = null;
let soundEnabled = true;
let unlocked = false;
let listenersInstalled = false;

function installUnlockListeners(): void {
  if (listenersInstalled || typeof window === "undefined") return;
  listenersInstalled = true;
  const unlock = () => {
    unlocked = true;
  };
  window.addEventListener("pointerdown", unlock, { capture: true, passive: true });
  window.addEventListener("keydown", unlock, { capture: true, passive: true });
  window.addEventListener("touchstart", unlock, { capture: true, passive: true });
}

installUnlockListeners();

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

export function markSoundUnlocked(): void {
  unlocked = true;
}

export function resetSoundForTests(): void {
  if (audioContext) {
    void audioContext.close().catch(() => undefined);
  }
  audioContext = null;
  soundEnabled = true;
  unlocked = false;
  listenersInstalled = false;
}

function isQuestionAudioPlaying(): boolean {
  if (typeof document === "undefined") return false;
  return Array.from(document.querySelectorAll("audio")).some(
    (audio) => !audio.paused && !audio.ended,
  );
}

function getContext(): AudioContext | null {
  if (!unlocked || typeof window === "undefined") return null;
  const candidate =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext;
  if (!candidate) return null;
  try {
    if (!audioContext) audioContext = new candidate();
    if (audioContext.state === "suspended") {
      void audioContext.resume().catch(() => undefined);
    }
    return audioContext;
  } catch {
    return null;
  }
}

function tone(
  context: AudioContext,
  options: {
    frequency: number;
    start: number;
    duration: number;
    gain: number;
    type?: OscillatorType;
    endFrequency?: number;
  },
): void {
  const oscillator = context.createOscillator();
  const amplifier = context.createGain();
  const startAt = context.currentTime + options.start;
  const endAt = startAt + options.duration;
  oscillator.type = options.type ?? "sine";
  oscillator.frequency.setValueAtTime(options.frequency, startAt);
  if (options.endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(options.endFrequency, 20),
      endAt,
    );
  }
  amplifier.gain.setValueAtTime(0.0001, startAt);
  amplifier.gain.exponentialRampToValueAtTime(options.gain, startAt + 0.012);
  amplifier.gain.exponentialRampToValueAtTime(0.0001, endAt);
  oscillator.connect(amplifier);
  amplifier.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(endAt + 0.01);
}

function noise(
  context: AudioContext,
  options: {
    start: number;
    duration: number;
    gain: number;
    frequency: number;
    endFrequency?: number;
    type?: BiquadFilterType;
  },
): void {
  const duration = options.duration;
  const buffer = context.createBuffer(1, Math.max(1, Math.ceil(context.sampleRate * duration)), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index += 1) {
    data[index] = (Math.random() * 2 - 1) * (1 - index / data.length);
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = options.type ?? "bandpass";
  const startAt = context.currentTime + options.start;
  const endAt = startAt + duration;
  filter.frequency.setValueAtTime(options.frequency, startAt);
  if (options.endFrequency) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(options.endFrequency, 20), endAt);
  }
  filter.Q.value = 1.1;
  const amplifier = context.createGain();
  amplifier.gain.setValueAtTime(0.0001, startAt);
  amplifier.gain.exponentialRampToValueAtTime(options.gain, startAt + 0.008);
  amplifier.gain.exponentialRampToValueAtTime(0.0001, endAt);
  source.connect(filter);
  filter.connect(amplifier);
  amplifier.connect(context.destination);
  source.start(startAt);
  source.stop(endAt + 0.01);
}

function playPattern(context: AudioContext, name: SoundName): void {
  if (name === "select") {
    noise(context, {
      start: 0,
      duration: 0.05,
      gain: 0.022,
      frequency: 1900,
      endFrequency: 1300,
    });
    return;
  }
  if (name === "correct") {
    tone(context, { frequency: 523.25, start: 0, duration: 0.11, gain: 0.028, type: "sine" });
    tone(context, { frequency: 659.25, start: 0.085, duration: 0.14, gain: 0.026, type: "sine" });
    return;
  }
  if (name === "wrong") {
    tone(context, {
      frequency: 220,
      endFrequency: 185,
      start: 0,
      duration: 0.2,
      gain: 0.026,
      type: "sine",
    });
    return;
  }
  if (name === "place") {
    tone(context, {
      frequency: 170,
      endFrequency: 120,
      start: 0,
      duration: 0.07,
      gain: 0.024,
      type: "sine",
    });
    noise(context, {
      start: 0,
      duration: 0.025,
      gain: 0.012,
      frequency: 1200,
      type: "lowpass",
    });
    return;
  }
  tone(context, {
    frequency: 118,
    endFrequency: 72,
    start: 0,
    duration: 0.14,
    gain: 0.055,
    type: "sine",
  });
  noise(context, {
    start: 0,
    duration: 0.022,
    gain: 0.018,
    frequency: 900,
    type: "lowpass",
  });
}

/** Getar pendek di HP yang mendukung, ikut pengaturan suara efek. */
function vibrate(name: SoundName): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  if (name === "correct") navigator.vibrate(18);
  if (name === "wrong") navigator.vibrate([28, 50, 28]);
}

export function playSound(name: SoundName): void {
  if (!soundEnabled || !unlocked) return;
  vibrate(name);
  if (isQuestionAudioPlaying()) return;
  const context = getContext();
  if (!context) return;
  try {
    playPattern(context, name);
  } catch {
    // Web Audio tidak tersedia atau diblokir browser. Diamkan saja.
  }
}
