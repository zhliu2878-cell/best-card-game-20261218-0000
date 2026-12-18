// Synthesized sound effects with WebAudio — no audio files, no network.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const t = ac.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  draw()    { tone(520, 0.09, 'sine', 0.05, 760); },
  play()    { tone(330, 0.14, 'triangle', 0.09, 520); tone(660, 0.1, 'sine', 0.04); },
  spell()   { tone(880, 0.22, 'sine', 0.07, 320); tone(1320, 0.16, 'triangle', 0.04, 540); },
  attack()  { tone(180, 0.16, 'sawtooth', 0.07, 70); },
  hurt()    { tone(140, 0.2, 'square', 0.06, 60); },
  shield()  { tone(980, 0.18, 'sine', 0.07, 1240); },
  heal()    { tone(523, 0.25, 'sine', 0.06, 784); },
  death()   { tone(300, 0.35, 'triangle', 0.08, 55); },
  turn()    { tone(440, 0.12, 'triangle', 0.06, 660); },
  win()     { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.09), i * 130)); },
  lose()    { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.34, 'triangle', 0.08), i * 150)); },
  select()  { tone(700, 0.06, 'sine', 0.04, 900); },
  denied()  { tone(160, 0.14, 'square', 0.05, 120); },
};
