// All sound is synthesized with WebAudio oscillators and filtered noise:
// no audio files, no network. The context is created lazily on the first
// user gesture (browsers block audio before one); screenshot mode never
// unlocks it, so it stays silent there.

export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  /** Call from a user gesture so later bleeps are allowed to sound. */
  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, slideTo, when = 0) {
    const ctx = ensure();
    if (!ctx || !master) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.9, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, cutoff) {
    const ctx = ensure();
    if (!ctx || !master) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    source.connect(filter);
    filter.connect(master);
    source.start();
  }

  return {
    unlock,
    chop() { noise(0.08, 900); tone(180, 0.07, 'square', 90); },
    pickup() { tone(660, 0.09, 'sine'); tone(990, 0.12, 'sine', undefined, 0.07); },
    build() { tone(140, 0.16, 'triangle', 70); noise(0.12, 500); },
    hurt() { tone(320, 0.22, 'sawtooth', 110); },
    wolfDown() { tone(220, 0.3, 'sawtooth', 60); },
    eat() { tone(520, 0.06, 'sine', 760); tone(700, 0.08, 'sine', undefined, 0.06); },
    dawn() { tone(523, 0.14, 'sine'); tone(659, 0.14, 'sine', undefined, 0.12); tone(784, 0.22, 'sine', undefined, 0.24); },
    howl() { tone(420, 0.7, 'sine', 640); tone(520, 0.5, 'sine', 380, 0.15); },
    click() { tone(880, 0.04, 'square'); },
    denied() { tone(160, 0.12, 'square', 120); },
  };
}
