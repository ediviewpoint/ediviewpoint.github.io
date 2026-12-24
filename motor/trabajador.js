// Keeps the real API of one system running in its own thread of the browser.
import { loadPyodide } from './pyodide.mjs';

const consulta = new URL(self.location.href).searchParams;
const sistema = consulta.get('s');
const version = consulta.get('v');
const AQUI = new URL('./', self.location.href).href;
const PESOS = JSON.parse(consulta.get('p'));
const total = Object.values(PESOS).reduce((a, b) => a + b, 0);
const bajado = {};
const red = self.fetch.bind(self);
let motor = null;

const decir = (tipo, datos = {}, pasar = []) => self.postMessage({ tipo, ...datos }, pasar);

/** Big files are kept in the browser, so only the first visit downloads them. */
async function traer(nombre, url) {
  const caja = await caches.open(`motor-${version}`).catch(() => null);
  const guardado = await caja?.match(url);
  if (guardado) {
    bajado[nombre] = PESOS[nombre];
    decir('avance', { parte: Object.values(bajado).reduce((a, b) => a + b, 0) / total });
    return guardado.arrayBuffer();
  }
  const r = await red(url);
  if (!r.ok) throw new Error(`No se pudo descargar ${nombre} (${r.status})`);
  const partes = [];
  let leido = 0;
  for (const lector = r.body.getReader(); ; ) {
    const { done, value } = await lector.read();
    if (done) break;
    partes.push(value);
    leido += value.length;
    bajado[nombre] = Math.min(leido, PESOS[nombre]);
    decir('avance', { parte: Object.values(bajado).reduce((a, b) => a + b, 0) / total });
  }
  const todo = new Blob(partes);
  await caja?.put(url, new Response(todo)).catch(() => {});
  return todo.arrayBuffer();
}

const abrirGz = (datos) => new Response(new Blob([datos]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();

/* What each visitor changes stays in their browser until the next day. */
const cajon = () => new Promise((ok, mal) => {
  const p = indexedDB.open('ediviewpoint-demos', 1);
  p.onupgradeneeded = () => p.result.createObjectStore('datos');
  p.onsuccess = () => ok(p.result);
  p.onerror = () => mal(p.error);
});
async function enCajon(modo, hacer) {
  try {
    const base = await cajon();
    return await new Promise((ok, mal) => {
      const p = hacer(base.transaction('datos', modo).objectStore('datos'));
      p.onsuccess = () => ok(p.result);
      p.onerror = () => mal(p.error);
    });
  } catch {
    return undefined; // Private windows may refuse storage: the demo works the same.
  }
}
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' });

function archivos(fs, carpeta) {
  return fs.readdir(carpeta).filter((n) => n !== '.' && n !== '..').flatMap((n) => {
    const ruta = `${carpeta}/${n}`;
    return fs.isDir(fs.stat(ruta).mode) ? archivos(fs, ruta) : [[ruta, fs.readFile(ruta)]];
  });
}

let ocupados = 0;
let espera = 0;
function guardarPronto(py) {
  clearTimeout(espera);
  espera = setTimeout(() => {
    if (ocupados) return guardarPronto(py);
    const paquete = { version, dia: hoy(), archivos: archivos(py.FS, '/datos'), galletas: motor.exportar() };
    enCajon('readwrite', (t) => t.put(paquete, sistema));
  }, 700);
}

async function encender() {
  const [wasm, base, libros, codigo] = await Promise.all([
    traer('pyodide.wasm.gz', `${AQUI}pyodide.wasm.gz`).then(abrirGz),
    traer('python_stdlib.zip', `${AQUI}python_stdlib.zip`),
    traer('python.zip', `${AQUI}python.zip`),
    traer('sistema.zip', new URL(`../${sistema}/sistema.zip`, AQUI).href),
  ]);
  decir('paso', { texto: 'Encendiendo el sistema' });
  self.fetch = (entrada, opciones) => {
    const url = String(entrada?.url ?? entrada);
    if (url.endsWith('pyodide.asm.wasm')) return Promise.resolve(new Response(wasm, { headers: { 'content-type': 'application/wasm' } }));
    if (url.endsWith('python_stdlib.zip')) return Promise.resolve(new Response(base));
    return red(entrada, opciones);
  };
  const py = await loadPyodide({ indexURL: AQUI });
  py.unpackArchive(libros, 'zip', { extractDir: '/' });
  py.unpackArchive(codigo, 'zip', { extractDir: '/sistema' });
  const previo = await enCajon('readonly', (t) => t.get(sistema));
  const sirve = previo?.version === version && previo?.dia === hoy();
  if (sirve) {
    for (const [ruta, datos] of previo.archivos) {
      py.FS.mkdirTree(ruta.slice(0, ruta.lastIndexOf('/')));
      py.FS.writeFile(ruta, datos);
    }
  }
  decir('paso', { texto: sirve ? 'Abriendo lo que dejaste' : 'Creando los datos de ejemplo' });
  await py.runPythonAsync("import sys; sys.path.insert(0, '/sistema'); import motor");
  motor = py.pyimport('motor');
  await motor.encender((evento) => decir('evento', { evento }));
  if (sirve) motor.importar(previo.galletas);
  else await motor.entrar(consulta.get('c'));
  guardarPronto(py);
  return py;
}

const listo = encender();
listo.then(() => decir('listo'), (e) => decir('fallo', { detalle: String(e?.message ?? e).slice(-600) }));

self.onmessage = async ({ data }) => {
  if (data.tipo === 'reiniciar') {
    await enCajon('readwrite', (t) => t.delete(sistema));
    clearTimeout(espera);
    return decir('reiniciado');
  }
  const { n, metodo, ruta, cabeceras, cuerpo } = data;
  try {
    const py = await listo;
    ocupados += 1;
    const respuesta = await motor.atender(metodo, ruta, cabeceras, cuerpo ? new Uint8Array(cuerpo) : null);
    const [estado, vuelta, bytes] = respuesta.toJs();
    respuesta.destroy();
    ocupados -= 1;
    const salida = bytes.slice().buffer;
    decir('respuesta', { n, estado, cabeceras: vuelta, cuerpo: salida }, [salida]);
    if (metodo !== 'GET') guardarPronto(py);
  } catch (e) {
    ocupados = Math.max(0, ocupados - 1);
    console.error(e);
    const cuerpo = new TextEncoder().encode(JSON.stringify({ detail: 'La demo tuvo un problema. Recarga la página' })).buffer;
    decir('respuesta', { n, estado: 500, cabeceras: '[["content-type","application/json"]]', cuerpo });
  }
};
