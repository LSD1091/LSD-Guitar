// Metrónomo: los clics se programan por adelantado con el reloj de audio, porque
// setTimeout se retrasa unos ms en cada pulso y el tempo real saldría más lento.

// Acento de cada pulso: 2 fuerte, 1 medio, 0 normal, -1 silencio
const METERS = {
  '2/4': [2,0], '3/4': [2,0,0], '4/4': [2,0,0,0], '5/4': [2,0,0,1,0],
  '6/8': [2,0,0,1,0,0], '7/8': [2,0,1,0,1,0,0], '12/8': [2,0,0,1,0,0,1,0,0,1,0,0],
};
const METRO_SOUNDS = {
  click: ['square', 1500, 0.05, 0.25], wood: ['sine', 1100, 0.07, 0.8], beep: ['sine', 880, 0.12, 0.5],
};

const metro = { active: false, bpm: 120, meter: '4/4', accents: [...METERS['4/4']], subdiv: 1, sound: 'click', beat: 0, sub: 0, bars: 0, nextTime: 0, timer: null, queue: [], taps: [] };

function initMetronome() {
  document.getElementById('metro-meter').innerHTML = Object.keys(METERS).map(m => `<option ${m === '4/4' ? 'selected' : ''}>${m}</option>`).join('');
  document.getElementById('tempo-refs').innerHTML = [['Largo',50],['Adagio',70],['Andante',90],['Moderato',108],['Allegro',132],['Presto',168],['Prestissimo',200]]
    .map(([n, b]) => `<button class="chip" onclick="setBPM(${b})">${n} ${b}</button>`).join('');
  renderMetroBeats();
  renderMetroState();
}

function renderMetroBeats() {
  const names = { 2: 'fuerte', 1: 'medio', 0: 'normal', '-1': 'silencio' };
  document.getElementById('beats-display').innerHTML = metro.accents.map((a, i) =>
    `<button class="beat-dot" data-accent="${a}" onclick="cycleAccent(${i})" aria-label="Pulso ${i + 1}: ${names[a]}"></button>`).join('');
  document.getElementById('meter-hint').textContent = metro.meter.endsWith('/8')
    ? 'En compases de /8, el BPM cuenta corcheas.' : 'Toca un pulso para cambiar su acento o silenciarlo.';
}

function cycleAccent(i) {
  metro.accents[i] = { 2: 1, 1: 0, 0: -1, '-1': 2 }[metro.accents[i]];
  renderMetroBeats();
}

function setMeter(meter) {
  if (!METERS[meter]) return;
  metro.meter = meter;
  metro.accents = [...METERS[meter]];
  metro.beat = metro.sub = 0;
  document.getElementById('metro-meter').value = meter;
  renderMetroBeats();
}

function setSubdivision(n) {
  metro.subdiv = parseInt(n);
  metro.sub = 0;
}

function setBPM(val) {
  const bpm = Math.max(30, Math.min(300, Math.round(+val) || 120));
  metro.bpm = bpm;
  document.getElementById('metro-bpm').value = bpm;
  document.getElementById('metro-slider').value = bpm;
  renderMetroState();
}

function tapTempo() {
  const now = performance.now();
  metro.taps = metro.taps.filter(t => now - t < 2500 * 4 && now - (metro.taps.at(-1) ?? now) < 2500).concat(now).slice(-6);
  if (metro.taps.length > 1) setBPM(60000 * (metro.taps.length - 1) / (now - metro.taps[0]));
}

function toggleMetronome() {
  return metro.active ? stopMetronome() : startMetronome();
}

function startMetronome({ bpm, meter } = {}) {
  if (bpm) setBPM(bpm);
  if (meter && meter !== metro.meter) setMeter(meter);
  stopMetronome();
  metro.active = true;
  metro.beat = metro.sub = metro.bars = 0;
  metro.nextTime = getAudioCtx().currentTime + 0.05;
  renderMetroState();
  scheduleMetro();
}

function stopMetronome() {
  if (!metro.active) return;
  metro.active = false;
  clearTimeout(metro.timer);
  metro.queue.forEach(({ osc, visual }) => { osc?.stop(); clearTimeout(visual); });
  metro.queue = [];
  document.querySelectorAll('.beat-dot.on').forEach(d => d.classList.remove('on'));
  renderMetroState();
}

function renderMetroState() {
  document.getElementById('metro-toggle').innerHTML = metro.active ? `${icon('stop')} Parar` : `${icon('play')} Empezar`;
  const mini = document.getElementById('mini-metro');
  mini.classList.toggle('on', metro.active);
  mini.innerHTML = `${icon(metro.active ? 'stop' : 'play')}<span>${metro.bpm}</span><small>BPM</small>`;
  mini.setAttribute('aria-label', `${metro.active ? 'Parar' : 'Iniciar'} metrónomo a ${metro.bpm} BPM`);
  document.querySelectorAll('[data-metro-label]').forEach(el => {
    el.innerHTML = metro.active ? `${icon('stop')} Parar` : `${icon('metronome')} ${el.dataset.metroLabel}`;
  });
}

function scheduleMetro() {
  if (!metro.active) return;
  clearTimeout(metro.timer);
  const ctx = getAudioCtx();
  // En segundo plano el navegador solo ejecuta temporizadores ~1 vez por segundo
  const lookahead = document.hidden ? 1.6 : 0.12;
  if (metro.nextTime < ctx.currentTime) metro.nextTime = ctx.currentTime + 0.02;
  while (metro.nextTime < ctx.currentTime + lookahead) {
    const { beat, sub } = metro;
    const accent = metro.accents[beat];
    const [type, freq, length, volume] = METRO_SOUNDS[metro.sound];
    const entry = {};
    if (accent >= 0) {
      const level = sub > 0 ? 0.3 : [0.6, 0.8, 1][accent];
      const pitch = sub > 0 ? 0.6 : [0.7, 0.85, 1.2][accent];
      entry.osc = playSound(type, freq * pitch, volume * level, length, metro.nextTime);
    }
    entry.visual = setTimeout(() => {
      metro.queue = metro.queue.filter(e => e !== entry);
      if (sub === 0) document.querySelectorAll('.beat-dot').forEach((d, i) => d.classList.toggle('on', i === beat));
    }, Math.max(0, (metro.nextTime - ctx.currentTime) * 1000));
    metro.queue.push(entry);
    metro.nextTime += 60 / metro.bpm / metro.subdiv;
    if (++metro.sub >= metro.subdiv) {
      metro.sub = 0;
      if (++metro.beat >= metro.accents.length) {
        metro.beat = 0;
        metro.bars++;
        trainTempo();
      }
    }
  }
  metro.timer = setTimeout(scheduleMetro, 25);
}
document.addEventListener('visibilitychange', scheduleMetro);

// Entrenador: sube el tempo cada cierto número de compases hasta un máximo
function trainTempo() {
  if (!document.getElementById('trainer-on').checked) return;
  const value = id => parseInt(document.getElementById(id).value) || 0;
  const every = Math.max(1, value('trainer-bars')), max = value('trainer-max');
  if (metro.bars % every === 0 && metro.bpm < max) setBPM(Math.min(max, metro.bpm + value('trainer-step')));
}
