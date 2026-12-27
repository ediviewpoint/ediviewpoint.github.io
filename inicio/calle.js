// Day and night, the pause of the street, who comes out to greet and the windows of each business.
const calle = document.querySelector('.calle');
const meta = document.querySelector('meta[name="color-scheme"]');
const oscuro = matchMedia('(prefers-color-scheme: dark)');
const guardar = (valor) => {
  try {
    if (valor) localStorage.setItem('color-scheme', valor);
    else localStorage.removeItem('color-scheme');
  } catch {
    // Without storage the choice lasts for this visit.
  }
};

const tema = document.querySelector('.tema');
tema.hidden = false;
tema.addEventListener('click', () => {
  const ahora = meta.content === 'light dark' ? (oscuro.matches ? 'dark' : 'light') : meta.content;
  const otro = ahora === 'dark' ? 'light' : 'dark';
  // Going back to what the system prefers removes the choice, so later changes are followed.
  const propio = otro !== (oscuro.matches ? 'dark' : 'light');
  meta.content = propio ? otro : 'light dark';
  guardar(propio ? otro : null);
});
addEventListener('storage', (e) => {
  if (e.key === 'color-scheme') meta.content = e.newValue ?? 'light dark';
});

const pausa = document.querySelector('.pausa');
pausa.hidden = false;
pausa.addEventListener('click', () => {
  pausa.textContent = calle.classList.toggle('quieta') ? 'Mover la calle' : 'Detener el movimiento';
});

// What is out of sight stays still, so that the page does not work for nobody.
const vista = new IntersectionObserver((vistos) => {
  for (const { target, isIntersecting } of vistos) target.classList.toggle('fuera', !isIntersecting);
}, { rootMargin: '60px' });
for (const parte of document.querySelectorAll('.local, .pista, .teleferico')) vista.observe(parte);

// Now and then somebody who is in sight opens the door and greets. Each one rests a while before coming out again.
const locales = [...document.querySelectorAll('.local')];
const menos = matchMedia('(prefers-reduced-motion: reduce)');
const cerca = new Set();
const ultima = new Map();
const ojo = new IntersectionObserver((vistos) => {
  for (const { target, isIntersecting } of vistos) cerca[isIntersecting ? 'add' : 'delete'](target);
}, { threshold: 0.6 });
for (const local of locales) ojo.observe(local);
function saludar() {
  if (document.hidden || menos.matches || calle.classList.contains('quieta')) return;
  const ahora = performance.now();
  const libres = locales.filter((l) => cerca.has(l) && ahora - (ultima.get(l) ?? -9000) >= 9000);
  if (!libres.length) return;
  const local = libres[Math.floor(Math.random() * libres.length)];
  ultima.set(local, ahora);
  local.classList.add('visita');
  setTimeout(() => local.classList.remove('visita'), 3600);
}
setTimeout(saludar, 700);
setInterval(saludar, 1900);

// Each video starts when tapped or clicked anywhere on its poster, with sound.
const reloj = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const FALLO = 'No se pudo cargar el video. Toca para intentar otra vez.';
function prepararVideo(pantalla) {
  const video = pantalla.querySelector('video');
  const boton = pantalla.querySelector('.reproducir');
  const dura = pantalla.querySelector('.dura');
  const sonido = pantalla.querySelector('.sonido');
  const aviso = pantalla.querySelector('.estado-video');
  const [nombre, entera] = [boton.getAttribute('aria-label'), dura.textContent];
  // Where the person left the video, and which attempt is the current one: the answers of older attempts are ignored.
  let desde = 0;
  let intento = 0;

  const poner = (estado) => {
    pantalla.dataset.estado = estado;
    delete pantalla.dataset.espera;
    const tapado = estado !== 'sonando';
    // The control that has the focus is about to go away: the one that takes its place receives it.
    const enfocado = pantalla.contains(document.activeElement);
    boton.hidden = !tapado;
    boton.setAttribute('aria-busy', String(estado === 'cargando'));
    // Native controls stay in the HTML for visitors without JS, and appear once playback starts.
    video.controls = !tapado;
    if (enfocado) (tapado ? boton : video).focus({ preventScroll: true });
    if (tapado) sonido.hidden = true;
    const texto = { cargando: 'Cargando…', error: 'Reintentar' }[estado] ?? (desde ? `Seguir en ${reloj(desde)}` : entera);
    dura.textContent = texto;
    boton.setAttribute('aria-label', texto === entera ? nombre : `${texto}, ${nombre}`);
    aviso.textContent = estado === 'error' ? FALLO : '';
    aviso.hidden = estado !== 'error';
  };

  // Back to the poster. Setting the address again lets go of the connection: a paused video keeps its own, and over
  // HTTP/1.1 a browser only opens six for the whole site, so the seventh video never started.
  const volver = (estado = 'listo') => {
    if (pantalla.dataset.estado === 'listo' && estado === 'listo') return;
    intento += 1;
    desde = video.ended ? 0 : video.currentTime || desde;
    if (desde < 3) desde = 0;
    const { src } = video;
    video.removeAttribute('src');
    video.src = src;
    poner(estado);
  };

  const iniciar = async () => {
    if (pantalla.dataset.estado === 'cargando') return;
    intento += 1;
    const este = intento;
    poner('cargando');
    try {
      await video.play().catch((error) => {
        if (error.name !== 'NotAllowedError' || video.muted) throw error;
        // The browser does not allow sound: it starts muted and with captions.
        video.muted = true;
        for (const pista of video.textTracks) pista.mode = 'showing';
        return video.play();
      });
      if (este === intento) sonido.hidden = !video.muted;
    } catch (error) {
      // Somebody stopped it before it started, or it could not be loaded.
      if (este === intento) volver(error.name === 'AbortError' && !video.error ? 'listo' : 'error');
    }
  };

  boton.addEventListener('click', iniciar);
  sonido.addEventListener('click', () => {
    video.muted = false;
    video.focus({ preventScroll: true });
  });
  video.addEventListener('volumechange', () => {
    if (!video.muted) sonido.hidden = true;
  });
  video.addEventListener('loadedmetadata', () => {
    if (desde) video.currentTime = desde;
  });
  video.addEventListener('playing', () => {
    if (pantalla.dataset.estado !== 'sonando') poner('sonando');
    delete pantalla.dataset.espera;
  });
  video.addEventListener('waiting', () => {
    if (!video.paused && pantalla.dataset.estado === 'sonando') pantalla.dataset.espera = '1';
  });
  video.addEventListener('pause', () => {
    delete pantalla.dataset.espera;
  });
  // The connection went away in the middle: it goes on from the same second.
  video.addEventListener('error', () => {
    if (pantalla.dataset.estado === 'sonando') volver('error');
  });
  // The last picture has words under the button, so the poster comes back. In full screen, when the person leaves it.
  const alAcabar = () => {
    if (video.ended && !document.fullscreenElement && !video.webkitDisplayingFullscreen) volver();
  };
  for (const e of ['ended', 'fullscreenchange', 'webkitendfullscreen']) video.addEventListener(e, alAcabar);

  poner('listo');
  return volver;
}
const soltar = new Map([...document.querySelectorAll('.pantalla')].map((p) => [p.closest('.vista'), prepararVideo(p)]));

const pestanas = [...document.querySelectorAll('[role="tab"]')];
const panel = (tab) => document.getElementById(tab.id.replace('tab-', 'ver-'));
function elegir(tab, { enfocar = false, directo = false } = {}) {
  if (tab.getAttribute('aria-selected') === 'true' && !panel(tab).hidden) {
    if (enfocar) tab.focus({ preventScroll: true });
    return;
  }
  // The sound stops at once: the transition can take a moment to begin.
  for (const t of pestanas) panel(t).querySelector('video').pause();
  const cambiar = () => {
    for (const t of pestanas) {
      const si = t === tab;
      t.setAttribute('aria-selected', String(si));
      t.tabIndex = si ? 0 : -1;
      const p = panel(t);
      if (si) {
        // The picture of a panel is asked for when it opens.
        const video = p.querySelector('video');
        video.poster ||= video.dataset.poster;
        p.hidden = false;
      } else {
        soltar.get(p)();
        p.setAttribute('hidden', 'until-found');
      }
    }
  };
  if (!directo && !menos.matches && document.startViewTransition) {
    const transicion = document.startViewTransition(cambiar);
    transicion.ready.catch(() => {});
    transicion.finished.catch(() => {});
    transicion.updateCallbackDone.catch(() => {});
  } else {
    cambiar();
  }
  if (enfocar) tab.focus({ preventScroll: true });
  tab.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' });
}
for (const [i, tab] of pestanas.entries()) {
  tab.addEventListener('click', () => elegir(tab));
  tab.addEventListener('keydown', (e) => {
    const paso = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: pestanas.length - 1 }[e.key];
    if (paso === undefined) return;
    e.preventDefault();
    elegir(pestanas.at(paso % pestanas.length), { enfocar: true });
  });
  // The search of the browser (or opening a #ver-... link) can land inside a panel that is not shown.
  panel(tab).addEventListener('beforematch', () => elegir(tab, { directo: true }));
}

// An address such as #ver-sabor360 opens that business: the profile and the demos link to it.
function deLaDireccion() {
  const tab = pestanas.find((t) => `#${panel(t).id}` === location.hash);
  if (!tab) return;
  elegir(tab, { directo: true });
  panel(tab).scrollIntoView();
}
addEventListener('hashchange', deLaDireccion);
deLaDireccion();
