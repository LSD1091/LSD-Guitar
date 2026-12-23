// Teoría musical: notas, acordes, escalas, posiciones y transposición

const NOTE_NAMES = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];

// Clase de altura (0-11) de una nota, admite cualquier alteración: Db, A#, Cb…
function notePc(note) {
  const base = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 }[note[0]];
  if (base === undefined) return -1;
  const alt = note[1] === '#' ? 1 : note[1] === 'b' ? -1 : 0;
  return (base + alt + 12) % 12;
}

// Intervalos (en semitonos) de cada tipo de acorde
const CHORD_FORMULAS = {
  '':[0,4,7], 'm':[0,3,7], '5':[0,7],
  '7':[0,4,7,10], 'maj7':[0,4,7,11], 'm7':[0,3,7,10], 'mmaj7':[0,3,7,11],
  '6':[0,4,7,9], 'm6':[0,3,7,9],
  '9':[0,4,7,10,14], 'maj9':[0,4,7,11,14], 'm9':[0,3,7,10,14], 'add9':[0,4,7,14],
  '11':[0,4,7,10,14,17], 'maj11':[0,4,7,11,14,17], 'm11':[0,3,7,10,14,17],
  '13':[0,4,7,10,14,21], 'maj13':[0,4,7,11,14,21], 'm13':[0,3,7,10,14,21],
  'sus2':[0,2,7], 'sus4':[0,5,7], '7sus4':[0,5,7,10],
  'dim':[0,3,6], 'dim7':[0,3,6,9], 'm7b5':[0,3,6,10], 'aug':[0,4,8],
};
const QUALITY_ALIASES = { 'M':'', 'maj':'', 'min':'m', '-':'m', 'M7':'maj7', 'min7':'m7', '-7':'m7', 'M9':'maj9', 'sus':'sus4', '°':'dim', 'º':'dim', '°7':'dim7', 'º7':'dim7', '+':'aug', 'ø':'m7b5' };

// "F#m7/A" → { root, quality, bass, intervals } · null si no es un acorde conocido
function parseChord(name) {
  const m = name.trim().match(/^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/);
  if (!m) return null;
  const quality = m[2] in QUALITY_ALIASES ? QUALITY_ALIASES[m[2]] : m[2];
  if (!Object.hasOwn(CHORD_FORMULAS, quality)) return null;
  const root = notePc(m[1]);
  return { root, quality, bass: m[3] ? notePc(m[3]) : root, intervals: CHORD_FORMULAS[quality] };
}

const STRING_MIDI = [40, 45, 50, 55, 59, 64]; // E A D G B e al aire

const CHORD_DATA = [
  // ── C ──
  { root:'C',  name:'CM',     type:'mayor', notes:['C','E','G'],                frets:[null,3,2,0,1,0] },
  { root:'C',  name:'Cm',     type:'menor', notes:['C','Eb','G'],               frets:[null,3,5,5,4,3] },
  { root:'C',  name:'C7',     type:'7',     notes:['C','E','G','Bb'],           frets:[null,3,2,3,1,0] },
  { root:'C',  name:'Cmaj7',  type:'jazz',  notes:['C','E','G','B'],            frets:[null,3,2,0,0,0] },
  { root:'C',  name:'Cm7',    type:'menor', notes:['C','Eb','G','Bb'],          frets:[null,3,5,3,4,3] },
  { root:'C',  name:'Csus2',  type:'sus',   notes:['C','D','G'],                frets:[null,3,0,0,1,3] },
  { root:'C',  name:'Csus4',  type:'sus',   notes:['C','F','G'],                frets:[null,3,3,0,1,1] },
  { root:'C',  name:'C9',     type:'9',     notes:['C','E','G','Bb','D'],       frets:[null,3,2,3,3,3] },
  { root:'C',  name:'Cmaj9',  type:'9',     notes:['C','E','G','B','D'],        frets:[null,3,2,4,3,null] },
  { root:'C',  name:'Cm9',    type:'9',     notes:['C','Eb','G','Bb','D'],      frets:[null,3,1,3,3,3] },
  { root:'C',  name:'C11',    type:'11',    notes:['C','E','G','Bb','D','F'],   frets:[null,3,3,3,3,3] },
  { root:'C',  name:'Cmaj11', type:'11',    notes:['C','E','G','B','D','F'],    frets:[null,3,3,4,3,0] },
  { root:'C',  name:'C13',    type:'13',    notes:['C','E','G','Bb','D','A'],   frets:[null,3,2,3,3,5] },
  { root:'C',  name:'Cdim',   type:'dim',   notes:['C','Eb','Gb'],              frets:[null,3,4,5,4,null] },
  { root:'C',  name:'Cdim7',  type:'dim',   notes:['C','Eb','Gb','A'],          frets:[null,3,4,2,4,null] },
  { root:'C',  name:'Caug',   type:'aug',   notes:['C','E','G#'],               frets:[null,3,2,1,1,0] },
  { root:'C',  name:'C6',     type:'jazz',  notes:['C','E','G','A'],            frets:[null,3,2,2,1,0] },
  { root:'C',  name:'Cm6',    type:'jazz',  notes:['C','Eb','G','A'],           frets:[null,3,1,2,1,3] },

  // ── C# / Db ──
  { root:'C#', name:'C#M',    type:'mayor', notes:['C#','F','G#'],              frets:[null,4,3,1,2,1] },
  { root:'C#', name:'C#m',    type:'menor', notes:['C#','E','G#'],              frets:[null,4,6,6,5,4] },
  { root:'C#', name:'C#7',    type:'7',     notes:['C#','F','G#','B'],          frets:[null,4,3,4,2,1] },
  { root:'C#', name:'C#maj7', type:'jazz',  notes:['C#','F','G#','C'],          frets:[null,4,3,1,1,1] },
  { root:'C#', name:'C#m7',   type:'menor', notes:['C#','E','G#','B'],          frets:[null,4,6,4,5,4] },
  { root:'C#', name:'C#9',    type:'9',     notes:['C#','F','G#','B','D#'],     frets:[null,4,3,4,4,4] },
  { root:'C#', name:'C#dim',  type:'dim',   notes:['C#','E','G'],               frets:[null,4,5,6,5,null] },

  // ── D ──
  { root:'D',  name:'DM',     type:'mayor', notes:['D','F#','A'],               frets:[null,null,0,2,3,2] },
  { root:'D',  name:'Dm',     type:'menor', notes:['D','F','A'],                frets:[null,null,0,2,3,1] },
  { root:'D',  name:'D7',     type:'7',     notes:['D','F#','A','C'],           frets:[null,null,0,2,1,2] },
  { root:'D',  name:'Dmaj7',  type:'jazz',  notes:['D','F#','A','C#'],          frets:[null,null,0,2,2,2] },
  { root:'D',  name:'Dm7',    type:'menor', notes:['D','F','A','C'],            frets:[null,null,0,2,1,1] },
  { root:'D',  name:'Dsus2',  type:'sus',   notes:['D','E','A'],                frets:[null,null,0,2,3,0] },
  { root:'D',  name:'Dsus4',  type:'sus',   notes:['D','G','A'],                frets:[null,null,0,2,3,3] },
  { root:'D',  name:'D9',     type:'9',     notes:['D','F#','A','C','E'],       frets:[null,5,4,5,5,5] },
  { root:'D',  name:'Dmaj9',  type:'9',     notes:['D','F#','A','C#','E'],      frets:[null,5,4,6,5,null] },
  { root:'D',  name:'Dm9',    type:'9',     notes:['D','F','A','C','E'],        frets:[null,5,3,5,5,5] },
  { root:'D',  name:'D11',    type:'11',    notes:['D','F#','A','C','E','G'],   frets:[null,5,5,5,5,5] },
  { root:'D',  name:'D13',    type:'13',    notes:['D','F#','A','C','E','B'],       frets:[null,5,4,5,5,7] },
  { root:'D',  name:'Dadd9',  type:'9',     notes:['D','F#','A','E'],           frets:[null,5,4,2,3,0] },
  { root:'D',  name:'Ddim',   type:'dim',   notes:['D','F','Ab'],               frets:[null,null,0,1,3,1] },
  { root:'D',  name:'Daug',   type:'aug',   notes:['D','F#','A#'],              frets:[null,null,0,3,3,2] },
  { root:'D',  name:'D6',     type:'jazz',  notes:['D','F#','A','B'],           frets:[null,null,0,2,0,2] },

  // ── Eb ──
  { root:'Eb', name:'EbM',    type:'mayor', notes:['Eb','G','Bb'],              frets:[null,null,1,3,4,3] },
  { root:'Eb', name:'Ebm',    type:'menor', notes:['Eb','Gb','Bb'],             frets:[null,null,1,3,4,2] },
  { root:'Eb', name:'Eb7',    type:'7',     notes:['Eb','G','Bb','Db'],         frets:[null,null,1,3,2,3] },
  { root:'Eb', name:'Ebmaj7', type:'jazz',  notes:['Eb','G','Bb','D'],          frets:[null,null,1,3,3,3] },
  { root:'Eb', name:'Ebm7',   type:'menor', notes:['Eb','Gb','Bb','Db'],        frets:[null,null,1,3,2,2] },
  { root:'Eb', name:'Eb9',    type:'9',     notes:['Eb','G','Bb','Db','F'],     frets:[null,null,1,0,2,1] },

  // ── E ──
  { root:'E',  name:'EM',     type:'mayor', notes:['E','G#','B'],               frets:[0,2,2,1,0,0] },
  { root:'E',  name:'Em',     type:'menor', notes:['E','G','B'],                frets:[0,2,2,0,0,0] },
  { root:'E',  name:'E7',     type:'7',     notes:['E','G#','B','D'],           frets:[0,2,0,1,0,0] },
  { root:'E',  name:'Emaj7',  type:'jazz',  notes:['E','G#','B','D#'],          frets:[0,2,1,1,0,0] },
  { root:'E',  name:'Em7',    type:'menor', notes:['E','G','B','D'],            frets:[0,2,0,0,0,0] },
  { root:'E',  name:'Esus2',  type:'sus',   notes:['E','F#','B'],               frets:[0,2,4,4,0,0] },
  { root:'E',  name:'Esus4',  type:'sus',   notes:['E','A','B'],                frets:[0,2,2,2,0,0] },
  { root:'E',  name:'E9',     type:'9',     notes:['E','G#','B','D','F#'],      frets:[0,2,0,1,0,2] },
  { root:'E',  name:'Emaj9',  type:'9',     notes:['E','G#','B','D#','F#'],     frets:[0,2,1,1,0,2] },
  { root:'E',  name:'Em9',    type:'9',     notes:['E','G','B','D','F#'],       frets:[0,2,0,0,0,2] },
  { root:'E',  name:'E11',    type:'11',    notes:['E','G#','B','D','F#','A'],  frets:[0,0,0,1,0,2] },
  { root:'E',  name:'E13',    type:'13',    notes:['E','G#','B','D','F#','C#'], frets:[0,2,0,1,2,2] },
  { root:'E',  name:'Edim',   type:'dim',   notes:['E','G','Bb'],               frets:[0,1,2,0,null,null] },
  { root:'E',  name:'Eaug',   type:'aug',   notes:['E','G#','C'],               frets:[0,3,2,1,1,0] },
  { root:'E',  name:'E6',     type:'jazz',  notes:['E','G#','B','C#'],          frets:[0,2,2,1,2,0] },

  // ── F ──
  { root:'F',  name:'FM',     type:'mayor', notes:['F','A','C'],                frets:[1,3,3,2,1,1] },
  { root:'F',  name:'Fm',     type:'menor', notes:['F','Ab','C'],               frets:[1,3,3,1,1,1] },
  { root:'F',  name:'F7',     type:'7',     notes:['F','A','C','Eb'],           frets:[1,3,1,2,1,1] },
  { root:'F',  name:'Fmaj7',  type:'jazz',  notes:['F','A','C','E'],            frets:[null,null,3,2,1,0] },
  { root:'F',  name:'Fm7',    type:'menor', notes:['F','Ab','C','Eb'],          frets:[1,3,1,1,1,1] },
  { root:'F',  name:'Fsus2',  type:'sus',   notes:['F','G','C'],                frets:[null,null,3,0,1,1] },
  { root:'F',  name:'Fsus4',  type:'sus',   notes:['F','Bb','C'],               frets:[1,3,3,3,1,1] },
  { root:'F',  name:'F9',     type:'9',     notes:['F','A','C','Eb','G'],       frets:[1,3,1,2,1,3] },
  { root:'F',  name:'Fmaj9',  type:'9',     notes:['F','A','C','E','G'],        frets:[1,0,3,0,1,0] },
  { root:'F',  name:'Fm9',    type:'9',     notes:['F','Ab','C','Eb','G'],      frets:[1,3,1,1,1,3] },
  { root:'F',  name:'F11',    type:'11',    notes:['F','A','C','Eb','G','Bb'],  frets:[1,1,1,2,1,3] },
  { root:'F',  name:'F13',    type:'13',    notes:['F','A','C','Eb','G','D'],   frets:[1,3,1,2,3,3] },
  { root:'F',  name:'Fdim',   type:'dim',   notes:['F','Ab','B'],               frets:[1,2,3,1,null,null] },

  // ── F# ──
  { root:'F#', name:'F#M',    type:'mayor', notes:['F#','A#','C#'],             frets:[2,4,4,3,2,2] },
  { root:'F#', name:'F#m',    type:'menor', notes:['F#','A','C#'],              frets:[2,4,4,2,2,2] },
  { root:'F#', name:'F#7',    type:'7',     notes:['F#','A#','C#','E'],         frets:[2,4,2,3,2,2] },
  { root:'F#', name:'F#maj7', type:'jazz',  notes:['F#','A#','C#','F'],         frets:[2,4,3,3,2,2] },
  { root:'F#', name:'F#m7',   type:'menor', notes:['F#','A','C#','E'],          frets:[2,4,2,2,2,2] },
  { root:'F#', name:'F#9',    type:'9',     notes:['F#','A#','C#','E','G#'],    frets:[2,4,2,3,2,4] },
  { root:'F#', name:'F#dim',  type:'dim',   notes:['F#','A','C'],               frets:[2,3,4,2,null,null] },

  // ── G ──
  { root:'G',  name:'GM',     type:'mayor', notes:['G','B','D'],                frets:[3,2,0,0,0,3] },
  { root:'G',  name:'Gm',     type:'menor', notes:['G','Bb','D'],               frets:[3,5,5,3,3,3] },
  { root:'G',  name:'G7',     type:'7',     notes:['G','B','D','F'],            frets:[3,2,0,0,0,1] },
  { root:'G',  name:'Gmaj7',  type:'jazz',  notes:['G','B','D','F#'],           frets:[3,2,0,0,0,2] },
  { root:'G',  name:'Gm7',    type:'menor', notes:['G','Bb','D','F'],           frets:[3,5,3,3,3,3] },
  { root:'G',  name:'Gsus2',  type:'sus',   notes:['G','A','D'],                frets:[3,0,0,0,3,3] },
  { root:'G',  name:'Gsus4',  type:'sus',   notes:['G','C','D'],                frets:[3,3,0,0,1,3] },
  { root:'G',  name:'G9',     type:'9',     notes:['G','B','D','F','A'],        frets:[3,2,0,2,0,1] },
  { root:'G',  name:'Gmaj9',  type:'9',     notes:['G','B','D','F#','A'],       frets:[3,2,0,2,0,2] },
  { root:'G',  name:'Gm9',    type:'9',     notes:['G','Bb','D','F','A'],       frets:[3,5,3,3,3,5] },
  { root:'G',  name:'G11',    type:'11',    notes:['G','B','D','F','A','C'],    frets:[3,2,0,2,1,1] },
  { root:'G',  name:'G13',    type:'13',    notes:['G','B','D','F','A','E'],    frets:[3,null,3,4,5,5] },
  { root:'G',  name:'Gadd9',  type:'9',     notes:['G','B','D','A'],            frets:[3,2,0,2,0,3] },
  { root:'G',  name:'Gdim',   type:'dim',   notes:['G','Bb','Db'],              frets:[3,4,5,3,null,null] },
  { root:'G',  name:'Gaug',   type:'aug',   notes:['G','B','D#'],               frets:[3,2,1,0,0,3] },
  { root:'G',  name:'G6',     type:'jazz',  notes:['G','B','D','E'],            frets:[3,2,0,0,0,0] },

  // ── Ab ──
  { root:'Ab', name:'AbM',    type:'mayor', notes:['Ab','C','Eb'],              frets:[4,6,6,5,4,4] },
  { root:'Ab', name:'Abm',    type:'menor', notes:['Ab','B','Eb'],              frets:[4,6,6,4,4,4] },
  { root:'Ab', name:'Ab7',    type:'7',     notes:['Ab','C','Eb','Gb'],         frets:[4,6,4,5,4,4] },
  { root:'Ab', name:'Abmaj7', type:'jazz',  notes:['Ab','C','Eb','G'],          frets:[4,6,5,5,4,4] },
  { root:'Ab', name:'Abm7',   type:'menor', notes:['Ab','B','Eb','Gb'],         frets:[4,6,4,4,4,4] },
  { root:'Ab', name:'Ab9',    type:'9',     notes:['Ab','C','Eb','Gb','Bb'],    frets:[4,6,4,5,4,6] },

  // ── A ──
  { root:'A',  name:'AM',     type:'mayor', notes:['A','C#','E'],               frets:[null,0,2,2,2,0] },
  { root:'A',  name:'Am',     type:'menor', notes:['A','C','E'],                frets:[null,0,2,2,1,0] },
  { root:'A',  name:'A7',     type:'7',     notes:['A','C#','E','G'],           frets:[null,0,2,0,2,0] },
  { root:'A',  name:'Amaj7',  type:'jazz',  notes:['A','C#','E','G#'],          frets:[null,0,2,1,2,0] },
  { root:'A',  name:'Am7',    type:'menor', notes:['A','C','E','G'],            frets:[null,0,2,0,1,0] },
  { root:'A',  name:'Asus2',  type:'sus',   notes:['A','B','E'],                frets:[null,0,2,2,0,0] },
  { root:'A',  name:'Asus4',  type:'sus',   notes:['A','D','E'],                frets:[null,0,2,2,3,0] },
  { root:'A',  name:'A9',     type:'9',     notes:['A','C#','E','G','B'],       frets:[null,0,2,4,2,3] },
  { root:'A',  name:'Amaj9',  type:'9',     notes:['A','C#','E','G#','B'],      frets:[null,0,2,4,2,4] },
  { root:'A',  name:'Am9',    type:'9',     notes:['A','C','E','G','B'],        frets:[null,0,2,4,1,3] },
  { root:'A',  name:'A11',    type:'11',    notes:['A','C#','E','G','B','D'],   frets:[5,5,5,6,5,7] },
  { root:'A',  name:'A13',    type:'13',    notes:['A','C#','E','G','B','F#'],  frets:[5,null,5,6,7,7] },
  { root:'A',  name:'Aadd9',  type:'9',     notes:['A','C#','E','B'],           frets:[null,0,2,4,2,0] },
  { root:'A',  name:'Adim',   type:'dim',   notes:['A','C','Eb'],               frets:[null,0,1,2,1,null] },
  { root:'A',  name:'Adim7',  type:'dim',   notes:['A','C','Eb','F#'],          frets:[null,0,1,2,1,2] },
  { root:'A',  name:'Aaug',   type:'aug',   notes:['A','C#','F'],               frets:[null,0,3,2,2,1] },
  { root:'A',  name:'A6',     type:'jazz',  notes:['A','C#','E','F#'],          frets:[null,0,2,2,2,2] },
  { root:'A',  name:'Am7b5',  type:'jazz',  notes:['A','C','Eb','G'],           frets:[null,0,1,2,1,3] },

  // ── Bb ──
  { root:'Bb', name:'BbM',    type:'mayor', notes:['Bb','D','F'],               frets:[null,1,3,3,3,1] },
  { root:'Bb', name:'Bbm',    type:'menor', notes:['Bb','Db','F'],              frets:[null,1,3,3,2,1] },
  { root:'Bb', name:'Bb7',    type:'7',     notes:['Bb','D','F','Ab'],          frets:[null,1,3,1,3,1] },
  { root:'Bb', name:'Bbmaj7', type:'jazz',  notes:['Bb','D','F','A'],           frets:[null,1,3,2,3,1] },
  { root:'Bb', name:'Bbm7',   type:'menor', notes:['Bb','Db','F','Ab'],         frets:[null,1,3,1,2,1] },
  { root:'Bb', name:'Bb9',    type:'9',     notes:['Bb','D','F','Ab','C'],      frets:[null,1,0,1,1,1] },
  { root:'Bb', name:'Bb11',   type:'11',    notes:['Bb','D','F','Ab','C','Eb'], frets:[null,1,1,1,1,1] },
  { root:'Bb', name:'Bb13',   type:'13',    notes:['Bb','D','F','Ab','C','G'],      frets:[null,1,0,1,1,3] },
  { root:'Bb', name:'Bbdim',  type:'dim',   notes:['Bb','Db','E'],              frets:[null,1,2,3,2,null] },
  { root:'Bb', name:'Bbaug',  type:'aug',   notes:['Bb','D','F#'],              frets:[null,1,0,3,3,2] },

  // ── B ──
  { root:'B',  name:'BM',     type:'mayor', notes:['B','D#','F#'],              frets:[null,2,4,4,4,2] },
  { root:'B',  name:'Bm',     type:'menor', notes:['B','D','F#'],               frets:[null,2,4,4,3,2] },
  { root:'B',  name:'B7',     type:'7',     notes:['B','D#','F#','A'],          frets:[null,2,1,2,0,2] },
  { root:'B',  name:'Bmaj7',  type:'jazz',  notes:['B','D#','F#','A#'],         frets:[null,2,4,3,4,2] },
  { root:'B',  name:'Bm7',    type:'menor', notes:['B','D','F#','A'],           frets:[null,2,0,2,0,2] },
  { root:'B',  name:'Bsus2',  type:'sus',   notes:['B','C#','F#'],              frets:[null,2,4,4,2,2] },
  { root:'B',  name:'Bsus4',  type:'sus',   notes:['B','E','F#'],               frets:[null,2,4,4,5,2] },
  { root:'B',  name:'B9',     type:'9',     notes:['B','D#','F#','A','C#'],     frets:[null,2,1,2,2,2] },
  { root:'B',  name:'Bmaj9',  type:'9',     notes:['B','D#','F#','A#','C#'],    frets:[null,2,1,3,2,2] },
  { root:'B',  name:'Bm9',    type:'9',     notes:['B','D','F#','A','C#'],      frets:[null,2,0,2,2,2] },
  { root:'B',  name:'B11',    type:'11',    notes:['B','D#','F#','A','C#','E'], frets:[null,2,2,2,2,2] },
  { root:'B',  name:'B13',    type:'13',    notes:['B','D#','F#','A','C#','G#'],frets:[null,2,1,2,2,4] },
  { root:'B',  name:'Bdim',   type:'dim',   notes:['B','D','F'],                frets:[null,2,3,4,3,null] },
  { root:'B',  name:'Bdim7',  type:'dim',   notes:['B','D','F','Ab'],           frets:[null,2,3,1,3,null] },
  { root:'B',  name:'Baug',   type:'aug',   notes:['B','D#','G'],               frets:[null,2,1,0,0,null] },
  { root:'B',  name:'B6',     type:'jazz',  notes:['B','D#','F#','G#'],         frets:[null,2,4,4,4,4] },
  { root:'B',  name:'Bm7b5',  type:'jazz',  notes:['B','D','F','A'],            frets:[null,2,3,2,3,null] },
  { root:'D',  name:'Dm7b5',  type:'jazz',  notes:['D','F','Ab','C'],           frets:[null,null,0,1,1,1] },
];

// Completa el diccionario: formas móviles con la tónica en la 5ª cuerda,
// en trastes relativos a la tónica, para los acordes que no están arriba.
const MOVABLE_SHAPES = {
  'sus2': ['sus', [null,0,2,2,0,0]],     'sus4':  ['sus', [null,0,2,2,3,0]],
  '7sus4':['sus', [null,0,2,0,3,0]],     'add9':  ['9',   [null,0,-1,-3,0,null]],
  '9':    ['9',   [null,0,-1,0,0,0]],    'maj9':  ['9',   [null,0,-1,1,0,null]],
  'm9':   ['9',   [null,0,-2,0,0,0]],    '11':    ['11',  [null,0,0,0,0,0]],
  'maj11':['11',  [null,0,0,1,0,null]],  '13':    ['13',  [null,0,-1,0,0,2]],
  'm13':  ['13',  [null,0,-2,0,0,2]],    'dim':   ['dim', [null,0,1,2,1,null]],
  'dim7': ['dim', [null,0,1,-1,1,null]], 'm7b5':  ['jazz',[null,0,1,0,1,null]],
  'aug':  ['aug', [null,0,-1,-2,-2,null]],'6':    ['jazz',[null,0,2,2,2,2]],
  'm6':   ['jazz',[null,0,-2,-1,-2,0]],
};
NOTE_NAMES.forEach((root, pc) => {
  Object.entries(MOVABLE_SHAPES).forEach(([quality, [type, shape]]) => {
    const name = root + quality;
    if (CHORD_DATA.some(c => c.name === name)) return;
    const lowest = Math.min(...shape.filter(f => f !== null));
    let fret = (pc - 9 + 12) % 12;
    if (fret === 0 || fret + lowest < 0) fret += 12;
    CHORD_DATA.push({
      root, name, type,
      notes: CHORD_FORMULAS[quality].map(i => NOTE_NAMES[(pc + i) % 12]),
      frets: shape.map(f => f === null ? null : fret + f),
    });
  });
});
CHORD_DATA.sort((a, b) => NOTE_NAMES.indexOf(a.root) - NOTE_NAMES.indexOf(b.root));

const SCALE_CHORD_QUALITIES = {
  major:           ['M','m','m','M','M','m','dim'],
  natural_minor:   ['m','dim','M','m','m','M','M'],
  harmonic_minor:  ['m','dim','Maug','m','M','M','dim'],
  melodic_minor:   ['m','m','Maug','M','M','dim','dim'],
  dorian:          ['m','m','M','M','m','dim','M'],
  phrygian:        ['m','M','M','m','dim','M','m'],
  lydian:          ['M','M','m','dim','M','m','m'],
  mixolydian:      ['M','m','dim','M','m','m','M'],
  locrian:         ['dim','M','m','m','M','M','m'],
  phrygian_dom:    ['M','M','dim','m','dim','Maug','m'],
  lydian_dom:      ['M','M','dim','dim','m','m','Maug'],
};

const SCALES = {
  // ── Básicas ──
  major: {
    intervals: [0,2,4,5,7,9,11],
    name: 'Mayor (Jónico)',
    degrees: ['I','ii','iii','IV','V','vi','vii°'],
    chordQualities: SCALE_CHORD_QUALITIES.major,
    description: 'La escala más usada, también llamada modo I. Sonido brillante y alegre.',
  },
  natural_minor: {
    intervals: [0,2,3,5,7,8,10],
    name: 'Menor natural (Eólico)',
    degrees: ['i','ii°','bIII','iv','v','bVI','bVII'],
    chordQualities: SCALE_CHORD_QUALITIES.natural_minor,
    description: 'Relativa menor de la escala mayor, también llamada modo VI. Base del rock y pop melancólico.',
  },
  harmonic_minor: {
    intervals: [0,2,3,5,7,8,11],
    name: 'Menor Armónica',
    degrees: ['i','ii°','bIII+','iv','V','bVI','vii°'],
    chordQualities: SCALE_CHORD_QUALITIES.harmonic_minor,
    description: 'Menor natural con 7ª mayor. El V mayor da sensación de resolución.',
  },
  melodic_minor: {
    intervals: [0,2,3,5,7,9,11],
    name: 'Menor Melódica',
    degrees: ['i','ii','bIII+','IV','V','vi°','vii°'],
    chordQualities: SCALE_CHORD_QUALITIES.melodic_minor,
    description: 'Menor con 6ª y 7ª mayores en sentido ascendente.',
  },
  pentatonic_major: {
    intervals: [0,2,4,7,9],
    name: 'Pentatónica Mayor',
    degrees: ['1','2','3','5','6'],
    chordQualities: null,
    description: 'Pentatónica brillante. Muy usada en country, blues y rock.',
  },
  pentatonic_minor: {
    intervals: [0,3,5,7,10],
    name: 'Pentatónica Menor',
    degrees: ['1','b3','4','5','b7'],
    chordQualities: null,
    description: 'La más tocada en rock, blues y metal. 5 notas esenciales.',
  },
  blues: {
    intervals: [0,3,5,6,7,10],
    name: 'Blues',
    degrees: ['1','b3','4','b5','5','b7'],
    chordQualities: null,
    description: 'Pentatónica menor + blue note (b5). El alma del blues.',
  },
  // ── Modos griegos (I y VI están arriba) ──
  dorian: {
    intervals: [0,2,3,5,7,9,10],
    name: 'Dórico',
    degrees: ['i','ii','bIII','IV','v','vi°','bVII'],
    chordQualities: SCALE_CHORD_QUALITIES.dorian,
    description: 'Modo II. Menor con 6ª mayor. Base del jazz fusion y funk.',
  },
  phrygian: {
    intervals: [0,1,3,5,7,8,10],
    name: 'Frigio',
    degrees: ['i','bII','bIII','iv','v°','bVI','bvii'],
    chordQualities: SCALE_CHORD_QUALITIES.phrygian,
    description: 'Modo III. Oscuro, con b2. Base del metal y flamenco.',
  },
  lydian: {
    intervals: [0,2,4,6,7,9,11],
    name: 'Lidio',
    degrees: ['I','II','iii','#iv°','V','vi','vii'],
    chordQualities: SCALE_CHORD_QUALITIES.lydian,
    description: 'Modo IV. Mayor con #4. Sonido etéreo, usado en jazz y cine.',
  },
  mixolydian: {
    intervals: [0,2,4,5,7,9,10],
    name: 'Mixolidio',
    degrees: ['I','ii','iii°','IV','v','vi','bVII'],
    chordQualities: SCALE_CHORD_QUALITIES.mixolydian,
    description: 'Modo V. Mayor con b7. El modo del blues y el rock clásico.',
  },
  locrian: {
    intervals: [0,1,3,5,6,8,10],
    name: 'Locrio',
    degrees: ['i°','bII','biii','iv','bV','bVI','bvii'],
    chordQualities: SCALE_CHORD_QUALITIES.locrian,
    description: 'Modo VII. El más disonante. Poco usado excepto en metal.',
  },
  // ── Otros modos / exóticas ──
  phrygian_dom: {
    intervals: [0,1,4,5,7,8,10],
    name: 'Frigio Dominante',
    degrees: ['I','bII','iii°','iv','v°','bVI+','bvii'],
    chordQualities: SCALE_CHORD_QUALITIES.phrygian_dom,
    description: 'Frigio con 3ª mayor. Sonido flamenco y oriental.',
  },
  lydian_dom: {
    intervals: [0,2,4,6,7,9,10],
    name: 'Lidio Dominante',
    degrees: ['I','II','iii°','#iv°','v','vi','bVII+'],
    chordQualities: SCALE_CHORD_QUALITIES.lydian_dom,
    description: 'Lidio con b7. Favorito del jazz moderno y fusion.',
  },
  whole_tone: {
    intervals: [0,2,4,6,8,10],
    name: 'Tonos enteros',
    degrees: ['1','2','3','#4','#5','b7'],
    chordQualities: null,
    description: 'Solo 6 notas equidistantes. Sonido etéreo e indefinido.',
  },
  diminished: {
    intervals: [0,2,3,5,6,8,9,11],
    name: 'Disminuida (tono-semitono)',
    degrees: ['1','2','b3','4','b5','b6','6','7'],
    chordQualities: null,
    description: '8 notas alternando tono y semitono. Jazz y metal.',
  },
  chromatic: {
    intervals: [0,1,2,3,4,5,6,7,8,9,10,11],
    name: 'Cromática',
    degrees: ['1','b2','2','b3','3','4','b5','5','b6','6','b7','7'],
    chordQualities: null,
    description: 'Las 12 notas. Referencia teórica y ornamentación.',
  },
};

function transposeNote(note, semitones) {
  return NOTE_NAMES[((notePc(note) + semitones) % 12 + 12) % 12];
}

// Transpone los acordes de un texto (cifrado, sección…) y deja intacto lo demás
const CHORD_IN_TEXT = /(?<![A-Za-z0-9#])([A-G][#b]?)((?:maj|min|dim|aug|sus|add|m|M|[+°ºø]|[#b]?\d+|\([^)\s]*\))*)(?:\/([A-G][#b]?))?(?![A-Za-zÀ-ÿ#])/g;
function transposeText(text, semitones) {
  return text.replace(CHORD_IN_TEXT, (_, root, quality, bass) =>
    transposeNote(root, semitones) + quality + (bass ? '/' + transposeNote(bass, semitones) : ''));
}

// Transpone obj[prop] siempre desde el texto original, así volver a 0 lo recupera
// exacto (Db sigue siendo Db)
const transposeMemory = new WeakMap();
function transposeField(obj, prop, dir, fn=transposeText) {
  let t = transposeMemory.get(obj);
  if (!t || t.out !== obj[prop]) transposeMemory.set(obj, t = { base: obj[prop], offset: 0 });
  t.offset += dir;
  t.out = obj[prop] = t.offset === 0 ? t.base : fn(t.base, t.offset);
}

const transposeKey = (key, semitones) => makeKey(notePc(key) + semitones, isMinorKey(key));

// En las letras solo se transpone lo que va entre corchetes: [Am]
function transposeBracketed(text, semitones) {
  return text.replace(/\[([^\]\n]+)\]/g, (_, chord) => `[${transposeText(chord, semitones)}]`);
}

const KEYS = {
  major: ['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'],
  minor: ['Cm','C#m','Dm','Ebm','Em','Fm','F#m','Gm','Abm','Am','Bbm','Bm'],
};
const isMinorKey = key => key.endsWith('m');
const keyLabel = key => `${key.replace(/m$/, '')} ${isMinorKey(key) ? 'menor' : 'mayor'}`;
const makeKey = (pc, minor) => KEYS[minor ? 'minor' : 'major'][(pc % 12 + 12) % 12];

function keyOptionsHtml(selected) {
  const group = (label, keys) => `<optgroup label="${label}">${keys.map(k =>
    `<option value="${k}" ${k === selected ? 'selected' : ''}>${keyLabel(k)}</option>`).join('')}</optgroup>`;
  return group('Mayores', KEYS.major) + group('Menores', KEYS.minor);
}

function splitChords(text) {
  return text.split(/[\s\-|–—]+/).filter(Boolean);
}

const QUALITY_SUFFIX = { M:'', m:'m', dim:'dim', Maug:'aug' };
const SEVENTHS = {
  major: ['maj7','m7','m7','maj7','7','m7','m7b5'],
  minor: ['m7','m7b5','maj7','m7','m7','maj7','7'],
};

function getDiatonicChords(key, sevenths=false) {
  const minor = isMinorKey(key);
  const scale = minor ? SCALES.natural_minor : SCALES.major;
  const root = notePc(key);
  return scale.intervals.map((interval, i) => NOTE_NAMES[(root + interval) % 12] +
    (sevenths ? SEVENTHS[minor ? 'minor' : 'major'][i] : QUALITY_SUFFIX[scale.chordQualities[i]]));
}

const DEGREE_NAMES = ['I','bII','II','bIII','III','IV','#IV','V','bVI','VI','bVII','VII'];

// Grado del acorde en la tonalidad y si sus notas pertenecen a ella
function analyzeChord(name, key) {
  const chord = parseChord(name);
  if (!chord) return null;
  const minorKey = isMinorKey(key);
  const keyPc = notePc(key);
  const minorish = chord.intervals.includes(3);
  let degree = DEGREE_NAMES[(chord.root - keyPc + 12) % 12];
  if (minorish) degree = degree.replace(/[IV]+/, r => r.toLowerCase());
  if (chord.intervals.includes(6) && minorish) degree += chord.quality === 'm7b5' ? 'ø' : '°';
  if (chord.intervals.includes(8)) degree += '+';
  const fits = scale => chord.intervals.every(i => scale.intervals.includes((chord.root + i - keyPc + 12) % 12));
  const status = fits(minorKey ? SCALES.natural_minor : SCALES.major) ? 'diatónico'
    : minorKey && fits(SCALES.harmonic_minor) ? 'menor armónica' : 'fuera de la tonalidad';
  return { degree, status };
}

// ── Posiciones de un acorde en el mástil ──────────────────

function chordNoteNames(name) {
  const chord = parseChord(name);
  if (!chord) return [];
  const notes = chord.intervals.map(i => NOTE_NAMES[(chord.root + i) % 12]);
  const bass = NOTE_NAMES[chord.bass];
  return notes.includes(bass) ? notes : [bass, ...notes];
}

// Intervalos que no pueden faltar (la 5ª, y algunas tensiones, sí se pueden omitir)
function essentialIntervals({ quality, intervals }) {
  if (/13$/.test(quality)) return intervals.filter(i => ![7, 14, 17].includes(i));
  if (/11$/.test(quality)) return intervals.filter(i => ![7, 14].includes(i) && !(i === 4));
  return intervals.length > 3 ? intervals.filter(i => i !== 7) : intervals;
}

// Dedos necesarios, contando una cejilla como uno. Infinity si no se puede tocar.
function fingersNeeded(frets) {
  const pressed = frets.filter(f => f > 0);
  if (!pressed.length) return 0;
  const min = Math.min(...pressed);
  const first = frets.indexOf(min), last = frets.lastIndexOf(min);
  const barre = first !== last && !frets.slice(first, last + 1).includes(0);
  const needed = barre ? 1 + pressed.filter(f => f > min).length : pressed.length;
  return needed <= 4 ? needed : Infinity;
}

const voicingCache = new Map();

// Digitaciones de un acorde, de la más habitual a las alternativas por el mástil
function getVoicings(name) {
  if (voicingCache.has(name)) return voicingCache.get(name);
  const chord = parseChord(name);
  if (!chord) return [];
  const known = chord.bass === chord.root && CHORD_DATA.find(c => {
    const p = parseChord(c.name);
    return p.root === chord.root && p.quality === chord.quality;
  });
  const result = known ? [known.frets] : [];
  const tones = new Set([...chord.intervals.map(i => (chord.root + i) % 12), chord.bass]);
  const essential = [...essentialIntervals(chord).map(i => (chord.root + i) % 12), chord.bass];
  const minNotes = chord.intervals.length < 3 ? 3 : 4;

  for (let base = 1; base <= 12; base++) {
    let best = null;
    const options = STRING_MIDI.map(open => {
      const list = [null];
      if (base <= 3 && tones.has(open % 12)) list.push(0);
      for (let f = base; f <= base + 3; f++) if (tones.has((open + f) % 12)) list.push(f);
      return list;
    });
    const visit = (s, frets) => {
      if (s < 6) {
        for (const f of options[s]) {
          // La primera cuerda que suena tiene que ser el bajo
          if (f !== null && frets.every(x => x === null) && (STRING_MIDI[s] + f) % 12 !== chord.bass) continue;
          visit(s + 1, [...frets, f]);
        }
        return;
      }
      const sounding = frets.filter(f => f !== null);
      if (sounding.length < minNotes || !frets.includes(base)) return;
      const inner = frets.slice(frets.findIndex(f => f !== null), frets.findLastIndex(f => f !== null)).filter(f => f === null).length;
      if (inner > (chord.intervals.length > 3 ? 1 : 0)) return;
      const pcs = new Set(frets.map((f, i) => f === null ? -1 : (STRING_MIDI[i] + f) % 12));
      if (!essential.every(pc => pcs.has(pc))) return;
      const fingers = fingersNeeded(frets);
      if (fingers === Infinity) return;
      const score = sounding.length * 2 - inner * 5 - fingers * 0.6 - (Math.max(...sounding) - base) * 0.4
        + sounding.filter(f => f === 0).length * 0.3 - (frets[5] === null ? 0.5 : 0);
      if (!best || score > best.score) best = { score, frets };
    };
    visit(0, []);
    if (best && !result.some(r => r.join() === best.frets.join())) result.push(best.frets);
  }
  const voicings = result.slice(0, 7);
  voicingCache.set(name, voicings);
  return voicings;
}

const fretsToMidis = frets => frets.map((f, i) => f === null ? null : STRING_MIDI[i] + f).filter(m => m !== null);

// ── Posiciones de escala ──────────────────────────────────

// Cada posición arranca en un grado sobre la 6ª cuerda y sube con 2 notas por
// cuerda (pentatónicas y blues) o 3 (escalas de 6-7 notas).
function getScalePositions(rootPc, scaleType) {
  const intervals = SCALES[scaleType].intervals;
  if (intervals.length > 7) return [];
  const isBlues = scaleType === 'blues';
  const base = isBlues ? SCALES.pentatonic_minor.intervals : intervals;
  const perString = base.length === 5 ? 2 : 3;
  const n = base.length;
  return base.map((interval, degree) => {
    let start = 40;
    while (start % 12 !== (rootPc + interval) % 12) start++;
    const noteAt = i => start - interval + base[(degree + i) % n] + 12 * Math.floor((degree + i) / n);
    let strings = STRING_MIDI.map((open, s) =>
      Array.from({ length: perString }, (_, k) => noteAt(s * perString + k) - open));
    if (strings.flat().some(f => f < 0)) strings = strings.map(s => s.map(f => f + 12));
    if (isBlues) {
      const fourth = (rootPc + 5) % 12;
      strings = strings.map((frets, s) =>
        frets.flatMap(f => (STRING_MIDI[s] + f) % 12 === fourth ? [f, f + 1] : [f]));
    }
    return { degree: SCALES[scaleType].degrees[intervals.indexOf(interval)], strings };
  });
}

// ── Sugeridor: ¿a qué acorde puedo ir ahora? ──────────────

// Destinos habituales de cada grado, del más al menos frecuente (índices 0-6)
const NEXT_DEGREES = {
  major: [[3,4,5,1,2],[4,3,5,6],[5,3,1],[4,0,1,5],[0,5,3],[3,1,4,2],[0,2]],
  minor: [[3,5,6,4,2],[4,0],[5,6,3],[4,0,6],[0,5,3],[6,4,3,2],[0,2,5]],
};

function describeMove(current, next, fromIdx, toIdx) {
  const tones = c => new Set(c.intervals.map(i => (c.root + i) % 12));
  const shared = [...tones(next)].filter(pc => tones(current).has(pc)).length;
  if (toIdx === 0 && fromIdx === 4) return 'Resuelve: vuelve a casa (cadencia perfecta)';
  if (toIdx === 0 && fromIdx === 3) return 'Vuelve a casa con suavidad (cadencia plagal)';
  if (toIdx === 5 && fromIdx === 4) return 'Cadencia rota: parecía que iba a resolver y sorprende';
  if (toIdx === 4) return 'Crea tensión: pide volver a casa';
  switch ((next.root - current.root + 12) % 12) {
    case 5: return 'Salto de cuarta: el movimiento más natural, avanza';
    case 7: return 'Salto de quinta: abre y da amplitud';
    case 3: case 4: case 8: case 9: return shared >= 2 ? `Comparten ${shared === 2 ? 'dos' : 'tres'} notas: cambio suave` : 'Salto de tercera: cambio de color marcado';
    case 1: case 11: return 'Medio tono de distancia: paso muy marcado';
    case 0: return 'Misma raíz con otro color';
    default: return toIdx === 0 ? 'Vuelve a casa por tono' : 'Paso de tono: sube o baja con energía';
  }
}

// Acordes prestados: [semitonos desde la tónica, tríada, con séptima, explicación]
const BORROWED = {
  major: [
    [5,'m','m7','Del modo menor. Nostálgico; clásico justo antes de volver a I'],
    [10,'','7','Del modo mixolidio. Sonido rock, vuelve a I'],
    [8,'','maj7','Del modo menor. Épico; suele ir a bVII o a V'],
    [3,'','maj7','Del modo menor. Oscurece de golpe; suele ir a IV'],
    [7,'m','m7','Del modo mixolidio. Quita la tensión del V'],
    [2,'dim','m7b5','Del modo menor. Prepara el V con drama'],
    [1,'','maj7','Del modo frigio (napolitano). Muy teatral, va a V o I'],
  ],
  minor: [
    [5,'','7','Del modo dórico. Ilumina, muy de funk y Santana'],
    [1,'','maj7','Del modo frigio. Sonido flamenco u oscuro, vuelve a i'],
    [0,'','maj7','Del modo mayor (tercera de picardía). Final luminoso'],
    [2,'m','m7','Del modo dórico. Más suave que el ii°'],
    [9,'m','m7','Del modo mayor paralelo. Inesperado y cinematográfico'],
  ],
};

// Devuelve grupos de opciones: { id, title, hint, items: [{ name, degree, why, newKey? }] }
function suggestNext(current, key, sevenths=false) {
  const chord = parseChord(current);
  if (!chord) return [];
  const minor = isMinorKey(key), mode = minor ? 'minor' : 'major';
  const tonic = notePc(key);
  const scale = (minor ? SCALES.natural_minor : SCALES.major).intervals;
  const diatonic = getDiatonicChords(key, sevenths);
  const triads = getDiatonicChords(key);
  const isMinorChord = chord.intervals.includes(3);
  const isDim = isMinorChord && chord.intervals.includes(6);
  const isDominant = chord.intervals.includes(4) && chord.intervals.includes(10);
  const name = (pc, quality) => NOTE_NAMES[((pc % 12) + 12) % 12] + quality;
  const degreeOf = n => analyzeChord(n, key).degree;
  const sameChord = n => { const p = parseChord(n); return p.root === chord.root && p.intervals.includes(3) === isMinorChord && p.intervals.includes(6) === isDim; };
  // Grado del acorde actual, si su raíz y su modo encajan con el de la tonalidad
  const fromIdx = triads.findIndex(sameChord);
  const degreeIdx = pc => scale.indexOf(((pc - tonic) % 12 + 12) % 12);

  // 1. Dentro de la tonalidad
  const inside = [];
  const add = (list, item) => { if (!sameChord(item.name) && !list.some(x => x.name === item.name)) list.push({ degree: degreeOf(item.name), ...item }); };
  const target = isDominant ? chord.root + 5 : isDim && fromIdx < 0 ? chord.root + 1 : null;
  if (target !== null && degreeIdx(target) >= 0 && fromIdx !== 4) {
    add(inside, { name: diatonic[degreeIdx(target)], why: `Es donde quiere resolver ${current}`, best: true });
  }
  if (minor && fromIdx !== 4) {
    add(inside, { name: name(tonic + 7, sevenths ? '7' : ''), why: 'El V con tercera mayor (menor armónica): tensión fuerte hacia i', best: fromIdx === 3 });
  }
  const order = fromIdx >= 0 ? NEXT_DEGREES[mode][fromIdx] : [0, 3, 4, 5, 1];
  order.forEach((idx, rank) => add(inside, {
    name: diatonic[idx], best: rank < 2 && !inside.some(x => x.best && target !== null),
    why: describeMove(chord, parseChord(diatonic[idx]), fromIdx, idx),
  }));
  diatonic.forEach((n, idx) => add(inside, { name: n, why: describeMove(chord, parseChord(n), fromIdx, idx) }));

  // 2. Prestados del modo paralelo
  const borrowed = [];
  BORROWED[mode].forEach(([semi, triad, seventh, why]) => {
    const n = name(tonic + semi, sevenths ? seventh : triad);
    add(borrowed, { name: n, why, best: (tonic + semi - chord.root + 24) % 12 === 0 || (semi === 5 && fromIdx === 3) });
  });
  // Mismo acorde cambiando de modo (IV → iv) queda excluido de sameChord, así que sube arriba
  borrowed.sort((a, b) => !!b.best - !!a.best);

  // 3. Acordes de paso y dominantes hacia otro grado
  const passing = [];
  const goals = order.filter(idx => idx !== 0 && !triads[idx].endsWith('dim'));
  goals.slice(0, 4).forEach(idx => {
    // En menor, el V al que se apunta es el mayor (armónica)
    const goal = minor && idx === 4 ? name(tonic + 7, '') : triads[idx], root = notePc(goal);
    add(passing, { name: name(root + 7, '7'), why: `Dominante de ${goal}: empuja hacia él`, goesTo: goal, degree: `V7/${degreeOf(goal)}` });
  });
  add(passing, { name: name(tonic + 1, '7'), why: `Sustituto tritonal del V: baja medio tono hasta ${triads[0]}`, goesTo: triads[0], degree: 'subV7' });
  const upIdx = degreeIdx(chord.root + 2);
  if (upIdx > 0 && !isDim && !triads[upIdx].endsWith('dim')) add(passing, { name: name(chord.root + 1, 'dim7'), why: `Paso cromático entre ${current} y ${triads[upIdx]}`, goesTo: triads[upIdx], degree: 'paso' });

  // 4. Cambiar de tonalidad usando el acorde actual como puente
  const modulation = [];
  const relative = makeKey(tonic + (minor ? 3 : 9), !minor);
  const distance = k => {
    const majorPc = x => (notePc(x) + (isMinorKey(x) ? 3 : 0)) % 12;
    const steps = ((majorPc(k) - majorPc(key)) * 7 % 12 + 12) % 12;
    return Math.min(steps, 12 - steps);
  };
  [...KEYS.major, ...KEYS.minor]
    .filter(k => notePc(k) !== tonic || isMinorKey(k) !== minor)
    .map(k => ({ k, idx: getDiatonicChords(k).findIndex(sameChord) }))
    .filter(({ k, idx }) => idx >= 0 && analyzeChord(current, k).status === 'diatónico')
    .sort((a, b) => distance(a.k) - distance(b.k) || (a.k === relative ? -1 : 1))
    .slice(0, 5)
    .forEach(({ k, idx }) => {
      const dominant = name(notePc(k) + 7, '7');
      const role = analyzeChord(getDiatonicChords(k)[idx], k).degree;
      const isV = idx === 4 && !isMinorChord;
      modulation.push({
        name: isV ? getDiatonicChords(k, sevenths)[0] : dominant, newKey: k, goesTo: isV ? undefined : getDiatonicChords(k)[0],
        why: `${current} también es ${role} de ${keyLabel(k)}${k === relative ? ' (la relativa)' : ''}: sirve de puente`,
        degree: isV ? 'I nuevo' : 'V7 nuevo',
      });
    });
  const upKey = makeKey(tonic + 2, minor);
  if (!modulation.some(m => m.newKey === upKey)) modulation.push({ name: name(tonic + 9, '7'), newKey: upKey, goesTo: getDiatonicChords(upKey)[0], degree: 'V7 nuevo',
    why: `Subida de tono a ${keyLabel(upKey)}, típica del último estribillo` });

  return [
    { id: 'inside', title: `Dentro de ${keyLabel(key)}`, hint: 'Suenan seguros: comparten las notas de la escala', items: inside },
    { id: 'borrowed', title: 'Prestados', hint: 'Fuera de la escala, tomados de otro modo con la misma tónica', items: borrowed },
    { id: 'passing', title: 'De paso y con tensión', hint: 'Fuera de la escala: funcionan si después vas al acorde indicado', items: passing },
    { id: 'modulation', title: 'Cambiar de tonalidad', hint: 'El acorde actual hace de puente hacia otra escala', items: modulation },
  ];
}
