// Sonido: contexto compartido, cuerda pulsada y reproductor de secuencias

// En iPhone, Web Audio se calla con el teléfono en silencio salvo que se declare
// como reproducción; con el micrófono abierto hay que declarar ambas cosas
function setAudioSession(type) {
  try {
    if (navigator.audioSession && navigator.audioSession.type !== type) navigator.audioSession.type = type;
  } catch (e) { /* no admitido */ }
}

async function openMic() {
  setAudioSession('play-and-record');
  try {
    return await navigator.mediaDevices.getUserMedia(GUITAR_MIC);
  } catch (e) {
    setAudioSession('playback');
    throw e;
  }
}

function closeMic(stream) {
  stream.getTracks().forEach(t => t.stop());
  setAudioSession('playback');
}

let sharedAudioCtx = null;
let audioOut = null; // salida común: más volumen, sin saturar
let audioCheck = null;

function getAudioCtx() {
  if (!sharedAudioCtx) {
    if (!state.recordingActive && !tuner.active) setAudioSession('playback');
    sharedAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const boost = sharedAudioCtx.createGain(), limiter = sharedAudioCtx.createDynamicsCompressor();
    boost.gain.value = 2;
    limiter.threshold.value = -8;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    boost.connect(limiter).connect(sharedAudioCtx.destination);
    audioOut = boost;
  }
  if (sharedAudioCtx.state !== 'running') sharedAudioCtx.resume().catch(() => { /* lo detecta checkAudio */ });
  if (!audioCheck) {
    const ctx = sharedAudioCtx, time = ctx.currentTime;
    audioCheck = setTimeout(() => checkAudio(ctx, time), 1500);
  }
  return sharedAudioCtx;
}

// Tras una llamada u otra app, el móvil puede dejar el audio parado: se crea de nuevo
function checkAudio(ctx, time) {
  audioCheck = null;
  if (document.hidden || state.recordingActive || ctx !== sharedAudioCtx || ctx.currentTime > time) return;
  stopMetronome();
  stopPlayback();
  sharedAudioCtx = null;
  ctx.close().catch(() => { /* ya cerrado */ });
  toast('El móvil había parado el sonido. Vuelve a pulsar.', 'warning');
}

function testSound() {
  playChord('Am');
  setTimeout(() => {
    const ok = sharedAudioCtx?.state === 'running' && sharedAudioCtx.currentTime > 0;
    document.getElementById('sound-result').textContent = ok
      ? 'La app está emitiendo sonido. Si no lo oyes, revisa el volumen, el modo silencio y si hay unos auriculares Bluetooth conectados.'
      : `El navegador no deja sonar a la app (estado: ${sharedAudioCtx?.state || 'cerrado'}).`;
  }, 1000);
}

const midiToFreq = midi => state.a4 * Math.pow(2, (midi - 69) / 12);

function playSound(type, freq, volume, duration, when) {
  const ctx = getAudioCtx();
  const start = Math.max(when ?? 0, ctx.currentTime);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  osc.connect(gain).connect(audioOut);
  osc.start(start);
  osc.stop(start + duration);
  return osc;
}

const playTone = (freq, duration=0.5) => playSound('triangle', freq, 0.3, duration);

// Cuerda pulsada (Karplus-Strong): ruido que se realimenta con el periodo de la nota
const pluckBuffers = new Map();
function pluckBuffer(midi) {
  if (pluckBuffers.has(midi)) return pluckBuffers.get(midi);
  const ctx = getAudioCtx();
  const freq = 440 * Math.pow(2, (midi - 69) / 12);
  const period = Math.max(2, Math.round(ctx.sampleRate / freq - 0.5));
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2.5), ctx.sampleRate);
  const y = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i <= period; i++) y[i] = last = last * 0.5 + (Math.random() * 2 - 1) * 0.5;
  const damping = midi < 52 ? 0.998 : midi < 64 ? 0.997 : 0.996;
  for (let i = period + 1; i < y.length; i++) y[i] = damping * 0.5 * (y[i - period] + y[i - period - 1]);
  let mean = 0, peak = 0;
  for (let i = 0; i < period; i++) mean += y[i] / period;
  for (let i = 0; i < y.length; i++) peak = Math.max(peak, Math.abs(y[i] -= mean * Math.pow(damping, i / period)));
  for (let i = 0; i < y.length; i++) y[i] /= peak || 1;
  // El periodo es entero: se corrige la afinación con la velocidad de reproducción
  const entry = { buffer, rate: freq * (period + 0.5) / ctx.sampleRate };
  pluckBuffers.set(midi, entry);
  return entry;
}

function pluck(midi, when, { volume=0.3, duration=1.8 } = {}) {
  const ctx = getAudioCtx();
  const start = Math.max(when ?? 0, ctx.currentTime);
  const { buffer, rate } = pluckBuffer(midi);
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  src.buffer = buffer;
  src.playbackRate.value = rate * state.a4 / 440;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.setValueAtTime(volume, start + duration * 0.8);
  gain.gain.linearRampToValueAtTime(0, start + duration);
  src.connect(gain).connect(audioOut);
  src.start(start);
  src.stop(start + duration);
  return src;
}

// ── Reproductor: solo suena una cosa a la vez ─────────────
let playback = null;

function stopPlayback() {
  if (!playback) return;
  const { sources, timers, onEnd } = playback;
  playback = null;
  sources.forEach(s => { try { s.stop(); } catch (e) { /* ya había terminado */ } });
  timers.forEach(clearTimeout);
  onEnd?.();
}

// Para botones de escuchar/parar: true si ya sonaba eso mismo (y lo para)
function wasPlaying(id) {
  const same = playback?.id === id;
  stopPlayback();
  return same;
}

// events: [{ time, duration, midis, strum, onPlay }] con tiempos en segundos
function playSequence(events, { id, onEnd } = {}) {
  stopPlayback();
  if (!events.length) return;
  const ctx = getAudioCtx();
  const t0 = ctx.currentTime + 0.06;
  const mine = playback = { id, sources: [], timers: [], onEnd };
  let end = 0;
  events.forEach(({ time, duration=1.8, midis=[], strum=0, onPlay }) => {
    const volume = midis.length > 1 ? 0.2 : 0.35;
    midis.forEach((midi, i) => mine.sources.push(pluck(midi, t0 + time + i * strum, { volume, duration })));
    if (onPlay) mine.timers.push(setTimeout(onPlay, (time + 0.06) * 1000));
    end = Math.max(end, time + duration);
  });
  mine.timers.push(setTimeout(() => { if (playback === mine) stopPlayback(); }, (end + 0.1) * 1000));
}

function strumFrets(frets, { arpeggio=false } = {}) {
  playSequence([{ time: 0, duration: 2.4, midis: fretsToMidis(frets), strum: arpeggio ? 0.22 : 0.025 }]);
}

// Notas con las que suena un acorde por su nombre; [] si no se reconoce
function chordMidis(name) {
  const [frets] = getVoicings(name);
  if (frets) return fretsToMidis(frets);
  const chord = parseChord(name);
  return chord ? [36 + chord.bass + (chord.bass < 4 ? 12 : 0), ...chord.intervals.map(i => 48 + chord.root + i)] : [];
}

function playChord(name) {
  const midis = chordMidis(name);
  if (!midis.length) {
    toast(`Acorde no reconocido: ${name}`, 'warning');
    return;
  }
  playSequence([{ time: 0, duration: 2, midis, strum: 0.025 }]);
}

// Toca acordes seguidos; onStep recibe el índice de cada uno
function playChords(names, { secondsEach=1.2, id, onStep, onEnd } = {}) {
  playSequence(names.map((name, i) => ({
    time: i * secondsEach, duration: secondsEach * 1.05, midis: chordMidis(name), strum: 0.02,
    onPlay: () => onStep?.(i),
  })), { id, onEnd });
}
