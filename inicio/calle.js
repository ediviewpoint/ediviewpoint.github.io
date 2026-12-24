// Day and night, the pause of the street and the windows of each business.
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

const pestanas = [...document.querySelectorAll('[role="tab"]')];
const panel = (tab) => document.getElementById(tab.id.replace('tab-', 'ver-'));
function elegir(tab, enfocar) {
  const cambiar = () => {
    for (const t of pestanas) {
      const si = t === tab;
      t.setAttribute('aria-selected', String(si));
      t.tabIndex = si ? 0 : -1;
      const video = panel(t).querySelector('video');
      if (si) {
        // The picture of a panel is asked for when it opens. With loading="lazy" as well, Chrome never asked for it.
        video.poster ||= video.dataset.poster;
        panel(t).hidden = false;
      } else {
        video.pause();
        panel(t).setAttribute('hidden', 'until-found');
      }
    }
  };
  if (document.startViewTransition) document.startViewTransition(cambiar);
  else cambiar();
  if (enfocar) tab.focus({ preventScroll: true });
  tab.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' });
}
for (const [i, tab] of pestanas.entries()) {
  tab.addEventListener('click', () => elegir(tab));
  tab.addEventListener('keydown', (e) => {
    const paso = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: pestanas.length - 1 }[e.key];
    if (paso === undefined) return;
    e.preventDefault();
    elegir(pestanas.at(paso % pestanas.length), true);
  });
  // The search of the browser can land inside a panel that is not shown.
  panel(tab).addEventListener('beforematch', () => elegir(tab));
}

// An address such as #ver-sabor360 opens that business: the profile and the demos link to it.
function deLaDireccion() {
  const tab = pestanas.find((t) => `#${panel(t).id}` === location.hash);
  if (!tab) return;
  elegir(tab);
  panel(tab).scrollIntoView();
}
addEventListener('hashchange', deLaDireccion);
deLaDireccion();
