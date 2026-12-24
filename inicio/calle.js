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
const pantallas = [...document.querySelectorAll('.pantalla')];
const prepararVideo = (pantalla) => {
  const video = pantalla.querySelector('video');
  const boton = pantalla.querySelector('.reproducir');
  const dura = pantalla.querySelector('.dura');
  const sonido = pantalla.querySelector('.sonido');
  const aviso = pantalla.querySelector('.estado-video');
  const etiquetaDura = dura.textContent;
  const panelContenedor = pantalla.closest('.vista');
  const fuente = video.querySelector('source');

  // Native controls stay in the HTML for visitors without JS, and appear once playback starts.
  video.controls = false;
  pantalla.dataset.estado = 'listo';

  const restaurar = (mensaje = '') => {
    pantalla.dataset.estado = mensaje ? 'error' : 'listo';
    delete pantalla.dataset.espera;
    video.controls = false;
    boton.hidden = false;
    boton.removeAttribute('aria-busy');
    dura.textContent = mensaje ? 'Reintentar' : etiquetaDura;
    sonido.hidden = true;
    aviso.textContent = mensaje;
    aviso.hidden = !mensaje;
  };

  const iniciar = () => {
    if (pantalla.dataset.estado === 'cargando') return;
    for (const otra of pantallas) {
      const v = otra.querySelector('video');
      if (v !== video && !v.paused) v.pause();
    }
    aviso.hidden = true;
    sonido.hidden = true;
    pantalla.dataset.estado = 'cargando';
    boton.setAttribute('aria-busy', 'true');
    dura.textContent = 'Cargando…';
    video.controls = true;
    if (video.ended) video.currentTime = 0;
    if (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) video.load();
    const promesa = video.play();
    if (!promesa) return;
    promesa.catch((err) => {
      if (err?.name === 'AbortError' || panelContenedor.hidden) {
        restaurar();
        return;
      }
      if (err?.name === 'NotAllowedError') {
        // If the browser blocks sound, start muted with Spanish captions and offer one-tap unmute.
        video.muted = true;
        for (const pista of video.textTracks) {
          if (pista.kind === 'captions' || pista.kind === 'subtitles') pista.mode = 'showing';
        }
        const silencio = video.play();
        if (silencio) {
          silencio
            .then(() => {
              sonido.hidden = false;
            })
            .catch(() => restaurar('No se pudo reproducir el video. Toca para intentar otra vez.'));
        }
        return;
      }
      restaurar('No se pudo cargar el video. Toca para intentar otra vez.');
    });
  };

  boton.addEventListener('click', iniciar);
  sonido.addEventListener('click', () => {
    video.muted = false;
    sonido.hidden = true;
    if (video.paused) video.play().catch(() => {});
  });
  video.addEventListener('playing', () => {
    const enfocado = document.activeElement === boton;
    pantalla.dataset.estado = 'sonando';
    delete pantalla.dataset.espera;
    boton.hidden = true;
    boton.removeAttribute('aria-busy');
    dura.textContent = etiquetaDura;
    aviso.hidden = true;
    if (enfocado) video.focus({ preventScroll: true });
  });
  video.addEventListener('waiting', () => {
    if (!video.paused && pantalla.dataset.estado === 'sonando') pantalla.dataset.espera = '1';
  });
  video.addEventListener('canplay', () => {
    delete pantalla.dataset.espera;
  });
  video.addEventListener('pause', () => {
    delete pantalla.dataset.espera;
    if (pantalla.dataset.estado === 'cargando') restaurar();
  });
  video.addEventListener('volumechange', () => {
    if (!video.muted) sonido.hidden = true;
  });
  video.addEventListener('ended', () => {
    if (!document.fullscreenElement) restaurar();
  });
  const alFallar = () => {
    if (pantalla.dataset.estado === 'cargando' || pantalla.dataset.estado === 'sonando') {
      restaurar('No se pudo cargar el video. Toca para intentar otra vez.');
    }
  };
  video.addEventListener('error', alFallar);
  fuente?.addEventListener('error', alFallar);

  pantalla._restaurarSiSinEmpezar = () => {
    if (pantalla.dataset.estado === 'cargando' || (video.currentTime === 0 && video.paused)) {
      restaurar();
    }
  };
};
for (const pantalla of pantallas) prepararVideo(pantalla);

const pestanas = [...document.querySelectorAll('[role="tab"]')];
const panel = (tab) => document.getElementById(tab.id.replace('tab-', 'ver-'));
function elegir(tab, { enfocar = false, directo = false } = {}) {
  if (tab.getAttribute('aria-selected') === 'true' && !panel(tab).hidden) {
    if (enfocar) tab.focus({ preventScroll: true });
    return;
  }
  const cambiar = () => {
    for (const t of pestanas) {
      const si = t === tab;
      t.setAttribute('aria-selected', String(si));
      t.tabIndex = si ? 0 : -1;
      const p = panel(t);
      const video = p.querySelector('video');
      if (si) {
        // The picture of a panel is asked for when it opens.
        video.poster ||= video.dataset.poster;
        p.hidden = false;
      } else {
        video.pause();
        p.querySelector('.pantalla')?._restaurarSiSinEmpezar?.();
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
