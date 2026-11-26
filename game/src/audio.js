// Procedural WebAudio only — no audio files. The engine hum follows the throttle,
// wind rush follows airspeed, a chime marks a ring, a low thud marks a landing,
// and a soft alarm warns of a stall. Nothing is created until the first gesture,
// so browsers never block it, and screenshot staging stays silent.
export function createAudio() {
  let ctx = null;
  let engineOsc = null; let engineGain = null; let windSrc = null; let windGain = null; let windFilter = null;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass'; engineFilter.frequency.value = 420;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();

      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      windSrc = ctx.createBufferSource();
      windSrc.buffer = buf; windSrc.loop = true;
      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass'; windFilter.frequency.value = 600; windFilter.Q.value = 0.6;
      windGain = ctx.createGain(); windGain.gain.value = 0;
      windSrc.connect(windFilter).connect(windGain).connect(ctx.destination);
      windSrc.start();
      started = true;
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx) return;
    const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    const t = ctx.currentTime + when;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  return {
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    get ready() { return started; },
    setFlight(throttle, speed, stalled) {
      if (!ctx) return;
      const t = ctx.currentTime;
      engineGain.gain.setTargetAtTime(0.05 + throttle * 0.075, t, 0.1);
      engineOsc.frequency.setTargetAtTime(48 + throttle * 70 + (stalled ? -18 : 0), t, 0.1);
      windGain.gain.setTargetAtTime(Math.min(0.12, speed * 0.0022), t, 0.15);
      windFilter.frequency.setTargetAtTime(400 + speed * 22, t, 0.15);
    },
    chime() {
      tone(880, 0.35, 'sine', 0.22);
      tone(1318, 0.5, 'sine', 0.16, 0.08);
    },
    thud() {
      tone(70, 0.35, 'sine', 0.4);
      tone(140, 0.18, 'triangle', 0.18);
    },
    crash() {
      tone(55, 0.7, 'sawtooth', 0.3);
      tone(40, 0.9, 'sine', 0.35, 0.05);
    },
    alarm() { tone(620, 0.16, 'square', 0.08); },
  };
}
