// Canciones: lista, editor por secciones y modo guía

const SECTION_TYPES = { intro:'Intro', verso:'Verso', preestribillo:'Pre-estribillo', estribillo:'Estribillo', riff:'Riff', puente:'Puente', solo:'Solo', outro:'Outro' };
const STATUS_LABELS = { idea:'Idea', progreso:'En progreso', finalizada:'Finalizada' };
const BLOCK_TYPES = { chords:['Acordes','chords'], tab:['Tablatura','tab'], lyrics:['Letra','lyrics'], notes:['Nota','note'] };

// Plantillas de versiones anteriores: si siguen intactas, equivalen a vacío
const OLD_TEMPLATES = [
  'Verso 1:\n\n\nEstribillo:\n\n\nVerso 2:\n\n\nOutro:',
  ['e','B','G','D','A','E'].map(s => `${s}|----------------|----------------|`).join('\n'),
  '| Am  | F   | C   | G   |\n| Am  | F   | C   | G   |\n| F   | C   | G   | Am  |',
];

// Deja cualquier canción (antigua o importada) en el formato actual
function normalizeSong(raw) {
  const text = v => typeof v === 'string' ? v : '';
  const num = (v, min, max, def) => Number.isFinite(+v) && v !== '' && v !== null ? Math.max(min, Math.min(max, Math.round(+v))) : def;
  const sheet = v => OLD_TEMPLATES.includes(text(v).trim()) ? '' : text(v);
  const block = b => {
    if (b?.type === 'tab' && Array.isArray(b.bars)) {
      const steps = b.steps === 16 ? 16 : 8;
      return { type: 'tab', steps, bars: b.bars.map(bar => newTabBar(steps).map((row, s) => row.map((_, c) => text(bar?.[s]?.[c]).slice(0, 4)))) };
    }
    return b && b.type in BLOCK_TYPES ? { type: b.type, content: text(b.content) } : null;
  };
  const key = /^[A-G][#b]?m?$/.test(raw.key) ? raw.key : 'Am';
  return {
    id: cleanId(raw.id),
    title: text(raw.title), key: makeKey(notePc(key), isMinorKey(key)),
    bpm: num(raw.bpm, 30, 300, 120), meter: METERS[raw.meter] ? raw.meter : '4/4',
    capo: num(raw.capo, 0, 12, 0), tuning: TUNINGS[raw.tuning] ? raw.tuning : 'standard',
    status: STATUS_LABELS[raw.status] ? raw.status : 'idea', notes: text(raw.notes),
    sections: (Array.isArray(raw.sections) ? raw.sections : []).map(s => ({
      type: SECTION_TYPES[s?.type] ? s.type : 'verso', name: text(s?.name), repeat: num(s?.repeat, 1, 99, 1), bars: num(s?.bars, 0, 999, 0),
      blocks: Array.isArray(s?.blocks) ? s.blocks.map(block).filter(Boolean) : [
        ...(text(s?.chords).trim() ? [{ type: 'chords', content: s.chords }] : []),
        ...(text(s?.notes).trim() ? [{ type: 'notes', content: s.notes }] : []),
      ],
    })),
    lyrics: sheet(raw.lyrics), tab: sheet(raw.tab), chordChart: sheet(raw.chordChart),
    createdAt: text(raw.createdAt) || new Date().toISOString(), updatedAt: text(raw.updatedAt) || text(raw.createdAt) || new Date().toISOString(),
  };
}

let song = null;          // copia de trabajo de la canción abierta
let songSnapshot = '';    // su contenido en el último guardado
let songTimer = null;
let transposeOffset = 0;

// ── Lista ─────────────────────────────────────────────────

const sectionLabel = s => s.name || SECTION_TYPES[s.type];
const songChords = s => [...new Set(s.sections.flatMap(sec => sec.blocks.flatMap(b =>
  b.type === 'chords' ? splitChords(b.content) : b.type === 'lyrics' ? [...b.content.matchAll(/\[([^\]\n]+)\]/g)].map(m => m[1]) : [])))].filter(parseChord);

function renderSongsGrid() {
  const query = document.getElementById('songs-search').value.trim().toLowerCase();
  const status = document.getElementById('songs-filter-status').value;
  const songs = state.songs.filter(s => (!query || s.title.toLowerCase().includes(query)) && (!status || s.status === status));
  const grid = document.getElementById('songs-grid');
  if (!state.songs.length) {
    grid.innerHTML = `<div class="empty"><h3>Aún no tienes canciones</h3>
      <p>Crea una y ve apuntando los acordes, la tablatura y la letra de cada parte. Después tendrás una guía para tocarla.</p>
      <button class="btn btn-accent" onclick="openNewSong()">${icon('plus')} Crear la primera</button></div>`;
    return;
  }
  grid.innerHTML = songs.map(s => `
    <article class="song-card">
      <button class="song-card-main" onclick="navigate('songs/${s.id}')">
        <span class="song-card-title">${escHtml(s.title || 'Sin título')}</span>
        <span class="song-card-info">${keyLabel(s.key)} · ${s.bpm} BPM${s.capo ? ` · Cejilla ${s.capo}` : ''}</span>
        <span class="song-map">${s.sections.map(sec => `<i class="sec-${sec.type}" title="${escHtml(sectionLabel(sec))}"></i>`).join('')}</span>
        <span class="badge status-${s.status}">${STATUS_LABELS[s.status]}</span>
      </button>
      <div class="song-card-actions">
        <button class="btn btn-small" onclick="navigate('songs/${s.id}/guia')">${icon('book')} Guía</button>
        <button class="icon-btn" onclick="deleteSong('${s.id}')" aria-label="Eliminar ${escHtml(s.title || 'canción')}">${icon('trash')}</button>
      </div>
    </article>`).join('') || '<div class="empty">Ninguna canción coincide con la búsqueda.</div>';
}

function openNewSong() {
  // No entra en la lista hasta que se escribe algo
  song = normalizeSong({
    id: newId(), sections: [
      { type: 'intro', blocks: [{ type: 'chords', content: '' }] },
      { type: 'verso', blocks: [{ type: 'chords', content: '' }] },
      { type: 'estribillo', blocks: [{ type: 'chords', content: '' }] },
    ],
  });
  songSnapshot = JSON.stringify(song);
  navigate(`songs/${song.id}`);
  document.getElementById('song-title').focus();
}

function deleteSong(id) {
  const target = state.songs.find(s => s.id === id);
  if (!confirm(`¿Eliminar “${target.title || 'Sin título'}”? No se puede deshacer.`)) return;
  state.songs = state.songs.filter(s => s.id !== id);
  saveSongs();
  renderSongsGrid();
  toast('Canción eliminada');
}

function saveSongs() {
  updateRecorderSongList();
  return saveJson('guitaros_songs', state.songs);
}

// ── Guardado automático ───────────────────────────────────

function songChanged() {
  document.getElementById('song-saved').textContent = 'Guardando…';
  clearTimeout(songTimer);
  songTimer = setTimeout(persistSong, 600);
}

function persistSong() {
  clearTimeout(songTimer);
  if (!song) return;
  const snapshot = JSON.stringify(song);
  const label = document.getElementById('song-saved');
  if (snapshot !== songSnapshot) {
    song.updatedAt = new Date().toISOString();
    const copy = structuredClone(song);
    const i = state.songs.findIndex(s => s.id === song.id);
    if (i >= 0) state.songs[i] = copy; else state.songs.unshift(copy);
    if (!saveSongs()) { if (label) label.textContent = 'Sin guardar'; return; }
    songSnapshot = JSON.stringify(song);
  }
  if (label) label.textContent = state.songs.some(s => s.id === song.id) ? 'Guardado' : '';
}
window.addEventListener('pagehide', persistSong);
document.addEventListener('visibilitychange', () => { if (document.hidden) persistSong(); });

// ── Abrir y cerrar (lo llama el enrutador) ────────────────

function showSong(id, mode) {
  if (song?.id !== id) {
    const found = state.songs.find(s => s.id === id);
    if (!found) { navigate('songs'); return; }
    song = structuredClone(found);
    songSnapshot = JSON.stringify(song);
    transposeOffset = 0;
  } else persistSong();
  tabSel = null;
  stopPlayback();
  stopAutoscroll();
  document.getElementById('songs-list-view').hidden = true;
  document.getElementById('song-view').hidden = false;
  if (mode === 'guia') renderGuide(); else renderEditor();
}

function hideSong() {
  persistSong();
  stopAutoscroll();
  song = null;
  tabSel = null;
  document.getElementById('song-view').hidden = true;
  document.getElementById('songs-list-view').hidden = false;
  renderSongsGrid();
}

const songToolbar = mode => `
  <div class="editor-topbar">
    <button class="icon-btn" onclick="navigate('songs')" aria-label="Volver a canciones">${icon('back')}</button>
    ${mode === 'edit' ? `<input id="song-title" class="song-title-input" value="${escHtml(song.title)}" placeholder="Nombre de la canción" aria-label="Nombre de la canción" oninput="song.title=this.value;songChanged()">`
      : `<h2 class="guide-title">${escHtml(song.title || 'Sin título')}</h2>`}
    <span id="song-saved" class="saved" role="status"></span>
    <div class="segmented">
      <button class="${mode === 'edit' ? 'active' : ''}" onclick="navigate('songs/${song.id}')">${icon('edit')} Editar</button>
      <button class="${mode === 'guide' ? 'active' : ''}" onclick="navigate('songs/${song.id}/guia')">${icon('book')} Guía</button>
    </div>
  </div>`;

// ── Editor ────────────────────────────────────────────────

function renderEditor() {
  const option = (value, label, selected) => `<option value="${value}" ${value === selected ? 'selected' : ''}>${label}</option>`;
  document.getElementById('song-view').innerHTML = `
    ${songToolbar('edit')}
    <div class="song-meta">
      <label>Tonalidad<select onchange="song.key=this.value;songChanged();renderSongSide()">${keyOptionsHtml(song.key)}</select></label>
      <label>BPM<input type="number" min="30" max="300" value="${song.bpm}" onchange="this.value=song.bpm=Math.max(30,Math.min(300,+this.value||120));songChanged()"></label>
      <label>Compás<select onchange="song.meter=this.value;songChanged()">${Object.keys(METERS).map(m => option(m, m, song.meter)).join('')}</select></label>
      <label>Cejilla<select onchange="song.capo=+this.value;songChanged()">${Array.from({ length: 13 }, (_, i) => `<option value="${i}" ${i === song.capo ? 'selected' : ''}>${i || 'Sin cejilla'}</option>`).join('')}</select></label>
      <label>Afinación<select onchange="song.tuning=this.value;songChanged()">${tuningOptionsHtml(song.tuning)}</select></label>
      <label>Estado<select onchange="song.status=this.value;songChanged()">${Object.entries(STATUS_LABELS).map(([v, l]) => option(v, l, song.status)).join('')}</select></label>
    </div>
    <div class="song-layout">
      <div>
        <div id="sections"></div>
        <div class="add-section"><span>Añadir parte</span>${Object.entries(SECTION_TYPES).map(([t, l]) =>
          `<button class="chip sec-${t}" onclick="addSection('${t}')">${icon('plus')} ${l}</button>`).join('')}</div>
      </div>
      <aside id="song-side"></aside>
    </div>`;
  renderSections();
  renderSongSide();
}

function renderSections() {
  document.getElementById('sections').innerHTML = song.sections.map((sec, si) => `
    <section class="section sec-${sec.type}" id="section-${si}">
      <header class="section-head">
        <select class="section-type" aria-label="Tipo de parte" onchange="song.sections[${si}].type=this.value;songChanged();renderSections()">
          ${Object.entries(SECTION_TYPES).map(([t, l]) => `<option value="${t}" ${t === sec.type ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <input class="section-name" value="${escHtml(sec.name)}" placeholder="Nombre (opcional)" aria-label="Nombre de la parte" oninput="song.sections[${si}].name=this.value;songChanged()">
        <label class="mini-field">Compases<input type="number" min="0" max="999" value="${sec.bars || ''}" placeholder="–" onchange="song.sections[${si}].bars=Math.max(0,+this.value||0);songChanged()"></label>
        <label class="mini-field">Veces<input type="number" min="1" max="99" value="${sec.repeat}" onchange="this.value=song.sections[${si}].repeat=Math.max(1,+this.value||1);songChanged()"></label>
        <div class="section-tools">
          <button class="icon-btn" onclick="moveSection(${si},-1)" ${si === 0 ? 'disabled' : ''} aria-label="Subir parte">${icon('up')}</button>
          <button class="icon-btn" onclick="moveSection(${si},1)" ${si === song.sections.length - 1 ? 'disabled' : ''} aria-label="Bajar parte">${icon('down')}</button>
          <button class="icon-btn" onclick="duplicateSection(${si})" aria-label="Duplicar parte">${icon('copy')}</button>
          <button class="icon-btn" onclick="removeSection(${si})" aria-label="Eliminar parte">${icon('trash')}</button>
        </div>
      </header>
      ${sec.blocks.map((_, bi) => `<div class="block" id="block-${si}-${bi}">${blockHtml(si, bi)}</div>`).join('')}
      <div class="add-block">${Object.entries(BLOCK_TYPES).map(([t, [label, ic]]) =>
        `<button class="btn btn-small" onclick="addBlock(${si},'${t}')">${icon(ic)} ${label}</button>`).join('')}</div>
    </section>`).join('') || '<div class="empty">Esta canción no tiene partes todavía. Añade la primera aquí abajo.</div>';
  document.querySelectorAll('#sections textarea').forEach(autosize);
}

function blockHtml(si, bi) {
  const block = song.sections[si].blocks[bi], [label, ic] = BLOCK_TYPES[block.type];
  const isGrid = block.type === 'tab' && block.bars;
  const tool = (ic2, action, title, text='') => `<button class="${text ? 'btn btn-small' : 'icon-btn'}" onclick="${action}" aria-label="${title}" title="${title}">${icon(ic2)}${text ? ` ${text}` : ''}</button>`;
  const head = `<div class="block-head"><span>${icon(ic)} ${label}</span>
    ${block.type === 'chords' || block.type === 'tab' ? tool('play', `playBlock(${si},${bi})`, 'Escuchar') : ''}
    ${bi > 0 ? tool('up', `moveBlock(${si},${bi})`, 'Subir bloque') : ''}
    ${tool('close', `removeBlock(${si},${bi})`, 'Quitar bloque')}</div>`;
  const area = (cls, placeholder) => `<textarea class="${cls}" placeholder="${placeholder}" aria-label="${label}" oninput="setBlockText(${si},${bi},this.value);autosize(this)">${escHtml(block.content)}</textarea>`;
  if (block.type === 'chords') return `${head}
    <div class="chord-line"><input value="${escHtml(block.content)}" placeholder="Am F C G" aria-label="Acordes" oninput="setBlockText(${si},${bi},this.value);renderChordStrip(${si},${bi})">
      <button class="btn btn-small" onclick="pickForBlock(${si},${bi})">${icon('plus')} Acorde</button></div>
    <div class="chord-strip" id="strip-${si}-${bi}">${chordStripHtml(block.content)}</div>`;
  if (block.type === 'lyrics') return `${head}${area('lyrics-text', 'Escribe la letra. Pon los acordes entre corchetes: [Am]Cuando llega la [F]noche…')}`;
  if (block.type === 'notes') return `${head}${area('notes-text', 'Dinámica, efectos, púa o dedos, a qué se parece…')}`;
  if (!isGrid) return `${head}${area('tab-text', 'Pega o escribe aquí la tablatura')}`;
  return `${head}${tabGridHtml(block, si, bi)}
    <div class="row tab-tools">
      ${tool('plus', `changeTabBars(${si},${bi},1)`, 'Añadir compás', 'Compás')}
      ${block.bars.length > 1 ? tool('minus', `changeTabBars(${si},${bi},-1)`, 'Quitar el último compás', 'Compás') : ''}
      <label class="inline">Detalle<select onchange="setTabSteps(${si},${bi},+this.value)"><option value="8" ${block.steps === 8 ? 'selected' : ''}>Corcheas</option><option value="16" ${block.steps === 16 ? 'selected' : ''}>Semicorcheas</option></select></label>
      ${tool('note', `tabAsText(${si},${bi})`, 'Pasar a texto para pegar una tablatura', 'Escribir como texto')}
    </div>`;
}

function renderBlock(si, bi) {
  const el = document.getElementById(`block-${si}-${bi}`);
  if (!el) return;
  const scroll = el.querySelector('.tab-bars')?.scrollLeft;
  el.innerHTML = blockHtml(si, bi);
  if (scroll) el.querySelector('.tab-bars').scrollLeft = scroll;
  el.querySelectorAll('textarea').forEach(autosize);
}

const chordStripHtml = text => splitChords(text).map(c => {
  const frets = getVoicings(c)[0];
  return `<button class="strip-chord ${frets ? '' : 'unknown'}" data-chord="${escHtml(c)}" onclick="openChordModal(this.dataset.chord)"><b>${escHtml(c)}</b>${frets ? chordSvg(frets, { width: 62 }) : '<small>no reconocido</small>'}</button>`;
}).join('');

function renderChordStrip(si, bi) {
  document.getElementById(`strip-${si}-${bi}`).innerHTML = chordStripHtml(song.sections[si].blocks[bi].content);
}

function setBlockText(si, bi, value) {
  song.sections[si].blocks[bi].content = value;
  songChanged();
  clearTimeout(setBlockText.timer);
  setBlockText.timer = setTimeout(() => song && renderSongSide(), 500);
}

function autosize(el) {
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + 2}px`;
}

function structureChanged() {
  tabSel = null;
  songChanged();
  renderSections();
  renderSongSide();
}

function addSection(type) {
  song.sections.push({ type, name: '', repeat: 1, bars: 0, blocks: [type === 'riff' || type === 'solo' ? newTabBlock() : { type: 'chords', content: '' }] });
  structureChanged();
  document.getElementById(`section-${song.sections.length - 1}`).scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function moveSection(si, delta) {
  const [sec] = song.sections.splice(si, 1);
  song.sections.splice(si + delta, 0, sec);
  structureChanged();
}

function duplicateSection(si) {
  song.sections.splice(si + 1, 0, structuredClone(song.sections[si]));
  structureChanged();
}

const blockIsEmpty = b => b.bars ? !b.bars.flat(2).some(Boolean) : !b.content.trim();

function removeSection(si) {
  const sec = song.sections[si];
  if (!sec.blocks.every(blockIsEmpty) && !confirm(`¿Eliminar “${sectionLabel(sec)}” con todo su contenido?`)) return;
  song.sections.splice(si, 1);
  structureChanged();
}

function addBlock(si, type) {
  const { blocks } = song.sections[si];
  blocks.push(type === 'tab' ? newTabBlock() : { type, content: '' });
  structureChanged();
  const el = document.getElementById(`block-${si}-${blocks.length - 1}`);
  if (type === 'tab') {
    tabSel = { si, bi: blocks.length - 1, b: 0, s: 5, c: 0 };
    renderBlock(si, blocks.length - 1);
  } else el.querySelector('input,textarea').focus();
}

function moveBlock(si, bi) {
  const { blocks } = song.sections[si];
  [blocks[bi - 1], blocks[bi]] = [blocks[bi], blocks[bi - 1]];
  structureChanged();
}

function removeBlock(si, bi) {
  const { blocks } = song.sections[si];
  if (!blockIsEmpty(blocks[bi]) && !confirm('¿Quitar este bloque y su contenido?')) return;
  blocks.splice(bi, 1);
  structureChanged();
}

function changeTabBars(si, bi, delta) {
  const block = song.sections[si].blocks[bi];
  if (delta > 0) block.bars.push(newTabBar(block.steps));
  else {
    if (block.bars.at(-1).flat().some(Boolean) && !confirm('El último compás tiene notas. ¿Quitarlo?')) return;
    block.bars.pop();
  }
  tabSel = null;
  songChanged();
  renderBlock(si, bi);
}

function setTabSteps(si, bi, steps) {
  const block = song.sections[si].blocks[bi];
  if (steps === block.steps) return;
  const losesNotes = steps < block.steps && block.bars.some(bar => bar.some(row => row.some((cell, c) => cell && c % 2)));
  if (losesNotes && !confirm('Se perderán las notas que caen entre corcheas. ¿Continuar?')) { renderBlock(si, bi); return; }
  block.bars = block.bars.map(bar => newTabBar(steps).map((row, s) => row.map((_, c) =>
    steps > block.steps ? (c % 2 ? '' : bar[s][c / 2]) : bar[s][c * 2])));
  block.steps = steps;
  tabSel = null;
  songChanged();
  renderBlock(si, bi);
}

function tabAsText(si, bi) {
  const block = song.sections[si].blocks[bi];
  if (!blockIsEmpty(block) && !confirm('Pasará a texto libre y ya no se podrá editar en cuadrícula. ¿Continuar?')) return;
  song.sections[si].blocks[bi] = { type: 'tab', content: blockIsEmpty(block) ? '' : tabToText(block) };
  structureChanged();
  document.querySelector(`#block-${si}-${bi} textarea`).focus();
}

const barSeconds = () => 60 / song.bpm * parseInt(song.meter);

function playBlock(si, bi) {
  const id = `block-${si}-${bi}`;
  if (wasPlaying(id)) return;
  stopMetronome();
  const block = song.sections[si].blocks[bi];
  if (block.type === 'chords') {
    // Con barras, cada tramo es un compás; sin ellas, un compás por acorde
    const bars = block.content.includes('|') ? block.content.split('|').map(splitChords).filter(b => b.length) : splitChords(block.content).map(c => [c]);
    const chips = document.querySelectorAll(`#strip-${si}-${bi} .strip-chord`);
    const clear = () => chips.forEach(c => c.classList.remove('playing'));
    let n = 0;
    playSequence(bars.flatMap((bar, b) => bar.map((c, k) => {
      const index = n++, length = barSeconds() / bar.length;
      return { time: b * barSeconds() + k * length, duration: Math.min(3, length * 1.05), strum: 0.025,
        midis: chordMidis(c).map(m => m + song.capo), onPlay: () => { clear(); chips[index]?.classList.add('playing'); } };
    })), { id, onEnd: clear });
  } else {
    playSequence(block.bars ? tabGridEvents(block, songOpenMidis(), barSeconds()) : tabTextEvents(block.content, songOpenMidis(), barSeconds()), { id });
  }
  if (!playback) toast('Este bloque aún no tiene notas que tocar', 'info');
}

// Último acorde antes de este bloque, para sugerir el siguiente
function lastChordBefore(si, bi) {
  for (let s = si; s >= 0; s--) {
    for (let b = s === si ? bi : song.sections[s].blocks.length - 1; b >= 0; b--) {
      const block = song.sections[s].blocks[b];
      const last = block.type === 'chords' && splitChords(block.content).filter(parseChord).at(-1);
      if (last) return last;
    }
  }
  return null;
}

function pickForBlock(si, bi) {
  openChordPicker({
    title: `Acordes de ${sectionLabel(song.sections[si])}`, key: song.key, getCurrent: () => lastChordBefore(si, bi),
    getText: () => song.sections[si].blocks[bi].content,
    onPick: name => {
      const block = song.sections[si].blocks[bi];
      block.content = `${block.content.trimEnd()} ${name}`.trimStart();
      songChanged();
      renderBlock(si, bi);
      renderSongSide();
    },
    onUndo: () => {
      const block = song.sections[si].blocks[bi];
      block.content = block.content.trimEnd().replace(/\s*\S+$/, '');
      songChanged();
      renderBlock(si, bi);
      renderSongSide();
    },
  });
}

// ── Panel lateral ─────────────────────────────────────────

const songMetroLabel = () => `${song.bpm} BPM`;
const toggleSongMetronome = () => metro.active ? stopMetronome() : startMetronome({ bpm: song.bpm, meter: song.meter });

function renderSongSide() {
  const side = document.getElementById('song-side');
  if (!side) return;
  const chords = songChords(song), recs = state.recordings.filter(r => r.songId === song.id);
  const hasSheets = song.lyrics || song.tab || song.chordChart;
  const openDetails = side.querySelector('details')?.open;
  side.innerHTML = `
    <div class="card"><h3>Practicar</h3>
      <div class="row"><button class="btn" data-metro-label="${songMetroLabel()}" onclick="toggleSongMetronome()"></button>
      <button class="btn" onclick="recordForSong()">${icon('mic')} Grabar idea</button></div>
      ${recs.map(recordingHtml).join('')}
    </div>
    <div class="card"><h3>Acordes de la canción</h3>
      ${chords.length ? `<div class="pills">${chords.map(chordPill).join('')}</div>` : '<p class="muted">Aparecerán aquí según los añadas.</p>'}
      <div class="transpose"><span>Transponer</span><div class="stepper"><button onclick="transposeSong(-1)" aria-label="Bajar un semitono">−</button><output>${transposeOffset > 0 ? '+' : ''}${transposeOffset}</output><button onclick="transposeSong(1)" aria-label="Subir un semitono">+</button></div>
      ${transposeOffset ? '<button class="link" onclick="transposeSong(-transposeOffset)">Volver al original</button>' : ''}</div>
    </div>
    <div class="card"><h3>Notas generales</h3>
      <textarea class="notes-text" placeholder="Referencias, sonido, ideas…" aria-label="Notas generales" oninput="song.notes=this.value;songChanged();autosize(this)">${escHtml(song.notes)}</textarea>
    </div>
    ${hasSheets ? `<details class="card" ${openDetails ? 'open' : ''}><summary>Hojas de la versión anterior</summary>
      <p class="muted">Lo que tenías escrito para toda la canción. Puedes repartirlo entre las partes.</p>
      ${[['lyrics','Letra','lyrics-text'],['tab','Tablatura','tab-text'],['chordChart','Cifrado','tab-text']].filter(([f]) => song[f]).map(([f, l, cls]) =>
        `<label>${l}</label><textarea class="${cls}" oninput="song.${f}=this.value;songChanged()" rows="8">${escHtml(song[f])}</textarea>`).join('')}</details>` : ''}`;
  side.querySelectorAll('.notes-text').forEach(autosize);
  renderMetroState();
}

function transposeSong(dir) {
  if (!dir) return;
  transposeOffset += dir;
  let hasTab = !!song.tab;
  song.sections.flatMap(s => s.blocks).forEach(b => {
    if (b.type === 'chords') transposeField(b, 'content', dir);
    if (b.type === 'lyrics') transposeField(b, 'content', dir, transposeBracketed);
    if (b.type === 'tab' && !blockIsEmpty(b)) hasTab = true;
  });
  if (song.chordChart) song.chordChart = transposeText(song.chordChart, dir);
  transposeField(song, 'key', dir, transposeKey);
  if (hasTab && Math.abs(transposeOffset) === 1) toast('Las tablaturas no se transponen: revísalas a mano', 'warning');
  songChanged();
  renderEditor();
}

function recordForSong() {
  const { id } = song;
  persistSong();
  navigate('recorder');
  document.getElementById('rec-song-assoc').value = id;
}

// ── Guía para tocar ───────────────────────────────────────

const guide = { size: loadJson('guitaros_guide', {}).size || 16, diagrams: loadJson('guitaros_guide', {}).diagrams ?? true, speed: 0, frame: null, wakeLock: null };

// "[Am]Cuando llega" → acorde encima de su sílaba
const lyricsHtml = text => text.split('\n').map(line => {
  if (!line.trim()) return '<div class="lyric-gap"></div>';
  const parts = line.split(/\[([^\]]+)\]/);
  if (parts.length === 1) return `<div class="lyric-line">${escHtml(line)}</div>`;
  let out = parts[0] ? `<span class="lc">${escHtml(parts[0])}</span>` : '';
  for (let i = 1; i < parts.length; i += 2) out += `<span class="lc"><b>${escHtml(parts[i])}</b>${escHtml(parts[i + 1]) || '&nbsp;'}</span>`;
  return `<div class="lyric-line with-chords">${out}</div>`;
}).join('');

function guideBlockHtml(b) {
  if (blockIsEmpty(b)) return '';
  if (b.type === 'lyrics') return `<div class="g-lyrics">${lyricsHtml(b.content)}</div>`;
  if (b.type === 'notes') return `<p class="g-note">${escHtml(b.content)}</p>`;
  if (b.type === 'tab') return `<div class="tab-systems">${(b.bars ? tabToText(b).split('\n\n') : [b.content]).map(t => `<pre class="tab-pre">${escHtml(t)}</pre>`).join('')}</div>`;
  return b.content.includes('|') || !guide.diagrams
    ? `<div class="g-chords">${escHtml(b.content)}</div>${guide.diagrams ? `<div class="chord-strip">${chordStripHtml([...new Set(splitChords(b.content))].join(' '))}</div>` : ''}`
    : `<div class="chord-strip">${chordStripHtml(b.content)}</div>`;
}

function renderGuide() {
  const sections = song.sections.filter(s => !s.blocks.every(blockIsEmpty));
  const extras = [['Letra', song.lyrics, 'lyrics'], ['Tablatura', song.tab, 'tab'], ['Cifrado', song.chordChart, 'tab']].filter(([, t]) => t);
  document.getElementById('song-view').innerHTML = `
    ${songToolbar('guide')}
    <div class="guide-info">
      <span>${keyLabel(song.key)}</span><span>${song.bpm} BPM</span><span>${song.meter}</span>
      ${song.capo ? `<span>Cejilla en ${song.capo}</span>` : ''}${song.tuning !== 'standard' ? `<span>${TUNINGS[song.tuning].name}</span>` : ''}
    </div>
    <div class="guide-tools">
      <button class="btn" data-metro-label="${songMetroLabel()}" onclick="toggleSongMetronome()"></button>
      <div class="stepper" aria-label="Desplazamiento automático"><button onclick="setAutoscroll(-1)" aria-label="Más lento">−</button><output id="scroll-speed">Scroll</output><button onclick="setAutoscroll(1)" aria-label="Más rápido">+</button></div>
      <div class="stepper"><button onclick="setGuideSize(-2)" aria-label="Texto más pequeño">A−</button><button onclick="setGuideSize(2)" aria-label="Texto más grande">A+</button></div>
      <label class="check"><input type="checkbox" ${guide.diagrams ? 'checked' : ''} onchange="guide.diagrams=this.checked;saveGuidePrefs();renderGuide()"> Diagramas</label>
      <button class="btn" onclick="window.print()">${icon('print')} Imprimir</button>
    </div>
    <div class="guide" style="font-size:${guide.size}px">
      ${song.notes.trim() ? `<p class="g-note">${escHtml(song.notes)}</p>` : ''}
      ${sections.map(s => `<section class="g-section sec-${s.type}"><h3>${escHtml(sectionLabel(s))}${s.repeat > 1 ? ` <span>×${s.repeat}</span>` : ''}${s.bars ? ` <span>${s.bars} compases</span>` : ''}</h3>${s.blocks.map(guideBlockHtml).join('')}</section>`).join('')}
      ${extras.map(([l, t, type]) => `<section class="g-section"><h3>${l}</h3>${guideBlockHtml({ type, content: t })}</section>`).join('')}
      ${sections.length || extras.length ? '' : `<div class="empty"><h3>La guía está vacía</h3><p>Añade acordes, tablatura o letra a alguna parte y aparecerá aquí, lista para tocar.</p><button class="btn btn-accent" onclick="navigate('songs/${song.id}')">${icon('edit')} Editar la canción</button></div>`}
    </div>`;
  renderMetroState();
  requestWakeLock();
}

const saveGuidePrefs = () => saveJson('guitaros_guide', { size: guide.size, diagrams: guide.diagrams });

function setGuideSize(delta) {
  guide.size = Math.max(12, Math.min(30, guide.size + delta));
  saveGuidePrefs();
  document.querySelector('.guide').style.fontSize = `${guide.size}px`;
}

function setAutoscroll(delta) {
  guide.speed = Math.max(0, Math.min(9, guide.speed + delta));
  document.getElementById('scroll-speed').textContent = guide.speed ? `Scroll ${guide.speed}` : 'Scroll';
  cancelAnimationFrame(guide.frame);
  if (!guide.speed) return;
  const main = document.getElementById('main');
  let last = performance.now(), pos = main.scrollTop;
  const step = now => {
    // Si el usuario mueve la página a mano, se sigue desde ahí
    if (Math.abs(main.scrollTop - pos) > 2) pos = main.scrollTop;
    pos += guide.speed * 6 * (now - last) / 1000;
    last = now;
    main.scrollTop = pos;
    if (main.scrollTop + main.clientHeight >= main.scrollHeight - 1) { setAutoscroll(-9); return; }
    guide.frame = requestAnimationFrame(step);
  };
  guide.frame = requestAnimationFrame(step);
}

function stopAutoscroll() {
  cancelAnimationFrame(guide.frame);
  guide.speed = 0;
  const label = document.getElementById('scroll-speed');
  if (label) label.textContent = 'Scroll';
  guide.wakeLock?.release();
  guide.wakeLock = null;
}

// Que no se apague la pantalla mientras se toca
async function requestWakeLock() {
  if (guide.wakeLock && !guide.wakeLock.released) return;
  try {
    guide.wakeLock = await navigator.wakeLock?.request('screen');
    if (!document.querySelector('.guide')) stopAutoscroll();
  } catch (e) { /* no disponible */ }
}
