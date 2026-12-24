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

// A private repository would answer "not found", so its link waits until it opens to everyone.
async function abrirCodigo(vista) {
  const enlace = vista.querySelector('.codigo[hidden]');
  if (!enlace) return;
  const r = await fetch(enlace.href.replace('github.com', 'api.github.com/repos')).catch(() => null);
  enlace.hidden = !r?.ok;
}

const pestanas = [...document.querySelectorAll('[role="tab"]')];
function elegir(tab, enfocar) {
  abrirCodigo(document.getElementById(tab.getAttribute('aria-controls')));
  const cambiar = () => {
    for (const t of pestanas) {
      const si = t === tab;
      t.setAttribute('aria-selected', String(si));
      t.tabIndex = si ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !si;
    }
  };
  if (document.startViewTransition) document.startViewTransition(cambiar);
  else cambiar();
  if (enfocar) tab.focus();
  tab.scrollIntoView({ block: 'nearest', inline: 'center' });
}
for (const [i, tab] of pestanas.entries()) {
  tab.addEventListener('click', () => elegir(tab));
  tab.addEventListener('keydown', (e) => {
    const paso = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: pestanas.length - 1 }[e.key];
    if (paso === undefined) return;
    e.preventDefault();
    elegir(pestanas.at(paso % pestanas.length), true);
  });
}
