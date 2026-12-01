// All sound is synthesised with WebAudio — no audio files. A tiny helper
// builds short blips, thocks and howls from oscillators and filtered noise,
// plus a quiet generative pad that drifts while the game runs.
export function createSound() {
  let ctx = null;
  let master = null;
  let padNodes = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, type = 'lowpass') {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t);
  }

  function startPad() {
    if (!ensure() || padNodes || muted) return;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    g.connect(master);
    const freqs = [110, 164.81, 220];
    const oscs = freqs.map((f) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      o.connect(g);
      o.start();
      return o;
    });
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    lfo.start();
    padNodes = { oscs, lfo, g };
  }

  function stopPad() {
    if (!padNodes) return;
    try {
      padNodes.oscs.forEach((o) => o.stop());
      padNodes.lfo.stop();
      padNodes.g.disconnect();
    } catch {
      // Already stopped.
    }
    padNodes = null;
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    setMuted(value) {
      muted = value;
      if (muted) stopPad();
      else startPad();
    },
    isMuted() {
      return muted;
    },
    startAmbience() {
      startPad();
    },
    stopAmbience() {
      stopPad();
    },
    chop() {
      noise(0.09, 0.5, 900);
      tone(180, 0.08, 'triangle', 0.35, 90);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.3, 990);
    },
    eat() {
      tone(300, 0.12, 'sine', 0.3, 180);
      tone(420, 0.1, 'sine', 0.2, 260);
    },
    craft() {
      tone(392, 0.12, 'triangle', 0.3);
      setTimeout(() => tone(523, 0.14, 'triangle', 0.3), 90);
      setTimeout(() => tone(659, 0.18, 'triangle', 0.3), 180);
    },
    denied() {
      tone(140, 0.16, 'square', 0.2, 110);
    },
    swing() {
      noise(0.12, 0.25, 2400, 'bandpass');
    },
    hurt() {
      tone(220, 0.2, 'sawtooth', 0.3, 90);
      noise(0.15, 0.3, 500);
    },
    wolfDie() {
      tone(320, 0.35, 'sawtooth', 0.25, 60);
    },
    howl() {
      tone(480, 0.9, 'sine', 0.14, 720);
      setTimeout(() => tone(520, 0.7, 'sine', 0.1, 760), 120);
    },
    dawn() {
      [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sine', 0.22), i * 110));
    },
    dusk() {
      [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.18), i * 130));
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.28), i * 150));
    },
    lose() {
      [330, 294, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.22), i * 170));
    },
    fire() {
      noise(0.25, 0.08, 1400, 'highpass');
    },
  };
}
