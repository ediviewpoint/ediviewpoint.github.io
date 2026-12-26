/* Gives each system its own server inside the browser: no account, no shared data. */
(() => {
  const yo = document.currentScript;
  const { sistema, nombre, color, tinta, repo, clave, version, pesos } = yo.dataset;
  const base = new URL('./', yo.src).href;
  const red = window.fetch.bind(window);
  const pendientes = new Map();
  const oyentes = new Set();
  let numero = 0;
  let encendido = false;
  let roto = false;
  let ultimo = 0;
  // The public page opens at once with a copy of its content, and the engine starts behind it.
  const portada = location.pathname.replace(/\/(index\.html)?$/, '') === `/${sistema}`;

  const obrero = new Worker(`${base}trabajador.js?${new URLSearchParams({ s: sistema, v: version, p: pesos, c: clave })}`, { type: 'module' });

  /* ---------- The page asks as always, and the answer comes from the same browser ---------- */
  window.fetch = async (entrada, opciones) => {
    const pedido = new Request(entrada, opciones);
    const url = new URL(pedido.url);
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return red(entrada, opciones);
    if (portada && !encendido && url.pathname === '/api/v1/public/site') return red(`/${sistema}/site.json?v=${version}`);
    if (!encendido && !url.pathname.includes('/auth/')) mostrarEspera();
    const cuerpo = ['GET', 'HEAD'].includes(pedido.method) ? null : await pedido.arrayBuffer();
    const n = ++numero;
    const respuesta = new Promise((ok) => pendientes.set(n, ok));
    obrero.postMessage({ tipo: 'pedido', n, metodo: pedido.method, ruta: url.pathname + url.search, cabeceras: JSON.stringify([...pedido.headers]), cuerpo }, cuerpo ? [cuerpo] : []);
    const r = await respuesta;
    return new Response([204, 304].includes(r.estado) ? null : r.cuerpo, { status: r.estado, headers: JSON.parse(r.cabeceras) });
  };
  window.EventSource = class extends EventTarget {
    constructor(url) {
      super();
      this.url = url;
      this.readyState = 1;
      this.onmessage = null;
      oyentes.add(this);
    }
    close() {
      this.readyState = 2;
      oyentes.delete(this);
    }
  };

  // Pictures do not go through fetch, so theirs are asked here and shown from memory.
  const poner = HTMLImageElement.prototype.setAttribute;
  const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  const mostrar = (imagen, valor) => window.fetch(valor).then(async (r) => r.ok && poner.call(imagen, 'src', URL.createObjectURL(await r.blob())));
  const propia = (valor) => String(valor).startsWith('/api/');
  HTMLImageElement.prototype.setAttribute = function (nombre, valor) {
    if (nombre === 'src' && propia(valor)) mostrar(this, valor);
    else poner.call(this, nombre, valor);
  };
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    ...src,
    set(valor) {
      if (propia(valor)) mostrar(this, valor);
      else src.set.call(this, valor);
    },
  });

  /* ---------- Loading screen ---------- */
  const estilo = document.createElement('style');
  estilo.textContent = `
    @font-face{font-family:letrero-${sistema};src:url(/inicio/letras/${sistema}.woff2) format("woff2");font-weight:100 900}
    #demo-carga{--p:0;--adentro:light-dark(#ffe9b8,#ffd98a);--taller:light-dark(#1c2026,#5b4720);position:fixed;inset:0;z-index:2147483000;display:grid;grid-template-rows:minmax(0,1.35fr) minmax(max-content,1fr);background:light-dark(#bfe3f2,#141b33);color:light-dark(#15202b,#f4f6f8);font:16px/1.5 system-ui,sans-serif;transition:opacity .35s,visibility .35s}
    #demo-carga[data-fin]{opacity:0;visibility:hidden}
    #demo-carga svg{display:block;place-self:end center;height:min(100%,330px);width:auto;max-width:86vw}
    #demo-carga .vidrio{fill:light-dark(#d3ecf7,#ffd98a)}
    #demo-carga .hueco-d .hoja{transform:scaleX(calc(1 - .84*var(--p)));transition:transform .5s ease-out}
    #demo-carga>div{box-sizing:border-box;border-top:5px solid light-dark(#c9c4b8,#465066);background:light-dark(#e4dfd3,#2a3140);padding:22px max(22px,50vw - 215px);text-align:center}
    #demo-carga h1{margin:0;font:700 28px/1.15 system-ui,sans-serif;letter-spacing:-.02em;color:inherit}
    #demo-carga p{margin:8px 0 0;color:light-dark(#45515e,#b9c4d2)}
    #demo-barra{height:8px;border-radius:99px;background:light-dark(#15202b24,#ffffff24);margin:20px 0 14px;overflow:hidden}
    #demo-barra i{display:block;height:100%;width:100%;border-radius:99px;background:light-dark(#15202b,#ffd98a);transform-origin:left;transform:scaleX(max(.02,var(--p)));transition:transform .5s ease-out}
    #demo-carga a,#demo-carga button{display:inline-block;margin:20px 6px 0;padding:10px 18px;border-radius:10px;border:0;background:${color};color:${tinta};font:600 15px system-ui,sans-serif;text-decoration:none;cursor:pointer}
    #demo-espera{position:fixed;inset:auto auto 18px 50%;translate:-50% 0;margin:0;overflow:hidden;padding:12px 22px;border:0;border-radius:12px;background:#0b0e13;color:#f4f6f8;font:600 15px system-ui,sans-serif;box-shadow:0 14px 40px rgb(0 0 0/.4)}
    #demo-espera i{position:absolute;inset:auto 0 0;height:4px;background:${color};transform-origin:left;transition:transform .4s ease-out}
    #demo-boton{position:fixed;right:16px;bottom:16px;z-index:45;width:46px;height:46px;padding:0;border:0;border-radius:14px;background:none;cursor:pointer;filter:drop-shadow(0 6px 16px rgb(0 0 0/.35));transition:transform .18s}
    #demo-boton:hover{transform:translateY(-2px)}
    #demo-boton img{width:46px;height:46px;display:block}
    #demo-menu{position:fixed;inset:auto 16px 72px auto;z-index:46;width:min(310px,calc(100vw - 32px));margin:0;padding:18px;border:1px solid #ffffff26;border-radius:16px;background:#10151c;color:#f4f6f8;font:15px/1.5 system-ui,sans-serif;box-shadow:0 24px 60px rgb(0 0 0/.45)}
    #demo-menu p{margin:0 0 12px;color:#c3ccd6}
    #demo-menu a,#demo-menu button{display:block;width:100%;box-sizing:border-box;margin-top:8px;padding:10px 14px;border:1px solid #ffffff26;border-radius:10px;background:none;color:#fff;font:600 15px system-ui,sans-serif;text-align:left;text-decoration:none;cursor:pointer}
    #demo-menu a:first-of-type{background:${color};border-color:${color};color:${tinta}}
    #demo-menu a:hover,#demo-menu button:hover{border-color:#ffffff66}
    #demo-menu [hidden]{display:none}
    footer:has(a[href*="reclamos"]){padding-right:84px!important}
    @media (prefers-reduced-motion:reduce){#demo-carga,#demo-carga .hoja,#demo-barra i,#demo-boton{transition:none}}
    @media print{#demo-espera,#demo-boton,#demo-menu,#demo-carga{display:none!important}}`;
  document.head.append(estilo);

  const carga = document.createElement('div');
  carga.id = 'demo-carga';
  carga.setAttribute('role', 'status');
  carga.innerHTML = `<span></span><div><h1>Abriendo ${nombre}</h1><p data-texto>Descargando el sistema completo</p><div id="demo-barra"><i></i></div><p data-nota style="font-size:14px">La primera vez descarga unos 18 MB y puede tardar medio minuto. Después abre más rápido.</p></div>`;
  // Day or night, as it was left in the street.
  try {
    carga.style.colorScheme = localStorage.getItem('color-scheme') ?? 'light dark';
  } catch {
    carga.style.colorScheme = 'light dark';
  }
  // The shop itself, whose door opens as the system starts.
  red(`/inicio/locales/${sistema}.svg`).then(async (r) => {
    if (r.ok) carga.firstChild.outerHTML = await r.text();
  }, () => {});
  if (!portada) document.documentElement.append(carga);

  // On the public page, only who books before the engine is ready sees that it is starting.
  const espera = document.createElement('div');
  espera.id = 'demo-espera';
  espera.setAttribute('role', 'status');
  espera.popover = 'manual';
  espera.innerHTML = '<span></span><i></i>';
  function mostrarEspera() {
    if (!portada || espera.isConnected) return;
    document.documentElement.append(espera);
    espera.showPopover?.();
  }
  const texto = carga.querySelector('[data-texto]');
  const barra = (parte) => {
    ultimo = Math.max(ultimo, parte);
    carga.style.setProperty('--p', ultimo);
    espera.firstChild.textContent = `Preparando la demo, ${Math.round(ultimo * 100)}%`;
    espera.lastChild.style.transform = `scaleX(${ultimo})`;
  };

  function boton() {
    const abrir = document.createElement('button');
    abrir.id = 'demo-boton';
    abrir.type = 'button';
    abrir.setAttribute('aria-label', 'Sobre esta demo');
    abrir.innerHTML = '<img src="/logo.svg" alt="">';
    const menu = document.createElement('div');
    menu.id = 'demo-menu';
    menu.popover = 'auto';
    menu.innerHTML = `<p>Este es el sistema completo y funciona dentro de tu navegador. Los datos son inventados, y WhatsApp, los cobros QR y las facturas del SIAT están simulados.</p><a href="/">Volver a la calle</a><a href="/#ver-${sistema}">Ver el video</a><button type="button" data-otro></button>${repo ? `<a href="https://github.com/ediviewpoint/${repo}" target="_blank" rel="noopener">Ver el código en GitHub</a>` : ''}<button type="button" data-perfil>Probar con otro perfil</button><button type="button" data-cero>Empezar de nuevo</button>`;
    menu.querySelector('[data-cero]').onclick = () => obrero.postMessage({ tipo: 'reiniciar' });
    menu.querySelector('[data-perfil]').onclick = () => {
      menu.hidePopover();
      document.querySelector('[aria-label="Cerrar sesión"]')?.click();
    };
    const enPanel = () => location.pathname.startsWith(`/${sistema}/dashboard`);
    menu.querySelector('[data-otro]').onclick = () => {
      menu.hidePopover();
      window.next.router.push(enPanel() ? '/' : '/dashboard');
    };
    menu.addEventListener('beforetoggle', () => {
      menu.querySelector('[data-otro]').textContent = enPanel() ? 'Ver la página para clientes' : 'Abrir el panel del negocio';
      menu.querySelector('[data-perfil]').hidden = !document.querySelector('[aria-label="Cerrar sesión"]');
    });
    abrir.popoverTargetElement = menu;
    document.documentElement.append(menu, abrir);
  }

  obrero.onmessage = ({ data }) => {
    if (data.tipo === 'respuesta') {
      pendientes.get(data.n)?.(data);
      pendientes.delete(data.n);
    } else if (data.tipo === 'evento') {
      for (const o of oyentes) {
        const aviso = new MessageEvent('message', { data: data.evento });
        o.onmessage?.(aviso);
        o.dispatchEvent(aviso);
      }
    } else if (roto) encendido ||= data.tipo === 'listo';
    else if (data.tipo === 'avance') barra(data.parte * 0.7);
    else if (data.tipo === 'paso') {
      texto.textContent = data.texto;
      barra(data.texto.startsWith('Encendiendo') ? 0.8 : 0.92);
    } else if (data.tipo === 'listo') {
      encendido = true;
      barra(1);
      carga.dataset.fin = '';
      setTimeout(() => carga.remove(), 500);
      espera.remove();
      boton();
      window.dispatchEvent(new Event('demo:lista'));
    } else if (data.tipo === 'reiniciado') location.href = `/${sistema}/dashboard`;
    else if (data.tipo === 'fallo' && !encendido) fallar(data.detalle);
  };
  function fallar(detalle, aviso = 'Este navegador no pudo abrir el sistema. Prueba con Chrome, Edge o Firefox actualizado, o mira su video.') {
    if (roto) return;
    roto = true;
    delete carga.dataset.fin;
    if (!carga.isConnected) {
      espera.remove();
      document.documentElement.append(carga);
    }
    console.error('demo', detalle);
    carga.querySelector('h1').textContent = `${nombre} no terminó de abrir`;
    texto.textContent = aviso;
    carga.querySelector('#demo-barra').remove();
    carga.querySelector('[data-nota]').remove();
    texto.parentElement.insertAdjacentHTML('beforeend', `<button type="button" onclick="location.reload()">Intentar otra vez</button><a href="/#ver-${sistema}">Ver el video</a>`);
  }
  obrero.onerror = (e) => encendido || fallar(e.message);

  // Without one of its files the page stays blank: it is asked for again by itself, and the second time it says so.
  addEventListener('error', ({ target }) => {
    if (document.readyState === 'complete' || !target?.src?.includes('/_next/')) return;
    const antes = Number(sessionStorage.getItem('demo-recarga') ?? 0);
    if (Date.now() - antes < 30000) return void fallar(`no llegó ${target.src}`, 'Un archivo de la página no llegó. Revisa tu conexión y vuelve a intentarlo.');
    sessionStorage.setItem('demo-recarga', String(Date.now()));
    location.reload();
  }, true);
})();
