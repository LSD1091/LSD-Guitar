// Diccionario de acordes

// Diagrama de un acorde como SVG
function chordSvg(frets, { width=100 } = {}) {
  const W = 100, H = 122, padL = 20, padR = 10, padT = 24, gap = (W - padL - padR) / 5, row = 18, rows = 5;
  const pressed = frets.filter(f => f > 0);
  // Si no cabe en los primeros trastes, la primera fila es el traste más bajo
  const first = Math.max(0, ...pressed) > rows ? Math.min(...pressed) : 1;
  const x = s => padL + s * gap;
  const y = f => padT + (f - first + 0.5) * row;
  let out = '';
  for (let r = 0; r <= rows; r++) out += `<line class="d-fret" x1="${padL}" x2="${W - padR}" y1="${padT + r * row}" y2="${padT + r * row}"/>`;
  for (let s = 0; s < 6; s++) out += `<line class="d-string" x1="${x(s)}" x2="${x(s)}" y1="${padT}" y2="${padT + rows * row}" stroke-width="${1.6 - s * 0.14}"/>`;
  out += first === 1 ? `<rect class="d-nut" x="${padL - 1}" y="${padT - 3}" width="${W - padL - padR + 2}" height="4" rx="1"/>`
    : `<text class="d-pos" x="${padL - 8}" y="${padT + row * 0.68}" text-anchor="end">${first}</text>`;
  // Cejilla: el traste más bajo pisado en varias cuerdas sin ninguna al aire en medio
  if (pressed.length) {
    const min = Math.min(...pressed), a = frets.indexOf(min), b = frets.lastIndexOf(min);
    if (pressed.length > 3 && b - a >= 2 && !frets.slice(a, b + 1).some(f => f === 0 || f === null)) {
      out += `<rect class="d-barre" x="${x(a) - 5.5}" y="${y(min) - 5.5}" width="${x(b) - x(a) + 11}" height="11" rx="5.5"/>`;
    }
  }
  frets.forEach((f, s) => {
    if (f === null) out += `<path class="d-mute" d="M${x(s) - 3} ${padT - 13}l6 6m0-6l-6 6"/>`;
    else if (f === 0) out += `<circle class="d-open" cx="${x(s)}" cy="${padT - 10}" r="3.2"/>`;
    else out += `<circle class="d-dot" cx="${x(s)}" cy="${y(f)}" r="5.5"/>`;
  });
  const label = frets.map(f => f === null ? 'x' : f).join(' ');
  return `<svg class="chord-svg" width="${width}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Trastes ${label}">${out}</svg>`;
}

const CHORD_TYPES = [['','Todos'],['mayor','Mayores'],['menor','Menores'],['7','Séptima'],['jazz','Maj7, 6 y otros'],['sus','Suspendidos'],['9','Novena'],['11','Oncena'],['13','Trecena'],['dim','Disminuidos'],['aug','Aumentados']];
const chordFilter = { root: 'C', type: '' };

function renderChordFilters() {
  const chip = (field, value, label) =>
    `<button class="chip ${chordFilter[field] === value ? 'active' : ''}" aria-pressed="${chordFilter[field] === value}" onclick="setChordFilter('${field}','${value}')">${label}</button>`;
  document.getElementById('chord-roots').innerHTML =
    [...NOTE_NAMES.map(n => chip('root', n, n)), chip('root', '', 'Todos')].join('');
  document.getElementById('chord-types').innerHTML = CHORD_TYPES.map(([v, l]) => chip('type', v, l)).join('');
}

function setChordFilter(field, value) {
  chordFilter[field] = value;
  document.getElementById('chord-search').value = '';
  filterChords();
}

// "C" → todos los de C (C mayor primero); "Dbm7" → C#m7; "sus4" → cualquiera que lo contenga
function searchChords(q) {
  const byName = CHORD_DATA.filter(c => c.name.toLowerCase().includes(q.toLowerCase()));
  const typed = q[0].toUpperCase() + q.slice(1);
  const slash = typed.includes('/') && parseChord(typed);
  if (slash) return [{ root: NOTE_NAMES[slash.root], name: typed, type: 'con bajo', notes: chordNoteNames(typed), frets: getVoicings(typed)[0] }].filter(c => c.frets);
  const m = typed.match(/^([A-G][#b]?)([^/]*)/);
  if (!m) return byName;
  const rootName = NOTE_NAMES[notePc(m[1])];
  const rest = m[2] in QUALITY_ALIASES ? QUALITY_ALIASES[m[2]] : m[2];
  const quality = c => c.name.slice(c.root.length).replace(/^M$/, '');
  const exact = c => quality(c) === rest;
  const found = CHORD_DATA.filter(c => c.root === rootName &&
    (m[2] === 'M' ? exact(c) : quality(c).startsWith(rest) && !(rest === 'm' && quality(c).startsWith('maj'))));
  return found.length ? found.sort((a, b) => exact(b) - exact(a)) : byName;
}

function filterChords() {
  const q = document.getElementById('chord-search').value.trim();
  const chords = q ? searchChords(q) : CHORD_DATA.filter(c =>
    (!chordFilter.root || c.root === chordFilter.root) && (!chordFilter.type || c.type === chordFilter.type));
  document.getElementById('chord-filters').classList.toggle('dimmed', !!q);
  renderChordFilters();
  const grid = document.getElementById('chord-grid');
  grid.innerHTML = chords.map(c => `
    <div class="chord-card">
      <button class="chord-card-main" data-chord="${escHtml(c.name)}" onclick="openChordModal(this.dataset.chord)" aria-label="Ver ${escHtml(displayChord(c.name))}">
        <span class="chord-card-name">${escHtml(displayChord(c.name))}</span>
        ${chordSvg(c.frets)}
      </button>
      <button class="icon-btn chord-card-play" data-chord="${escHtml(c.name)}" onclick="playChord(this.dataset.chord)" aria-label="Escuchar ${escHtml(displayChord(c.name))}">${icon('play')}</button>
    </div>`).join('') || `<div class="empty">Ningún acorde coincide con “${escHtml(q)}”. Prueba con Cmaj7, F#m o G/B.</div>`;
}

// En el diccionario los mayores se llaman "CM"; en pantalla, como en cualquier cifrado: "C"
const displayChord = name => name.replace(/^([A-G][#b]?)M$/, '$1');

const chordModal = { name: '', index: 0 };

function openChordModal(name) {
  name = displayChord(name);
  if (!getVoicings(name).length) {
    toast(`Acorde no reconocido: ${name}`, 'warning');
    return;
  }
  chordModal.name = name;
  chordModal.index = 0;
  renderChordModal();
  const dialog = document.getElementById('chord-modal');
  if (!dialog.open) dialog.showModal();
}

function stepVoicing(delta) {
  const n = getVoicings(chordModal.name).length;
  chordModal.index = (chordModal.index + delta + n) % n;
  renderChordModal();
  strumFrets(getVoicings(chordModal.name)[chordModal.index]);
}

function renderChordModal() {
  const { name, index } = chordModal;
  const voicings = getVoicings(name), frets = voicings[index];
  const strings = ['6ª Mi','5ª La','4ª Re','3ª Sol','2ª Si','1ª Mi'];
  document.getElementById('chord-modal-body').innerHTML = `
    <h2 class="modal-chord-name">${escHtml(name)}</h2>
    <div class="chord-notes">${chordNoteNames(name).map(n => `<span class="note-pill">${n}</span>`).join('')}</div>
    <div class="voicing">
      <button class="icon-btn" onclick="stepVoicing(-1)" aria-label="Posición anterior">${icon('left')}</button>
      ${chordSvg(frets, { width: 190 })}
      <button class="icon-btn" onclick="stepVoicing(1)" aria-label="Posición siguiente">${icon('right')}</button>
    </div>
    <div class="voicing-dots">${voicings.map((v, i) =>
      `<button class="voicing-thumb ${i === index ? 'active' : ''}" onclick="chordModal.index=${i};stepVoicing(0)" aria-label="Posición ${i + 1}">${chordSvg(v, { width: 54 })}</button>`).join('')}</div>
    <div class="voicing-frets">${frets.map((f, i) => `<span>${strings[i]}<b>${f === null ? '✕' : f === 0 ? 'aire' : f}</b></span>`).join('')}</div>
    <div class="row">
      <button class="btn btn-accent" onclick="strumFrets(getVoicings(chordModal.name)[chordModal.index])">${icon('play')} Rasgueo</button>
      <button class="btn" onclick="strumFrets(getVoicings(chordModal.name)[chordModal.index],{arpeggio:true})">${icon('play')} Arpegio</button>
      <button class="btn" onclick="suggestFrom(chordModal.name)">${icon('suggest')} ¿Qué viene después?</button>
    </div>`;
}

// Botón de acorde que abre su ficha; se usa en toda la app
const chordPill = name => `<button class="chord-pill" data-chord="${escHtml(name)}" onclick="openChordModal(this.dataset.chord)">${escHtml(name)}</button>`;
