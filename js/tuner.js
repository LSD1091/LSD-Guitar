// Afinador guiado por cuerda

const TUNINGS = {
  standard:  { name: 'Estándar (EADGBE)',      notes: ['E2','A2','D3','G3','B3','E4'] },
  drop_d:    { name: 'Drop D (DADGBE)',        notes: ['D2','A2','D3','G3','B3','E4'] },
  half_down: { name: 'Medio tono abajo',       notes: ['Eb2','Ab2','Db3','Gb3','Bb3','Eb4'] },
  full_down: { name: 'Un tono abajo (DGCFAD)', notes: ['D2','G2','C3','F3','A3','D4'] },
  open_g:    { name: 'Open G (DGDGBD)',        notes: ['D2','G2','D3','G3','B3','D4'] },
  open_e:    { name: 'Open E (EBEG#BE)',       notes: ['E2','B2','E3','G#3','B3','E4'] },
  dadgad:    { name: 'DADGAD',                 notes: ['D2','A2','D3','G3','A3','D4'] },
};
const tuningOptionsHtml = selected => Object.entries(TUNINGS).map(([id, t]) =>
  `<option value="${id}" ${id === selected ? 'selected' : ''}>${t.name}</option>`).join('');

const noteToMidi = note => notePc(note) + 12 * (parseInt(note.at(-1)) + 1);
const tuningMidis = id => (TUNINGS[id] || TUNINGS.standard).notes.map(noteToMidi);

// La cancelación de eco y el control de ganancia de las llamadas estropean una guitarra
const GUITAR_MIC = { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } };

const tuner = { active: false, ctx: null, analyser: null, stream: null, timer: null, locked: null, history: [], okFrames: 0, tuned: new Set(), lastHeard: 0 };

function initTuner() {
  document.getElementById('tuning-mode').innerHTML = tuningOptionsHtml('standard') + '<option value="chromatic">Cromático (cualquier nota)</option>';
  renderTunerStrings();
  resetTunerDisplay();
}

const tunerIsChromatic = () => document.getElementById('tuning-mode').value === 'chromatic';

function renderTunerStrings(current=null) {
  const wrap = document.getElementById('string-reference');
  wrap.hidden = tunerIsChromatic();
  if (wrap.hidden) return;
  const { notes } = TUNINGS[document.getElementById('tuning-mode').value];
  wrap.innerHTML = notes.map((note, i) => {
    const cls = [tuner.locked === i && 'locked', current === i && 'current', tuner.tuned.has(i) && 'tuned'].filter(Boolean).join(' ');
    return `<button class="string-btn ${cls}" onclick="selectTunerString(${i})" aria-pressed="${tuner.locked === i}">
      <span class="string-num">${6 - i}ª</span><span class="string-name">${note.slice(0, -1)}</span>
      <span class="string-hz">${midiToFreq(noteToMidi(note)).toFixed(1)} Hz</span></button>`;
  }).join('');
}

function changeTuning() {
  tuner.locked = null;
  tuner.tuned.clear();
  renderTunerStrings();
  resetTunerDisplay();
}

// Con el micrófono apagado suena la referencia; encendido, fija la cuerda
function selectTunerString(i) {
  const note = TUNINGS[document.getElementById('tuning-mode').value].notes[i];
  if (!tuner.active) {
    playTone(midiToFreq(noteToMidi(note)), 2);
    return;
  }
  tuner.locked = tuner.locked === i ? null : i;
  tuner.okFrames = 0;
  renderTunerStrings();
}

function updateA4(val) {
  state.a4 = parseInt(val);
  document.getElementById('a4-display').textContent = val + ' Hz';
  renderTunerStrings();
}

function toggleTuner() {
  return tuner.active ? stopTuner() : startTuner();
}

async function startTuner() {
  try {
    stopPlayback();
    stopMetronome();
    tuner.stream = await navigator.mediaDevices.getUserMedia(GUITAR_MIC);
    tuner.ctx = new (window.AudioContext || window.webkitAudioContext)();
    tuner.analyser = tuner.ctx.createAnalyser();
    tuner.analyser.fftSize = 4096;
    tuner.ctx.createMediaStreamSource(tuner.stream).connect(tuner.analyser);
    tuner.active = true;
    tuner.tuned.clear();
    renderTunerButton();
    resetTunerDisplay();
    renderTunerStrings();
    tunerLoop();
  } catch (e) {
    toast(e.name === 'NotAllowedError' ? 'El afinador necesita permiso para usar el micrófono' : 'No se pudo usar el micrófono', 'warning');
  }
}

function stopTuner() {
  if (!tuner.active) return;
  tuner.active = false;
  clearTimeout(tuner.timer);
  tuner.stream.getTracks().forEach(t => t.stop());
  tuner.ctx.close();
  tuner.locked = null;
  tuner.history = [];
  renderTunerButton();
  resetTunerDisplay();
  renderTunerStrings();
}

function renderTunerButton() {
  const btn = document.getElementById('tuner-start-btn');
  btn.innerHTML = tuner.active ? `${icon('stop')} Detener` : `${icon('mic')} Empezar a afinar`;
  btn.classList.toggle('btn-accent', !tuner.active);
}

function resetTunerDisplay() {
  document.getElementById('tuner-display').dataset.status = 'idle';
  document.getElementById('tuner-note').textContent = '–';
  document.getElementById('tuner-freq').textContent = '';
  document.getElementById('tuner-status').textContent = tuner.active ? 'Toca una cuerda' : 'Pulsa una cuerda para oír su nota, o empieza a afinar';
  document.getElementById('tuner-needle').style.left = '50%';
}

function tunerLoop() {
  if (!tuner.active) return;
  const buf = new Float32Array(tuner.analyser.fftSize);
  tuner.analyser.getFloatTimeDomainData(buf);
  const freq = autoCorrelate(buf, tuner.ctx.sampleRate);
  if (freq > 0) {
    tuner.lastHeard = performance.now();
    // La mediana descarta lecturas sueltas erróneas
    tuner.history = [...tuner.history, freq].slice(-5);
    displayTunerNote([...tuner.history].sort((a, b) => a - b)[Math.floor(tuner.history.length / 2)]);
  } else if (performance.now() - tuner.lastHeard > 400) {
    tuner.history = [];
    tuner.okFrames = 0;
  }
  tuner.timer = setTimeout(tunerLoop, 60);
}

// Frecuencia fundamental por autocorrelación (60-1200 Hz); -1 si no hay señal clara
function autoCorrelate(buf, sampleRate) {
  const size = buf.length;
  let energy = 0;
  for (let i = 0; i < size; i++) energy += buf[i] * buf[i];
  if (Math.sqrt(energy / size) < 0.006) return -1;

  const maxLag = Math.min(size >> 1, Math.ceil(sampleRate / 60));
  const c = new Float32Array(maxLag + 2);
  const n = size - maxLag - 2;
  for (let lag = 0; lag < c.length; lag++) {
    let sum = 0, e = 0;
    for (let i = 0; i < n; i++) { sum += buf[i] * buf[i + lag]; e += buf[i] ** 2 + buf[i + lag] ** 2; }
    c[lag] = e ? 2 * sum / e : 0;
  }
  let start = 1;
  while (start < maxLag && c[start] > 0) start++;
  let max = 0;
  for (let i = start; i <= maxLag; i++) max = Math.max(max, c[i]);
  if (max < 0.7) return -1;
  // El primer pico casi tan alto como el mayor: evita bajar una octava
  let lag = -1;
  for (let i = Math.max(start, Math.floor(sampleRate / 1200)); i <= maxLag; i++) {
    if (c[i] >= max * 0.93 && c[i] >= c[i - 1] && c[i] >= c[i + 1]) { lag = i; break; }
  }
  if (lag < 1) return -1;
  const a = (c[lag - 1] + c[lag + 1] - 2 * c[lag]) / 2, b = (c[lag + 1] - c[lag - 1]) / 2;
  return sampleRate / (a ? lag - b / (2 * a) : lag);
}

function displayTunerNote(freq) {
  const midi = 69 + 12 * Math.log2(freq / state.a4);
  let target = Math.round(midi), label = NOTE_NAMES[((target % 12) + 12) % 12], stringIdx = null;
  if (!tunerIsChromatic()) {
    const tuning = TUNINGS[document.getElementById('tuning-mode').value];
    const midis = tuning.notes.map(noteToMidi);
    stringIdx = tuner.locked ?? midis.reduce((best, m, i) => Math.abs(m - midi) < Math.abs(midis[best] - midi) ? i : best, 0);
    target = midis[stringIdx];
    label = tuning.notes[stringIdx].slice(0, -1);
  }
  const cents = Math.round((midi - target) * 100);
  const inTune = Math.abs(cents) <= 5;
  document.getElementById('tuner-note').textContent = label;
  document.getElementById('tuner-freq').textContent = `${freq.toFixed(1)} Hz · objetivo ${midiToFreq(target).toFixed(1)} Hz`;
  document.getElementById('tuner-needle').style.left = `${50 + Math.max(-50, Math.min(50, cents)) * 0.96}%`;
  document.getElementById('tuner-display').dataset.status = inTune ? 'ok' : cents > 0 ? 'sharp' : 'flat';
  const amount = Math.abs(cents) >= 100 ? `${(Math.abs(cents) / 100).toFixed(1)} semitonos` : `${Math.abs(cents)} cents`;
  document.getElementById('tuner-status').textContent = inTune ? 'Afinada'
    : cents > 0 ? `Afloja la cuerda · sobra ${amount}` : `Tensa la cuerda · falta ${amount}`;

  tuner.okFrames = inTune ? tuner.okFrames + 1 : 0;
  if (stringIdx !== null) {
    if (tuner.okFrames === 8) {
      tuner.tuned.add(stringIdx);
      if (tuner.tuned.size === 6) toast('Guitarra afinada', 'success');
    }
    renderTunerStrings(stringIdx);
  }
}
