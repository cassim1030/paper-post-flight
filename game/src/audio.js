// PAPER POST — synthesized WebAudio SFX + a warm music-box loop.
// No audio files; everything is oscillators/noise, unlocked on first input.

let actx = null, master = null, musicGain = null, musicTimer = null, stepIdx = 0, muted = false, intensity = 0, ducked = false;

export function unlockAudio() {
  if (actx) { if (actx.state === 'suspended') actx.resume().catch(() => {}); return; }
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    master = actx.createGain();
    master.gain.value = 0.32;
    master.connect(actx.destination);
    // BGM lives on its own bus so GAME OVER can fade/duck the music
    // without touching SFX (the game-over jingle stays full level).
    musicGain = actx.createGain();
    musicGain.gain.value = ducked ? 0.08 : 1;
    musicGain.connect(master);
  } catch { actx = null; }
}

function tone(freq, dur, type = 'square', vol = 0.5, slideTo = null, delay = 0, dest = null) {
  if (!actx) return;
  const t0 = actx.currentTime + delay;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g).connect(dest || master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.6, freq = 900) {
  if (!actx) return;
  const n = Math.floor(actx.sampleRate * dur);
  const buf = actx.createBuffer(1, n, actx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = actx.createBufferSource(); src.buffer = buf;
  const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = actx.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start();
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.32;
}
export function playEvent(name) {
  if (!actx || muted) return;
  switch (name) {
    case 'shoot': tone(880 + Math.random() * 160, 0.07, 'square', 0.10, 440); break;
    case 'espit': tone(220, 0.12, 'sawtooth', 0.07, 130); break;
    case 'boom': noise(0.32, 0.55, 700); tone(120, 0.3, 'triangle', 0.5, 45); break;
    case 'ring': tone(1318, 0.16, 'sine', 0.35); tone(1760, 0.22, 'sine', 0.3, null, 0.07); break;
    case 'graze': tone(2093, 0.08, 'sine', 0.16); break;
    case 'power': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'square', 0.22, null, i * 0.07)); break;
    case 'fall': tone(520, 0.32, 'sawtooth', 0.32, 110); tone(196, 0.3, 'triangle', 0.34, 523, 0.1); noise(0.18, 0.3, 900); break;
    case 'hurt': tone(320, 0.28, 'sawtooth', 0.4, 90); noise(0.2, 0.35, 1200); break;
    case 'bomb': noise(0.7, 0.8, 500); tone(90, 0.65, 'triangle', 0.7, 32); break;
    case 'warn': [0, 0.28, 0.56].forEach((d) => tone(392, 0.2, 'square', 0.3, null, d)); break;
    case 'summon': tone(196, 0.3, 'sawtooth', 0.2, 392); break;
    case 'dash': noise(0.4, 0.3, 1800); break;
    case 'phase': tone(147, 0.5, 'sawtooth', 0.35, 73); noise(0.4, 0.4, 800); break;
    case 'bossin': tone(98, 0.7, 'sawtooth', 0.45, 49); noise(0.55, 0.5, 420); break;
    case 'clear': case 'win':
      [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.35, null, i * 0.14));
      break;
    case 'down': tone(392, 0.5, 'sawtooth', 0.35, 98); noise(0.45, 0.5, 700); break;
    case 'respawn': [392, 523, 659].forEach((f, i) => tone(f, 0.2, 'triangle', 0.3, null, i * 0.09)); break;
    case 'continue': [262, 262, 392].forEach((f, i) => tone(f, 0.3, 'square', 0.22, null, i * 0.2)); break;
    case 'checkpoint': tone(784, 0.16, 'sine', 0.3); tone(1175, 0.24, 'sine', 0.28, null, 0.08); break;
    case 'over': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.35, null, i * 0.22)); break;
  }
}

// Gentle postal music-box: pentatonic arpeggio over a soft bass.
const MELODY = [659, 784, 880, 784, 659, 587, 659, 523, 587, 659, 784, 880, 1046, 880, 784, 659];
const BASS = [131, 98, 110, 98];
// 0 = postal stroll, 1 = boss duel, 2 = boss phase 2. Same music-box
// melody, but tempo lifts and harmony/bass layers stack in.
export function setMusicIntensity(n) { intensity = Math.max(0, Math.min(2, n | 0)); }
export function musicState() {
  return { intensity, muted, ducked, ctx: actx ? actx.state : 'none',
    playing: !!musicTimer, musicGain: musicGain ? +musicGain.gain.value.toFixed(3) : null };
}
// GAME OVER duck: fade BGM to a whisper on death, restore on
// continue/restart/title. Idempotent — safe to call every frame.
export function setMusicDuck(d) {
  if (d === ducked) return;
  ducked = d;
  if (!actx || !musicGain) return;
  const t = actx.currentTime;
  musicGain.gain.cancelScheduledValues(t);
  musicGain.gain.setValueAtTime(musicGain.gain.value, t);
  musicGain.gain.linearRampToValueAtTime(d ? 0.08 : 1, t + (d ? 0.8 : 0.5));
}
export function startMusic() {
  if (!actx || musicTimer) return;
  const tick = () => {
    musicTimer = setTimeout(tick, intensity === 2 ? 212 : intensity === 1 ? 238 : 285);
    if (!actx || actx.state !== 'running' || muted) return;
    const i = stepIdx++;
    const f = MELODY[i % MELODY.length];
    tone(f, 0.34, 'sine', 0.13, null, 0, musicGain);
    if (i % 4 === 0) tone(BASS[(i / 4) % BASS.length | 0], 1.1, 'triangle', 0.16, null, 0, musicGain);
    if (intensity >= 1) {
      tone(f * 1.5, 0.22, 'triangle', 0.055, null, 0, musicGain); // harmony fifth
      if (i % 2 === 0) tone(BASS[(i / 2) % BASS.length | 0] * 2, 0.3, 'triangle', 0.07, null, 0, musicGain);
    }
    if (intensity >= 2) {
      tone(f * 2, 0.18, 'sine', 0.045, null, 0.08, musicGain); // music-box echo
      if (i % 4 === 2) tone(98, 0.32, 'triangle', 0.15, null, 0, musicGain); // low pulse
    }
  };
  tick();
}
export function stopMusic() {
  if (musicTimer) { clearTimeout(musicTimer); musicTimer = null; }
}
