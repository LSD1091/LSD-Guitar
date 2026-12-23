// Tablaturas: cuadrícula editable, conversión a texto y reproducción

const TAB_NAMES = ['E','A','D','G','B','e'];

// bars[compás][cuerda (0 = 6ª)][paso] = '' | '7' | '7h' | 'x'
const newTabBar = steps => Array.from({ length: 6 }, () => Array(steps).fill(''));
const newTabBlock = () => ({ type: 'tab', steps: 8, bars: [newTabBar(8), newTabBar(8)] });

function tabToText({ bars }) {
  const systems = [];
  for (let i = 0; i < bars.length; i += 2) {
    const group = bars.slice(i, i + 2);
    const lines = TAB_NAMES.map((name, s) => `${name}|` + group.map(bar =>
      '-' + bar[s].map((cell, c) => cell.padEnd(Math.max(...bar.map(row => row[c].length)) + 1, '-')).join('')).join('|') + '|');
    systems.push(lines.reverse().join('\n'));
  }
  return systems.join('\n\n');
}

const cellMidi = (cell, open) => /^\d/.test(cell) ? open + parseInt(cell) : null;

function tabGridEvents({ bars, steps }, open, barSeconds) {
  const step = barSeconds / steps;
  return bars.flatMap((bar, b) => Array.from({ length: steps }, (_, c) => ({
    time: b * barSeconds + c * step, duration: Math.max(0.5, step * 1.8),
    midis: open.map((o, s) => cellMidi(bar[s][c], o)).filter(m => m !== null),
  }))).filter(e => e.midis.length);
}

// Texto libre: cada bloque de seis líneas; el tiempo sale de la posición dentro del compás
function tabTextEvents(text, open, barSeconds) {
  const isTab = line => /-/.test(line) && /^\s*[A-Ga-g]?[#b]?\s*[|:]?[-\d\s|hpbrxX/\\~().^*sStT]+$/.test(line);
  const events = [], group = [];
  let offset = 0;
  const flush = () => {
    if (group.length === 6) {
      // La primera línea es la 1ª cuerda
      const rows = group.map(l => l.replace(/^\s*[A-Ga-g]?[#b]?\s*[|:]?/, '')).reverse();
      const bars = rows.map(r => r.replace(/\|\s*$/, '').split('|'));
      bars[0].forEach((_, b) => {
        const width = Math.max(...bars.map(r => (r[b] || '').length), 1);
        const byCol = new Map();
        bars.forEach((r, s) => [...(r[b] || '').matchAll(/\d{1,2}/g)].forEach(m =>
          byCol.set(m.index, [...(byCol.get(m.index) || []), open[s] + parseInt(m[0])])));
        byCol.forEach((midis, col) => events.push({ time: offset + col / width * barSeconds, duration: 0.8, midis }));
        offset += barSeconds;
      });
    }
    group.length = 0;
  };
  [...text.split('\n'), ''].forEach(line => {
    if (!isTab(line)) { flush(); return; }
    group.push(line);
    if (group.length === 6) flush();
  });
  return events.sort((a, b) => a.time - b.time);
}

// ── Edición en cuadrícula ─────────────────────────────────

// Celda activa: { si, bi, b, s, c } (sección, bloque, compás, cuerda, paso)
let tabSel = null;
let tabTyped = 0; // instante de la última cifra, para poder escribir "12"

function tabGridHtml(block, si, bi) {
  const selected = tabSel && tabSel.si === si && tabSel.bi === bi;
  const bars = block.bars.map((bar, b) => `
    <div class="tab-bar" style="--steps:${block.steps}">
      ${[5,4,3,2,1,0].map(s => bar[s].map((cell, c) => {
        const on = selected && tabSel.b === b && tabSel.s === s && tabSel.c === c;
        return `<button class="tab-cell ${on ? 'on' : ''} ${cell ? 'full' : ''}" tabindex="-1" data-b="${b}" data-s="${s}" data-c="${c}" aria-label="Compás ${b + 1}, cuerda ${6 - s}, paso ${c + 1}">${escHtml(cell)}</button>`;
      }).join('')).join('')}
    </div>`).join('');
  return `<div class="tab-grid" data-si="${si}" data-bi="${bi}" onclick="onTabGridClick(event)">
      <div class="tab-names">${[...TAB_NAMES].reverse().map(n => `<span>${n}</span>`).join('')}</div>
      <div class="tab-bars">${bars}</div>
    </div>
    ${selected ? tabPadHtml() : ''}`;
}

function tabPadHtml() {
  const key = (label, action, title='') => `<button onclick="${action}" ${title ? `title="${title}" aria-label="${title}"` : ''}>${label}</button>`;
  return `<div class="tab-pad" role="toolbar" aria-label="Teclado de trastes">
    <div class="pad-frets">${Array.from({ length: 16 }, (_, f) => key(f, `tabPut('${f}')`)).join('')}${key('x', "tabPut('x')", 'Nota apagada')}</div>
    <div class="pad-marks">
      ${key('h', "tabMark('h')", 'Hammer-on')}${key('p', "tabMark('p')", 'Pull-off')}${key('/', "tabMark('/')", 'Slide')}${key('b', "tabMark('b')", 'Bend')}${key('~', "tabMark('~')", 'Vibrato')}
      ${key(icon('left'), 'tabMove(0,-1)', 'Paso anterior')}${key(icon('right'), 'tabMove(0,1)', 'Paso siguiente')}
      ${key('Acorde', 'tabInsertChord()', 'Insertar un acorde completo en este paso')}
      ${key(icon('trash'), 'tabErase()', 'Borrar nota')}
    </div></div>`;
}

const tabBlock = () => song.sections[tabSel.si].blocks[tabSel.bi];

function onTabGridClick(e) {
  const cell = e.target.closest('.tab-cell');
  if (!cell) return;
  const { si, bi } = e.currentTarget.dataset, { b, s, c } = cell.dataset;
  const previous = tabSel;
  tabSel = { si: +si, bi: +bi, b: +b, s: +s, c: +c };
  tabTyped = 0;
  if (previous && (previous.si !== tabSel.si || previous.bi !== tabSel.bi)) renderBlock(previous.si, previous.bi);
  renderBlock(tabSel.si, tabSel.bi);
  keepCellVisible();
}

// El teclado de trastes queda fijo abajo: que no tape la celda activa
function keepCellVisible() {
  const cell = document.querySelector('.tab-cell.on'), pad = document.querySelector('.tab-pad');
  const hidden = cell.getBoundingClientRect().bottom + 12 - pad.getBoundingClientRect().top;
  if (hidden > 0) document.getElementById('main').scrollTop += hidden;
}

function setCell(value) {
  tabBlock().bars[tabSel.b][tabSel.s][tabSel.c] = value;
  songChanged();
}

function tabMove(ds, dc) {
  const { steps, bars } = tabBlock();
  let col = tabSel.b * steps + tabSel.c + dc;
  col = Math.max(0, Math.min(bars.length * steps - 1, col));
  tabSel = { ...tabSel, s: Math.max(0, Math.min(5, tabSel.s + ds)), b: Math.floor(col / steps), c: col % steps };
  tabTyped = 0;
  renderBlock(tabSel.si, tabSel.bi);
  keepCellVisible();
}

const songOpenMidis = () => tuningMidis(song.tuning).map(m => m + song.capo);

// Desde el teclado en pantalla: escribe, suena y avanza un paso
function tabPut(value) {
  setCell(value);
  const midi = cellMidi(value, songOpenMidis()[tabSel.s]);
  if (midi !== null) playSequence([{ time: 0, duration: 0.8, midis: [midi] }]);
  tabMove(0, 1);
}

// Técnica sobre la nota activa o, si está vacía, sobre la que se acaba de escribir
function tabMark(mark) {
  const row = tabBlock().bars[tabSel.b][tabSel.s];
  const apply = (cells, c) => { cells[c] = cells[c].endsWith(mark) ? cells[c].slice(0, -1) : cells[c].replace(/\D+$/, '') + mark; };
  if (/^\d/.test(row[tabSel.c])) apply(row, tabSel.c);
  else {
    const before = tabSel.c > 0 ? [row, tabSel.c - 1] : tabSel.b > 0 ? [tabBlock().bars[tabSel.b - 1][tabSel.s], tabBlock().steps - 1] : null;
    if (!before || !/^\d/.test(before[0][before[1]])) { toast('Escribe antes un traste', 'info'); return; }
    apply(...before);
  }
  songChanged();
  renderBlock(tabSel.si, tabSel.bi);
}

function tabErase() {
  const empty = !tabBlock().bars[tabSel.b][tabSel.s][tabSel.c];
  if (empty) tabMove(0, -1);
  setCell('');
  renderBlock(tabSel.si, tabSel.bi);
}

function tabInsertChord() {
  const at = { ...tabSel };
  openChordPicker({
    title: 'Acorde para este paso', closeOnPick: true,
    onPick: name => {
      const frets = getVoicings(name)[0];
      frets.forEach((f, s) => { song.sections[at.si].blocks[at.bi].bars[at.b][s][at.c] = f === null ? '' : String(f); });
      songChanged();
      tabSel = at;
      tabMove(0, 1);
    },
  });
}

document.addEventListener('keydown', e => {
  if (!tabSel || !song || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || !document.querySelector('.tab-cell.on')) return;
  const move = { ArrowLeft: [0,-1], ArrowRight: [0,1], ArrowUp: [1,0], ArrowDown: [-1,0] }[e.key];
  if (move) tabMove(...move);
  else if (/^\d$/.test(e.key)) {
    const current = tabBlock().bars[tabSel.b][tabSel.s][tabSel.c];
    const joined = /^[12]$/.test(current) && performance.now() - tabTyped < 900 && +(current + e.key) <= 24;
    setCell(joined ? current + e.key : e.key);
    tabTyped = performance.now();
    renderBlock(tabSel.si, tabSel.bi);
  } else if (/^[hpb/~]$/.test(e.key)) tabMark(e.key);
  else if (e.key === 'x') { setCell('x'); renderBlock(tabSel.si, tabSel.bi); }
  else if (e.key === 'Backspace' || e.key === 'Delete') tabErase();
  else if (e.key === 'Escape') { const { si, bi } = tabSel; tabSel = null; renderBlock(si, bi); }
  else return;
  e.preventDefault();
});
