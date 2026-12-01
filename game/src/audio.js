// Synthesised sound: no audio files, everything is oscillators and filtered noise
// through one WebAudio context, created lazily on the first user gesture. Every
// call is a no-op until then, so staged screenshots stay silent and safe.
const BASSLINE = [55, 0, 55, 65.41, 55, 0, 49, 58.27];
const STEP_SECONDS = 60 / 132 / 2;

export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let muted = false;
  let musicTimer = 0;
  let nextNoteTime = 0;
  let noteIndex = 0;

  function ensure() {
    if (ctx !== null) return true;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      const len = ctx.sampleRate * 0.5;
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (ctx === null || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, gain, filterFreq) {
    if (ctx === null || muted || noiseBuffer === null) return;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  function scheduleMusic() {
    if (ctx === null || muted) return;
    while (nextNoteTime < ctx.currentTime + 0.25) {
      const freq = BASSLINE[noteIndex % BASSLINE.length];
      if (freq > 0) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, nextNoteTime);
        g.gain.exponentialRampToValueAtTime(0.16, nextNoteTime + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, nextNoteTime + STEP_SECONDS * 0.9);
        osc.connect(g);
        g.connect(master);
        osc.start(nextNoteTime);
        osc.stop(nextNoteTime + STEP_SECONDS);
      }
      noteIndex += 1;
      nextNoteTime += STEP_SECONDS;
    }
  }

  return {
    /** Call on the first gesture; starts the context and the bassline. */
    unlock() {
      if (!ensure()) return;
      if (ctx.state === 'suspended') void ctx.resume();
      nextNoteTime = ctx.currentTime + 0.05;
      noteIndex = 0;
    },
    /** Call every frame while playing; keeps the bassline scheduled. */
    tick() {
      if (ctx === null || muted) return;
      musicTimer += 1;
      if (musicTimer % 6 === 0) scheduleMusic();
    },
    shoot() { tone(880, 0.09, 'square', 0.08, 220); },
    hit() { noise(0.35, 0.5, 900); tone(160, 0.3, 'sawtooth', 0.2, 40); },
    kill() { noise(0.22, 0.3, 2400); tone(520, 0.12, 'triangle', 0.12, 90); },
    power() { tone(660, 0.1, 'sine', 0.16); tone(990, 0.16, 'sine', 0.16); },
    wave() { tone(392, 0.14, 'triangle', 0.18); tone(523, 0.2, 'triangle', 0.18); },
    over() {
      tone(330, 0.25, 'sawtooth', 0.16, 220);
      tone(220, 0.4, 'sawtooth', 0.16, 110);
      tone(165, 0.7, 'sawtooth', 0.16, 55);
    },
    toggleMute() {
      muted = !muted;
      if (master !== null) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() { return muted; },
  };
}
