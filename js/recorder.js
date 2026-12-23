// Grabadora de ideas

let recInterval = null;
let recStarting = false;
let recAnalyser = null;

// Los audios se guardan en IndexedDB (localStorage solo admite texto y ~5 MB)
let recDbPromise = null;
function openRecDb() {
  return recDbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('guitaros', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('recordings', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function recDb(mode, action) {
  const db = await openRecDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('recordings', mode);
    const req = action(tx.objectStore('recordings'));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

async function loadRecordings() {
  try {
    const saved = await recDb('readonly', store => store.getAll());
    const known = new Set(state.recordings.map(r => r.id));
    saved.filter(r => !known.has(r.id)).forEach(r => state.recordings.push({ ...r, url: URL.createObjectURL(r.blob) }));
    state.recordings.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (e) {
    toast('No se pudieron cargar las grabaciones guardadas', 'warning');
  }
  renderRecordingsList();
}

function toggleRecording() {
  if (recStarting) return;
  if (state.recordingActive) stopRecording(); else startRecording();
}

async function startRecording() {
  recStarting = true;
  stopPlayback();
  stopTuner();
  try {
    state.recStream = await navigator.mediaDevices.getUserMedia(GUITAR_MIC);
    state.mediaRecorder = new MediaRecorder(state.recStream);
    state.recChunks = [];
    state.recStartTime = Date.now();
    state.recordingActive = true;

    state.mediaRecorder.ondataavailable = e => { if (e.data.size) state.recChunks.push(e.data); };
    state.mediaRecorder.onstop = saveRecording;
    state.mediaRecorder.start();

    setRecordButton(true);
    document.getElementById('rec-time').textContent = '0:00';
    document.getElementById('rec-time').classList.add('visible');
    document.getElementById('rec-cancel-btn').hidden = false;
    document.getElementById('waveform-canvas').classList.add('visible');

    recInterval = setInterval(() => {
      document.getElementById('rec-time').textContent = formatDuration(Math.floor((Date.now() - state.recStartTime) / 1000));
    }, 500);

    const ctx = getAudioCtx();
    recAnalyser = ctx.createAnalyser();
    recAnalyser.fftSize = 2048;
    ctx.createMediaStreamSource(state.recStream).connect(recAnalyser);
    animateWaveform();
  } catch(e) {
    if (state.recStream && !state.recordingActive) state.recStream.getTracks().forEach(t => t.stop());
    toast(e.name === 'NotAllowedError' ? 'Error: necesita permiso de micrófono' : 'Error: no se pudo usar el micrófono', 'warning');
  } finally {
    recStarting = false;
  }
}

function setRecordButton(on) {
  const btn = document.getElementById('record-btn');
  btn.classList.toggle('recording', on);
  btn.innerHTML = icon(on ? 'stop' : 'mic');
  btn.setAttribute('aria-label', on ? 'Detener y guardar' : 'Grabar');
  document.getElementById('rec-hint').textContent = on ? 'Pulsa para detener y guardar' : 'Pulsa para grabar';
}

function formatDuration(seconds) {
  return `${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2,'0')}`;
}

// Dibuja la señal real del micrófono
function animateWaveform() {
  if (!state.recordingActive) return;
  const canvas = document.getElementById('waveform-canvas');
  const ctx = canvas.getContext('2d');
  const samples = new Float32Array(recAnalyser.fftSize);
  recAnalyser.getFloatTimeDomainData(samples);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.strokeStyle = '#e8c547';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x < canvas.width; x++) {
    const v = samples[Math.floor(x / canvas.width * samples.length)];
    const y = canvas.height/2 * (1 - Math.max(-1, Math.min(1, v * 2)));
    x === 0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y);
  }
  ctx.stroke();
  requestAnimationFrame(animateWaveform);
}

function endRecording() {
  state.recDuration = Math.round((Date.now() - state.recStartTime) / 1000);
  state.recordingActive = false;
  state.mediaRecorder.stop();
  state.recStream.getTracks().forEach(t => t.stop());
  clearInterval(recInterval);
  setRecordButton(false);
  document.getElementById('rec-time').classList.remove('visible');
  document.getElementById('waveform-canvas').classList.remove('visible');
  document.getElementById('rec-cancel-btn').hidden = true;
}

function stopRecording() {
  if (!state.recordingActive) return;
  endRecording();
}

function cancelRecording() {
  if (!state.recordingActive) return;
  // stop() entrega el audio después: sin esto, la grabación cancelada se guardaba
  state.mediaRecorder.ondataavailable = null;
  state.mediaRecorder.onstop = null;
  endRecording();
  state.recChunks = [];
  toast('Grabación cancelada', 'warning');
}

async function saveRecording() {
  if (!state.recChunks.length) return;
  const nameEl = document.getElementById('rec-name');
  const rec = {
    id: newId(),
    name: nameEl.value.trim() || `Idea-${new Date().toLocaleTimeString()}`,
    songId: document.getElementById('rec-song-assoc').value,
    blob: new Blob(state.recChunks, { type: state.mediaRecorder.mimeType || 'audio/webm' }),
    duration: state.recDuration,
    createdAt: new Date().toISOString(),
  };
  state.recordings.unshift({ ...rec, url: URL.createObjectURL(rec.blob) });
  renderRecordingsList();
  nameEl.value = '';
  try {
    await recDb('readwrite', store => store.put(rec));
    toast(`Grabación “${rec.name}” guardada`, 'success');
  } catch (e) {
    toast('No se pudo guardar: la grabación se perderá al cerrar la página', 'warning');
  }
}

const recordingHtml = r => {
  const linked = state.songs.find(s => s.id === r.songId);
  return `<div class="recording">
    <div class="recording-info"><b>${escHtml(r.name)}</b><span>${formatDuration(r.duration)} · ${new Date(r.createdAt).toLocaleDateString('es-ES')}${linked && !song ? ` · <button class="link" onclick="navigate('songs/${linked.id}')">${escHtml(linked.title || 'Sin título')}</button>` : ''}</span></div>
    <audio controls preload="metadata" src="${r.url}"></audio>
    <button class="icon-btn" onclick="downloadRecording('${r.id}')" aria-label="Descargar grabación">${icon('download')}</button>
    <button class="icon-btn" onclick="deleteRecording('${r.id}')" aria-label="Eliminar grabación">${icon('trash')}</button>
  </div>`;
};

function renderRecordingsList() {
  document.getElementById('recordings-list').innerHTML = state.recordings.map(recordingHtml).join('')
    || '<p class="muted">Aún no hay grabaciones. Graba un riff o una melodía antes de que se te olvide.</p>';
  if (song) renderSongSide();
}

function downloadRecording(id) {
  const r = state.recordings.find(rec => rec.id === id);
  const ext = /mp4/.test(r.blob.type) ? 'm4a' : /ogg/.test(r.blob.type) ? 'ogg' : 'webm';
  downloadBlob(r.blob, `${r.name.replace(/[\\/:*?"<>|]/g, '-')}.${ext}`);
}

async function deleteRecording(id) {
  const rec = state.recordings.find(r => r.id === id);
  if (!confirm(`¿Eliminar la grabación “${rec.name}”? No se puede deshacer.`)) return;
  try {
    await recDb('readwrite', store => store.delete(id));
  } catch (e) {
    toast('No se pudo eliminar la grabación', 'warning');
    return;
  }
  URL.revokeObjectURL(rec.url);
  state.recordings = state.recordings.filter(r => r.id !== id);
  renderRecordingsList();
}

function updateRecorderSongList() {
  const sel = document.getElementById('rec-song-assoc');
  const selected = sel.value;
  sel.innerHTML = '<option value="">Sin asociar</option>' + state.songs.map(s => `<option value="${s.id}">${escHtml(s.title || 'Sin título')}</option>`).join('');
  if (state.songs.some(s => s.id === selected)) sel.value = selected;
}
