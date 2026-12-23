// Navegación y arranque

const PAGES = ['songs','suggester','progressions','recorder','chords','scales','exercises','tuner','metronome','data'];

function navigate(route) {
  if (location.hash !== `#${route}`) history.pushState(null, '', `#${route}`);
  showRoute();
}

// Rutas: #pagina · #songs/<id> · #songs/<id>/guia
function showRoute() {
  const [name, id, mode] = location.hash.slice(1).split('/');
  const page = PAGES.includes(name) ? name : 'songs';
  const previous = document.querySelector('.page.active')?.id.slice(5);
  document.getElementById('more-sheet').classList.remove('open');
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  if (previous !== page) {
    stopPlayback();
    if (previous === 'tuner') stopTuner();
    if (previous === 'exercises' && currentExercise) closeExercise();
  }
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === `page-${page}`));
  document.querySelectorAll('[data-page]').forEach(n => {
    n.classList.toggle('active', n.dataset.page === page);
    if (n.dataset.page === page) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current');
  });
  document.getElementById('more-btn').classList.toggle('active', !document.querySelector(`.tabbar [data-page="${page}"]`));
  document.getElementById('main').scrollTop = 0;
  if (page === 'songs' && id) showSong(id, mode); else if (song) hideSong();
  if (page === 'songs' && !id) renderSongsGrid();
  if (page === 'data') renderDataSummary();
}
window.addEventListener('popstate', showRoute);

document.addEventListener('click', e => {
  const nav = e.target.closest('[data-page]');
  if (nav) navigate(nav.dataset.page);
  // Cerrar diálogos y el menú "Más" al tocar fuera
  if (!e.target.closest('#more-btn, #more-sheet')) document.getElementById('more-sheet').classList.remove('open');
  if (e.target.tagName === 'DIALOG') e.target.close();
});

state.songs = (list => Array.isArray(list) ? list : [])(loadJson('guitaros_songs', [])).map(normalizeSong);
filterChords();
initScales();
initTuner();
initMetronome();
renderExercises();
initSuggester();
initProgressions();
updateRecorderSongList();
setRecordButton(false);
renderRecordingsList();
showRoute();
loadRecordings();
