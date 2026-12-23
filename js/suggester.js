// Sugeridor de acordes, selector de acordes y progresiones

const QUALITY_OPTIONS = ['','m','7','maj7','m7','sus2','sus4','7sus4','add9','6','m6','9','maj9','m9','11','maj11','13','m13','dim','dim7','m7b5','aug','5'];
const rootOptions = selected => NOTE_NAMES.map(n => `<option ${n === selected ? 'selected' : ''}>${n}</option>`).join('');
const qualityOptions = selected => QUALITY_OPTIONS.map(q => `<option value="${q}" ${q === selected ? 'selected' : ''}>${q || 'mayor'}</option>`).join('');

// ── Página "Sugeridor" ────────────────────────────────────

const sug = { key: 'C', path: ['C'], sevenths: false };

const sugCurrent = () => sug.path.at(-1);

function initSuggester() {
  const saved = loadJson('guitaros_suggester', null);
  if (saved && [...KEYS.major, ...KEYS.minor].includes(saved.key) && Array.isArray(saved.path) && saved.path.length && saved.path.every(c => typeof c === 'string' && parseChord(c))) {
    Object.assign(sug, { key: saved.key, path: saved.path, sevenths: !!saved.sevenths });
  }
  renderSuggester();
}

// Desde cualquier acorde de la app: empieza un camino nuevo con él
function suggestFrom(name) {
  document.getElementById('chord-modal').close();
  const chord = parseChord(name);
  // Si no encaja en la tonalidad elegida, se toma el propio acorde como centro
  if (analyzeChord(name, sug.key).status === 'fuera de la tonalidad') sug.key = makeKey(chord.root, chord.intervals.includes(3));
  sug.path = [name];
  renderSuggester();
  navigate('suggester');
}

function setSugChord() {
  const name = document.getElementById('sug-root').value + document.getElementById('sug-quality').value;
  sug.path[sug.path.length - 1] = name;
  renderSuggester();
  playChord(name);
}

function setSugKey(key) {
  sug.key = key;
  renderSuggester();
}

function renderSuggester() {
  saveJson('guitaros_suggester', sug);
  const current = sugCurrent(), chord = parseChord(current);
  document.getElementById('sug-key').innerHTML = keyOptionsHtml(sug.key);
  document.getElementById('sug-root').innerHTML = rootOptions(NOTE_NAMES[chord.root]);
  document.getElementById('sug-quality').innerHTML = qualityOptions(chord.quality);
  document.getElementById('sug-sevenths').checked = sug.sevenths;
  document.getElementById('sug-path').innerHTML = sug.path.map((c, i) =>
    `<button class="path-chord ${i === sug.path.length - 1 ? 'current' : ''}" onclick="cutSugPath(${i})" title="Volver a este acorde"><b>${escHtml(c)}</b><small>${analyzeChord(c, sug.key).degree}</small></button>`).join('<span class="path-arrow" aria-hidden="true">→</span>');
  document.getElementById('sug-undo').disabled = sug.path.length < 2;
  document.getElementById('sug-title').textContent = `Después de ${current} puedes ir a…`;
  sug.groups = suggestNext(current, sug.key, sug.sevenths);
  document.getElementById('sug-groups').innerHTML = sug.groups.map((g, gi) => `
    <section class="sug-group sug-${g.id}">
      <header><h3>${g.title}</h3><p>${g.hint}</p></header>
      <div class="sug-list">${g.items.map((it, i) => `
        <article class="sug-card ${it.best ? 'best' : ''}">
          <button class="sug-main" onclick="hearSuggestion(${gi},${i})" aria-label="Escuchar ${current} y luego ${it.name}">
            <span class="sug-name">${it.name}<small>${it.degree}</small></span>
            ${it.best ? '<span class="badge badge-accent">Muy habitual</span>' : ''}
            <span class="sug-why">${it.why}</span>
            ${it.goesTo ? `<span class="sug-goes">y después <b>${it.goesTo}</b></span>` : ''}
          </button>
          <div class="sug-actions">
            <span class="sug-listen">${icon('play')} Toca la tarjeta para oírlo</span>
            <button class="btn btn-small" onclick="takeSuggestion(${gi},${i})">${icon('plus')} ${it.newKey ? `Ir a ${keyLabel(it.newKey)}` : 'Añadir'}</button>
          </div>
        </article>`).join('')}</div>
    </section>`).join('');
}

// Se oye el cambio completo: acorde actual → propuesto (→ su destino)
function hearSuggestion(gi, i) {
  const it = sug.groups[gi].items[i];
  playChords([sugCurrent(), it.name, it.goesTo].filter(Boolean), { secondsEach: 1 });
}

function takeSuggestion(gi, i) {
  const it = sug.groups[gi].items[i];
  sug.path.push(it.name);
  if (it.newKey) sug.key = it.newKey;
  renderSuggester();
  playChord(it.name);
}

function cutSugPath(i) {
  if (i < sug.path.length - 1 && !confirm('¿Volver a este acorde? Se quitarán los que van detrás.')) return;
  sug.path = sug.path.slice(0, i + 1);
  renderSuggester();
  playChord(sugCurrent());
}

function undoSugPath() {
  if (sug.path.length > 1) sug.path.pop();
  renderSuggester();
}

function playSugPath() {
  if (wasPlaying('path')) return;
  const chips = document.querySelectorAll('#sug-path .path-chord');
  const clear = () => chips.forEach(c => c.classList.remove('playing'));
  playChords(sug.path, { id: 'path', onStep: i => { clear(); chips[i].classList.add('playing'); }, onEnd: clear });
}

// ── Enviar acordes a una canción ──────────────────────────

let sendChords = null;

function openSendToSong(chords, key) {
  if (!chords.length) { toast('Añade antes algún acorde', 'info'); return; }
  sendChords = { chords, key };
  document.getElementById('send-body').innerHTML = `
    <h2>Guardar en una canción</h2>
    <p class="send-chords">${chords.map(escHtml).join(' ')}</p>
    <label>Canción<select id="send-song"><option value="">Canción nueva</option>${state.songs.map(s => `<option value="${s.id}">${escHtml(s.title || 'Sin título')}</option>`).join('')}</select></label>
    <label>Como<select id="send-type">${Object.entries(SECTION_TYPES).map(([t, l]) => `<option value="${t}" ${t === 'verso' ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <div class="row"><button class="btn btn-accent" onclick="confirmSendToSong()">Guardar y abrir</button></div>`;
  document.getElementById('send-modal').showModal();
}

function confirmSendToSong() {
  const id = document.getElementById('send-song').value;
  const section = { type: document.getElementById('send-type').value, blocks: [{ type: 'chords', content: sendChords.chords.join(' ') }] };
  let target = state.songs.find(s => s.id === id);
  if (target) target.sections.push(normalizeSong({ sections: [section] }).sections[0]);
  else state.songs.unshift(target = normalizeSong({ id: newId(), key: sendChords.key, sections: [section] }));
  target.updatedAt = new Date().toISOString();
  document.getElementById('send-modal').close();
  if (saveSongs()) navigate(`songs/${target.id}`);
}

// ── Selector de acordes (canciones, tablaturas y progresiones) ──

let picker = null; // { title, key, getCurrent, getText, onPick, onUndo, closeOnPick }

function openChordPicker(options) {
  picker = { key: song?.key || 'C', root: 'C', quality: '', ...options };
  renderChordPicker();
  document.getElementById('picker-modal').showModal();
}

function renderChordPicker() {
  const { key, getCurrent, getText, onUndo } = picker;
  const current = getCurrent?.();
  const button = (name, sub='') => `<button class="pick" data-chord="${escHtml(name)}" onclick="pickChord(this.dataset.chord)"><b>${escHtml(name)}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
  const groups = current ? suggestNext(current, key) : [];
  const group = id => groups.find(g => g.id === id)?.items || [];
  const row = (title, html) => html ? `<h4>${title}</h4><div class="picks">${html}</div>` : '';
  document.getElementById('picker-body').innerHTML = `
    <h2>${escHtml(picker.title)}</h2>
    ${getText ? `<div class="picker-text"><span>${escHtml(getText()) || 'Toca un acorde para añadirlo'}</span>${onUndo ? `<button class="icon-btn" onclick="picker.onUndo();renderChordPicker()" aria-label="Quitar el último">${icon('undo')}</button>` : ''}</div>` : ''}
    ${row(`Después de ${escHtml(current || '')} suele ir`, group('inside').slice(0, 4).map(i => button(i.name, i.degree)).join(''))}
    ${row(`En ${keyLabel(key)}`, getDiatonicChords(key).map(c => button(c, analyzeChord(c, key).degree)).join(''))}
    ${row('Fuera de la escala', [...group('borrowed').slice(0, 4), ...group('passing').slice(0, 3)].map(i => button(i.name, i.goesTo ? `→ ${i.goesTo}` : i.degree)).join(''))}
    <h4>Cualquier otro</h4>
    <div class="row"><select aria-label="Nota" onchange="picker.root=this.value">${rootOptions(picker.root)}</select>
      <select aria-label="Tipo" onchange="picker.quality=this.value">${qualityOptions(picker.quality)}</select>
      <button class="btn btn-accent" onclick="pickChord(picker.root+picker.quality)">${icon('plus')} Añadir</button></div>`;
}

function pickChord(name) {
  const { closeOnPick } = picker;
  playChord(name);
  picker.onPick(name);
  if (closeOnPick) document.getElementById('picker-modal').close();
  else renderChordPicker();
}

// ── Página "Progresiones" ─────────────────────────────────

const PROGRESSIONS = [
  ['Populares', [['Am F C G','Am'],['C G Am F','C'],['G D Em C','G'],['D A Bm G','D'],['E A D A','A'],['A E F#m D','A'],['Dm Bb F C','Dm'],['C Am F G','C'],['Ab Eb Fm Db','Ab']]],
  ['Con tensiones', [['Am9 Fmaj7 Cmaj9 G13','C'],['Dm9 G13 Cmaj9 Am9','C'],['Em9 A13 Dmaj9 Bm9','D'],['Fmaj9 Em7 Dm9 G13','C'],['Cmaj9 Am9 Dm9 G7sus4','C'],['D9 Gmaj9 A13 Bm9','D']]],
  ['Jazz', [['Dm7 G7 Cmaj7','C'],['Cmaj7 Am7 Dm7 G7','C'],['Am7 D7 Gmaj7','G'],['Fm7 Bb7 Ebmaj7 Abmaj7','Eb'],['Bm7b5 E7 Am7 D7','Am'],['Am7b5 D7 Gm7 C7','Gm']]],
  ['Flamencas', [['Am G F E','Am'],['Dm Am Bb C','Dm'],['Dm Gm Am E','Am'],['Am G F E7','Am'],['E F G Am','Am']]],
  ['Blues y rock', [['A7 D7 A7 E7','A'],['Em G D A','Em'],['C Bb F C','C'],['Am C D F','Am']]],
];

function initProgressions() {
  document.getElementById('prog-key').innerHTML = keyOptionsHtml('Am');
  document.getElementById('prog-refs').innerHTML = PROGRESSIONS.map(([title, list]) =>
    `<h4>${title}</h4><div class="picks">${list.map(([p, k]) => `<button class="chip" onclick="loadProgression('${p}','${k}')">${p.split(' ').join(' – ')}</button>`).join('')}</div>`).join('');
  parseProg('');
}

function parseProg(val) {
  stopPlayback();
  const key = document.getElementById('prog-key').value;
  document.getElementById('prog-visual').innerHTML = splitChords(val).map(c => {
    const a = analyzeChord(c, key), frets = getVoicings(c)[0];
    const status = !a ? 'no reconocido' : a.status;
    return `<button class="strip-chord prog-chord ${a ? '' : 'unknown'}" data-chord="${escHtml(c)}" onclick="openChordModal(this.dataset.chord)">
      <b>${escHtml(c)}</b>${frets ? chordSvg(frets, { width: 74 }) : ''}<small>${a ? a.degree : '?'}</small>
      <small class="${status === 'diatónico' || status === 'menor armónica' ? 'in-key' : 'out-key'}">${status}</small></button>`;
  }).join('') || '<p class="muted">Escribe acordes, elige una progresión de ejemplo o pulsa “Acorde” para ver sugerencias.</p>';
}

function playProgression() {
  if (wasPlaying('progression')) return;
  const chords = splitChords(document.getElementById('prog-input').value);
  const chips = document.querySelectorAll('.prog-chord');
  const clear = () => chips.forEach(c => c.classList.remove('playing'));
  playChords(chords, { id: 'progression', onStep: i => { clear(); chips[i].classList.add('playing'); }, onEnd: clear });
}

function transposeProgression(dir) {
  const input = document.getElementById('prog-input'), key = document.getElementById('prog-key');
  if (!input.value.trim()) return;
  transposeField(input, 'value', dir);
  transposeField(key, 'value', dir, transposeKey);
  parseProg(input.value);
}

function setProgression(text) {
  document.getElementById('prog-input').value = text;
  parseProg(text);
}

function loadProgression(prog, key) {
  if (key) document.getElementById('prog-key').value = key;
  setProgression(prog);
  playProgression();
}

function pickForProgression() {
  const input = document.getElementById('prog-input');
  openChordPicker({
    title: 'Añadir a la progresión', key: document.getElementById('prog-key').value,
    getCurrent: () => splitChords(input.value).filter(parseChord).at(-1),
    getText: () => input.value,
    onPick: name => setProgression(`${input.value.trim()} ${name}`.trim()),
    onUndo: () => setProgression(input.value.trim().replace(/\s*\S+$/, '')),
  });
}
