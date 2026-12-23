// Escalas sobre el mástil

const SCALE_GROUPS = [
  ['Básicas', ['major','natural_minor','harmonic_minor','melodic_minor','pentatonic_major','pentatonic_minor','blues']],
  ['Modos griegos', ['dorian','phrygian','lydian','mixolydian','locrian']],
  ['Otros modos', ['phrygian_dom','lydian_dom']],
  ['Simétricas', ['whole_tone','diminished','chromatic']],
];

function initScales() {
  document.getElementById('scale-root').innerHTML = NOTE_NAMES.map(n => `<option>${n}</option>`).join('');
  document.getElementById('scale-type').innerHTML = SCALE_GROUPS.map(([label, ids]) =>
    `<optgroup label="${label}">${ids.map(id => `<option value="${id}">${SCALES[id].name}</option>`).join('')}</optgroup>`).join('');
  document.getElementById('scale-root').value = 'A';
  document.getElementById('scale-type').value = 'pentatonic_minor';
  onScaleChange();
}

function onScaleChange() {
  const viewEl = document.getElementById('scale-view');
  const positions = getScalePositions(notePc(document.getElementById('scale-root').value), document.getElementById('scale-type').value);
  const previous = viewEl.value;
  viewEl.innerHTML = '<option value="full">Mástil completo</option>' + positions.map((p, i) =>
    `<option value="${i}">Posición ${i + 1} (desde ${p.degree})</option>`).join('');
  if ([...viewEl.options].some(o => o.value === previous)) viewEl.value = previous;
  renderScale();
}

function currentScale() {
  const root = notePc(document.getElementById('scale-root').value);
  const type = document.getElementById('scale-type').value;
  const view = document.getElementById('scale-view').value;
  const scale = SCALES[type];
  const pcs = scale.intervals.map(i => (root + i) % 12);
  const strings = view === 'full'
    ? STRING_MIDI.map(open => Array.from({ length: 16 }, (_, f) => f).filter(f => pcs.includes((open + f) % 12)))
    : getScalePositions(root, type)[+view].strings;
  return { root, type, view, scale, pcs, strings };
}

function renderScale() {
  stopPlayback();
  const { root, view, scale, strings, pcs } = currentScale();
  const showDegrees = document.getElementById('scale-labels').value === 'degrees';
  const all = strings.flat();
  const lo = view === 'full' ? 0 : Math.max(0, Math.min(...all) - 1);
  const hi = view === 'full' ? 15 : Math.max(...all) + 1;
  const fretW = 52, rowH = 32, padL = 40, padT = 14;
  const firstCell = Math.max(1, lo), nCells = hi - firstCell + 1;
  const openW = lo === 0 ? 34 : 0, boardX = padL + openW;
  const W = boardX + nCells * fretW + 12, H = padT + 5 * rowH + 44;
  const y = s => padT + 6 + (5 - s) * rowH;
  const x = f => f === 0 ? padL + 14 : boardX + (f - firstCell + 0.5) * fretW;
  let out = '';
  for (let f = firstCell; f <= hi; f++) {
    if ([3,5,7,9,15,17,19,21].includes(f)) out += `<circle class="f-inlay" cx="${x(f)}" cy="${(y(2) + y(3)) / 2}" r="6"/>`;
    if (f === 12) out += `<circle class="f-inlay" cx="${x(f)}" cy="${(y(1) + y(2)) / 2}" r="6"/><circle class="f-inlay" cx="${x(f)}" cy="${(y(3) + y(4)) / 2}" r="6"/>`;
    out += `<text class="f-num" x="${x(f)}" y="${H - 10}" text-anchor="middle">${f}</text>`;
  }
  for (let i = 0; i <= nCells; i++) {
    const nut = i === 0 && firstCell === 1;
    out += `<line class="${nut ? 'f-nut' : 'f-fret'}" x1="${boardX + i * fretW}" x2="${boardX + i * fretW}" y1="${y(5)}" y2="${y(0)}"/>`;
  }
  for (let s = 0; s < 6; s++) {
    out += `<line class="d-string" x1="${boardX}" x2="${W - 12}" y1="${y(s)}" y2="${y(s)}" stroke-width="${2.4 - s * 0.3}"/>`;
    out += `<text class="f-string" x="16" y="${y(s) + 4}" text-anchor="middle">${['E','A','D','G','B','e'][s]}</text>`;
  }
  strings.forEach((frets, s) => frets.forEach(f => {
    const pc = (STRING_MIDI[s] + f) % 12;
    const label = showDegrees ? scale.degrees[pcs.indexOf(pc)] : NOTE_NAMES[pc];
    out += `<g class="f-note ${pc === root ? 'root' : ''}" data-midi="${STRING_MIDI[s] + f}" data-sf="${s}-${f}" onclick="playSequence([{time:0,midis:[${STRING_MIDI[s] + f}]}])">
      <circle cx="${x(f)}" cy="${y(s)}" r="13"/><text x="${x(f)}" y="${y(s) + 4}" text-anchor="middle">${label}</text></g>`;
  }));
  const svg = document.getElementById('fretboard-svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.style.width = `${W}px`;
  svg.innerHTML = out;

  document.getElementById('scale-info').innerHTML = `
    <h3>${NOTE_NAMES[root]} ${scale.name}</h3>
    <p>${scale.description}</p>
    <div class="scale-table">${scale.intervals.map((i, k) => `<div><b>${NOTE_NAMES[(root + i) % 12]}</b><span>${scale.degrees[k]}</span></div>`).join('')}</div>`;

  document.getElementById('scale-chords').innerHTML = scale.chordQualities
    ? scale.intervals.map((i, k) => `<div class="degree-chord"><span>${scale.degrees[k]}</span>${chordPill(NOTE_NAMES[(root + i) % 12] + QUALITY_SUFFIX[scale.chordQualities[k]])}</div>`).join('')
    : '<p class="muted">Esta escala no tiene acordes propios de siete grados. Úsala para improvisar sobre acordes que contengan sus notas.</p>';
}

// Toca la escala subiendo y bajando, e ilumina cada nota
function playScale() {
  if (wasPlaying('scale')) return;
  const { root, view, scale, strings } = currentScale();
  let steps;
  if (view === 'full') {
    let low = 45;
    while (low % 12 !== root) low++;
    steps = [...scale.intervals, 12].map(i => ({ midi: low + i }));
  } else {
    steps = strings.flatMap((frets, s) => frets.map(f => ({ midi: STRING_MIDI[s] + f, sf: `${s}-${f}` })));
  }
  steps = [...steps, ...steps.slice(0, -1).reverse()];
  const clear = () => document.querySelectorAll('.f-note.playing').forEach(n => n.classList.remove('playing'));
  const button = document.getElementById('scale-play');
  playSequence(steps.map(({ midi, sf }, i) => ({
    time: i * 0.3, duration: 0.6, midis: [midi],
    onPlay: () => {
      clear();
      document.querySelectorAll(sf ? `[data-sf="${sf}"]` : `[data-midi="${midi}"]`).forEach(n => n.classList.add('playing'));
    },
  })), { id: 'scale', onEnd: () => { clear(); button.innerHTML = `${icon('play')} Escuchar`; } });
  button.innerHTML = `${icon('stop')} Parar`;
}
