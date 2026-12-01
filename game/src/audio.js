// VOIDBLOOM sound: tiny WebAudio synth blips, no audio files. The context
// is created lazily on the first user gesture so browsers never block it,
// and every cue is a short oscillator or noise burst shaped by an envelope.

/** Creates the sound engine; call unlock() from a click or key press. */
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function unlock() {
    if (context !== null) {
      if (context.state === 'suspended') context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    context = new AudioCtor();
    master = context.createGain();
    master.gain.value = 0.32;
    master.connect(context.destination);
  }

  function tone({ frequency, endFrequency, seconds, type = 'square', gain = 0.5 }) {
    if (context === null || muted) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), now + seconds);
    envelope.gain.setValueAtTime(gain, now);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    oscillator.connect(envelope);
    envelope.connect(master);
    oscillator.start(now);
    oscillator.stop(now + seconds + 0.02);
  }

  function noiseBurst({ seconds, gain = 0.5, lowpass = 1200 }) {
    if (context === null || muted) return;
    const now = context.currentTime;
    const frames = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, frames, context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) channel[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(gain, now);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(master);
    source.start(now);
  }

  return {
    unlock,
    /** Flips the mute flag; returns the new muted state. */
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    shoot() {
      tone({ frequency: 880, endFrequency: 220, seconds: 0.07, type: 'square', gain: 0.16 });
    },
    chip() {
      tone({ frequency: 340, endFrequency: 180, seconds: 0.05, type: 'triangle', gain: 0.2 });
    },
    boom() {
      noiseBurst({ seconds: 0.22, gain: 0.5, lowpass: 900 });
      tone({ frequency: 160, endFrequency: 40, seconds: 0.2, type: 'sawtooth', gain: 0.3 });
    },
    hit() {
      noiseBurst({ seconds: 0.4, gain: 0.7, lowpass: 600 });
      tone({ frequency: 220, endFrequency: 36, seconds: 0.42, type: 'sawtooth', gain: 0.45 });
    },
    shieldPop() {
      tone({ frequency: 520, endFrequency: 980, seconds: 0.14, type: 'sine', gain: 0.35 });
    },
    pickup() {
      tone({ frequency: 660, endFrequency: 1320, seconds: 0.12, type: 'sine', gain: 0.32 });
    },
    wave() {
      tone({ frequency: 440, seconds: 0.1, type: 'triangle', gain: 0.3 });
      setTimeout(() => tone({ frequency: 660, seconds: 0.12, type: 'triangle', gain: 0.3 }), 90);
    },
    clear() {
      tone({ frequency: 523, seconds: 0.1, type: 'triangle', gain: 0.3 });
      setTimeout(() => tone({ frequency: 784, seconds: 0.14, type: 'triangle', gain: 0.3 }), 100);
    },
    gameover() {
      tone({ frequency: 392, endFrequency: 98, seconds: 0.7, type: 'sawtooth', gain: 0.35 });
    },
  };
}
