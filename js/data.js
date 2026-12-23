// Copia de seguridad e instalación

function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

const blobToDataUrl = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

async function exportBackup() {
  persistSong();
  const withAudio = document.getElementById('backup-audio').checked;
  try {
    const recordings = !withAudio ? [] : await Promise.all(state.recordings.map(async ({ id, name, songId, duration, createdAt, blob }) =>
      ({ id, name, songId, duration, createdAt, audio: await blobToDataUrl(blob) })));
    const data = { app: 'GuitarOS', version: 2, exportedAt: new Date().toISOString(), songs: state.songs, practice: practiceLog, recordings };
    downloadBlob(new Blob([JSON.stringify(data)], { type: 'application/json' }), `guitaros-${new Date().toLocaleDateString('sv-SE')}.json`);
    toast('Copia descargada', 'success');
  } catch (e) {
    toast('No se pudo crear la copia', 'warning');
  }
}

// Añade lo que falta y actualiza lo que en la copia es más reciente; no borra nada
async function importBackup(file) {
  if (!file) return;
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch (e) { /* se avisa abajo */ }
  if (data?.app !== 'GuitarOS' || !Array.isArray(data.songs)) {
    toast('Ese archivo no es una copia de GuitarOS', 'warning');
    return;
  }
  let added = 0, updated = 0, audios = 0;
  data.songs.filter(s => s && typeof s === 'object').map(normalizeSong).forEach(s => {
    const i = state.songs.findIndex(x => x.id === s.id);
    if (i < 0) { state.songs.push(s); added++; }
    else if (s.updatedAt > state.songs[i].updatedAt) { state.songs[i] = s; updated++; }
  });
  if (!saveSongs()) return;

  Object.entries(data.practice || {}).forEach(([id, log]) => {
    const best = Math.round(+log?.best), date = new Date(log?.date);
    if (EXERCISES.some(e => e.id === id) && best > (practiceLog[id]?.best || 0) && best <= 300 && !isNaN(date)) practiceLog[id] = { best, date: date.toISOString() };
  });
  saveJson('guitaros_practice', practiceLog);

  try {
    for (const r of Array.isArray(data.recordings) ? data.recordings : []) {
      if (!/^data:audio\/[\w.+-]+(;[^,]*)?,/.test(r?.audio) || state.recordings.some(x => x.id === r.id)) continue;
      const created = new Date(r.createdAt);
      const rec = {
        id: cleanId(r.id), name: String(r.name || 'Grabación'), songId: String(r.songId || ''), duration: Math.max(0, Math.round(+r.duration) || 0),
        createdAt: (isNaN(created) ? new Date() : created).toISOString(), blob: await (await fetch(r.audio)).blob(),
      };
      await recDb('readwrite', store => store.put(rec));
      audios++;
    }
  } catch (e) {
    toast('Algunas grabaciones no se pudieron importar', 'warning');
  }
  await loadRecordings();
  renderSongsGrid();
  renderExercises();
  renderDataSummary();
  toast(added + updated + audios ? `Copia restaurada. Canciones nuevas: ${added} · actualizadas: ${updated} · grabaciones: ${audios}` : 'Ya tenías todo lo que hay en esa copia', 'success');
}

function renderDataSummary() {
  const count = (n, one, many) => `<b>${n}</b> ${n === 1 ? one : many}`;
  document.getElementById('data-summary').innerHTML =
    `En este dispositivo: ${count(state.songs.length, 'canción', 'canciones')}, ${count(state.recordings.length, 'grabación', 'grabaciones')} y progreso en ${count(Object.keys(practiceLog).length, 'ejercicio', 'ejercicios')}.`;
}

// ── Instalación ───────────────────────────────────────────

let installPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installPrompt = e;
  document.getElementById('install-btn').hidden = false;
});
window.addEventListener('appinstalled', () => { document.getElementById('install-btn').hidden = true; });

async function installApp() {
  await installPrompt?.prompt();
  installPrompt = null;
  document.getElementById('install-btn').hidden = true;
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* sin modo sin conexión; la app funciona igual */ });
}
