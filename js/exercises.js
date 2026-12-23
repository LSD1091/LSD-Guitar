// Ejercicios con tablatura, tempo guiado y registro de progreso

// Notas como [cuerda (0 = 6ª), traste, enlace con la siguiente]
const fromStrings = strings => strings.flatMap((frets, s) => frets.map(f => [s, f]));
const upDown = notes => [...notes, ...notes.slice(0, -1).reverse()];
const inFours = notes => notes.slice(0, -3).flatMap((_, i) => notes.slice(i, i + 4));
const A_PENTA = () => fromStrings(getScalePositions(9, 'pentatonic_minor')[0].strings);
const legato = strings => strings.flatMap((frets, s) => frets.map((f, i) => [s, f, i < frets.length - 1 ? 'h' : '']));

const EXERCISES = [
  { id:'cromatismo', title:'Cromatismo 1-2-3-4', category:'Técnica', level:1, start:60, goal:120, perBeat:2,
    desc:'Un dedo por traste en cada cuerda. Mantén los dedos cerca del mástil.', tip:'Si una nota zumba, baja el tempo: la limpieza va antes que la velocidad.',
    notes: () => upDown(fromStrings(Array(6).fill([1,2,3,4]))) },
  { id:'pentatonica', title:'Pentatónica menor, posición 1', category:'Escalas', level:1, start:60, goal:120, perBeat:2,
    desc:'La posición más usada en blues y rock, en La menor. Memorízala subiendo y bajando.', tip:'Di en voz alta la nota cada vez que pases por un La: es tu punto de apoyo.',
    notes: () => upDown(A_PENTA()) },
  { id:'cambios', title:'Cambios de acorde C – Am – F – G', category:'Acordes', level:1, start:50, goal:100,
    desc:'Cuatro pulsos por acorde. El objetivo es cambiar sin que se corte el ritmo.', tip:'Entre C y Am solo se mueve un dedo: deja los otros quietos.',
    chords: ['C','Am','F','G'] },
  { id:'pua', title:'Púa alternada en grupos de cuatro', category:'Técnica', level:2, start:50, goal:110, perBeat:4,
    desc:'Pentatónica de La menor en secuencias de cuatro notas, alternando púa abajo y arriba.', tip:'Mueve la muñeca, no el codo, y no rompas la alternancia al cambiar de cuerda.',
    notes: () => inFours(A_PENTA()) },
  { id:'legato', title:'Ligados ascendentes', category:'Legato', level:2, start:50, goal:100, perBeat:3,
    desc:'La menor natural con tres notas por cuerda. Solo se púa la primera de cada cuerda.', tip:'Todas las notas deben sonar igual de fuerte, también las ligadas (h).',
    notes: () => legato(getScalePositions(9, 'natural_minor')[0].strings) },
  { id:'bends', title:'Bends y vibrato', category:'Expresión', level:2, start:60, goal:80,
    desc:'Sube la nota un tono justo (b) y remata con vibrato (~).', tip:'Toca antes el traste 10 para saber a qué altura tiene que llegar el bend.',
    text: `e|----------------|----------------|
B|--10------8b10--|--8b10------8~--|
G|----------------|----------7-----|
D|----------------|----------------|
A|----------------|----------------|
E|----------------|----------------|` },
  { id:'cejilla', title:'Cejilla paso a paso', category:'Acordes', level:3, start:40, goal:80,
    desc:'Alterna un F con cejilla con acordes abiertos, para descansar entre uno y otro.', tip:'Gira un poco el índice hacia la cejuela y pega el codo al cuerpo.',
    chords: ['F','C','F','Am','Fm','C'] },
  { id:'triadas', title:'Arpegios de tríada', category:'Arpegio', level:3, start:50, goal:100, perBeat:2,
    desc:'Do mayor y La menor nota a nota sobre sus formas abiertas.', tip:'Deja que las notas se solapen: el arpegio tiene que sonar como un acorde.',
    notes: () => ['C','Am'].flatMap(c => upDown(getVoicings(c)[0].flatMap((f, s) => f === null ? [] : [[s, f]]))) },
  { id:'sweep', title:'Sweep en tres cuerdas', category:'Técnica', level:4, start:40, goal:100, perBeat:3,
    desc:'Arpegio de La menor en las tres primeras cuerdas, con un solo barrido de púa.', tip:'Levanta cada dedo justo después de tocar para que las notas no se mezclen.',
    notes: () => Array(4).fill([[3,9],[4,10],[5,8],[5,12],[5,8],[4,10]]).flat() },
];

const practiceLog = loadJson('guitaros_practice', {});
let currentExercise = null;

// Tablatura en texto a partir de notas sueltas, con barras cada compás de 4/4
function notesToTab(notes, perBeat) {
  const names = ['E','A','D','G','B','e'], perBar = perBeat * 4, systems = [];
  for (let i = 0; i < notes.length; i += perBar) {
    const lines = Array(6).fill('-');
    notes.slice(i, i + perBar).forEach(([s, f, link]) => {
      const token = `${f}${link || '-'}`;
      for (let k = 0; k < 6; k++) lines[k] += k === s ? token.padEnd(3, '-') : '---';
    });
    systems.push(lines.map((l, k) => `${names[k]}|${l}|`).reverse().join('\n'));
  }
  return systems;
}

function renderExercises() {
  document.getElementById('exercises-grid').innerHTML = EXERCISES.map((ex, i) => {
    const log = practiceLog[ex.id];
    const pct = log ? Math.max(0, Math.min(100, (log.best - ex.start) / (ex.goal - ex.start) * 100)) : 0;
    return `<button class="exercise-card" onclick="openExercise(${i})">
      <span class="exercise-top"><span class="badge">${ex.category}</span><span class="level" aria-label="Dificultad ${ex.level} de 4">${'●'.repeat(ex.level)}<i>${'●'.repeat(4 - ex.level)}</i></span></span>
      <span class="exercise-title">${ex.title}</span>
      <span class="exercise-desc">${ex.desc}</span>
      <span class="progress"><span style="width:${pct}%"></span></span>
      <span class="exercise-log">${log ? `Mejor: ${log.best} BPM · objetivo ${ex.goal}` : `Sin empezar · objetivo ${ex.goal} BPM`}</span>
    </button>`;
  }).join('');
}

function openExercise(i) {
  currentExercise = EXERCISES[i];
  const ex = currentExercise, log = practiceLog[ex.id];
  setMeter('4/4');
  setBPM(log ? log.best : ex.start);
  const material = ex.chords
    ? `<div class="chord-strip">${ex.chords.map(c => `<div class="strip-chord"><b>${c}</b>${chordSvg(getVoicings(c)[0], { width: 84 })}</div>`).join('')}</div>`
    : `<div class="tab-systems">${(ex.text ? [ex.text] : notesToTab(ex.notes(), ex.perBeat)).map(t => `<pre class="tab-pre">${t}</pre>`).join('')}</div>`;
  document.getElementById('exercise-detail').innerHTML = `
    <div class="editor-topbar"><button class="icon-btn" onclick="closeExercise()" aria-label="Volver a ejercicios">${icon('back')}</button><h2>${ex.title}</h2></div>
    <p class="lead">${ex.desc}</p>
    <div class="card">${material}<p class="tip">${icon('suggest')} ${ex.tip}</p></div>
    <div class="card practice-bar">
      <div class="stepper"><button onclick="changeExerciseBPM(-5)" aria-label="Bajar 5 BPM">−</button><output id="exercise-bpm">${metro.bpm}</output><button onclick="changeExerciseBPM(5)" aria-label="Subir 5 BPM">+</button><span>BPM</span></div>
      <button class="btn" onclick="listenExercise()">${icon('play')} Escuchar</button>
      <button class="btn btn-accent" data-metro-label="Practicar" onclick="toggleMetronome()">${icon('metronome')} Practicar</button>
      <button class="btn" onclick="logExercise()">${icon('check')} Me ha salido limpio</button>
    </div>
    <p class="muted" id="exercise-log">${exerciseLogText(ex)}</p>`;
  document.getElementById('exercises-grid').hidden = true;
  document.getElementById('exercise-detail').hidden = false;
  renderMetroState();
}

const exerciseLogText = ex => {
  const log = practiceLog[ex.id];
  return log ? `Tu mejor tempo limpio: ${log.best} BPM, el ${new Date(log.date).toLocaleDateString('es-ES')}. Objetivo: ${ex.goal} BPM.`
    : `Empieza a ${ex.start} BPM. Cuando te salga limpio, anótalo y sube 5. Objetivo: ${ex.goal} BPM.`;
};

function changeExerciseBPM(delta) {
  setBPM(metro.bpm + delta);
  document.getElementById('exercise-bpm').textContent = metro.bpm;
}

function closeExercise() {
  stopPlayback();
  stopMetronome();
  currentExercise = null;
  document.getElementById('exercise-detail').hidden = true;
  document.getElementById('exercises-grid').hidden = false;
  renderExercises();
}

function listenExercise() {
  if (wasPlaying('exercise')) return;
  stopMetronome();
  const ex = currentExercise, beat = 60 / metro.bpm;
  if (ex.chords) {
    playSequence(ex.chords.flatMap((c, i) => [0,1,2,3].map(b => ({ time: (i * 4 + b) * beat, duration: beat * 1.05, midis: chordMidis(c), strum: 0.02 }))), { id: 'exercise' });
  } else if (ex.text) {
    playSequence(tabTextEvents(ex.text, STRING_MIDI, beat * 4), { id: 'exercise' });
  } else {
    playSequence(ex.notes().map(([s, f], i) => ({ time: i * beat / ex.perBeat, duration: Math.max(0.4, beat / ex.perBeat * 1.2), midis: [STRING_MIDI[s] + f] })), { id: 'exercise' });
  }
}

function logExercise() {
  const ex = currentExercise;
  const best = Math.max(metro.bpm, practiceLog[ex.id]?.best || 0);
  practiceLog[ex.id] = { best, date: new Date().toISOString() };
  saveJson('guitaros_practice', practiceLog);
  toast(metro.bpm >= ex.goal ? `¡Objetivo de ${ex.goal} BPM conseguido!` : `Anotado: ${metro.bpm} BPM. Prueba ahora a ${metro.bpm + 5}`, 'success');
  if (metro.bpm < ex.goal) changeExerciseBPM(5);
  document.getElementById('exercise-log').textContent = exerciseLogText(ex);
}
