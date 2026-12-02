// Tiny WebAudio synth: every sound is made from oscillators and filtered noise, no files.
// Mute toggles the whole thing; the first user gesture creates the context.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, dur, type, vol, when) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t = ctx.currentTime + (when || 0);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function noise(dur, vol, freq) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    plant() {
      tone(520, 0.09, 'sine', 0.16);
      tone(780, 0.1, 'sine', 0.12, 0.06);
    },
    water() {
      noise(0.35, 0.2, 900);
    },
    harvest() {
      tone(660, 0.1, 'triangle', 0.18);
      tone(880, 0.1, 'triangle', 0.18, 0.08);
      tone(1320, 0.16, 'triangle', 0.16, 0.16);
    },
    coin() {
      tone(1180, 0.08, 'square', 0.08);
    },
    pest() {
      tone(180, 0.18, 'sawtooth', 0.1);
    },
    hit() {
      tone(220, 0.25, 'sawtooth', 0.16);
      tone(150, 0.3, 'sawtooth', 0.14, 0.08);
    },
    day() {
      tone(523, 0.12, 'sine', 0.14);
      tone(659, 0.12, 'sine', 0.14, 0.1);
      tone(784, 0.2, 'sine', 0.14, 0.2);
    },
    over() {
      tone(392, 0.2, 'triangle', 0.16);
      tone(311, 0.2, 'triangle', 0.16, 0.18);
      tone(233, 0.4, 'triangle', 0.16, 0.36);
    },
  };
}
