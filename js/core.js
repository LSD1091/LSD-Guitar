// Estado y utilidades compartidas

function loadJson(key, fallback) {
  const raw = localStorage.getItem(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) ?? fallback;
  } catch (e) {
    localStorage.setItem(`${key}_danado`, raw); // se conserva por si se puede recuperar
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    toast('No se pudo guardar: almacenamiento lleno o bloqueado', 'warning');
    return false;
  }
}

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
// Los id acaban dentro de atributos HTML: solo se aceptan caracteres seguros
const cleanId = id => /^(string|number)$/.test(typeof id) && /^[\w-]+$/.test(id) ? String(id) : newId();
const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;

const state = {
  songs: [],
  recordings: [], // se cargan desde IndexedDB
  a4: 440,
  recordingActive: false, mediaRecorder: null, recChunks: [], recStartTime: null, recStream: null,
};

function toast(msg, type='info') {
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  // Un <dialog> abierto tapa el resto de la página: el aviso va dentro
  (document.querySelector('dialog[open]') || document.body).appendChild(t);
  setTimeout(() => t.remove(), 3500);
}
