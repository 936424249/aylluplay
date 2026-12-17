// =====================================================================
//  Experiencia SIN RED (Actividad 24)
//  1. Banda visible arriba cuando se pierde la conexión.
//  2. Borradores: todo formulario guarda lo escrito en este dispositivo;
//     si la persona vuelve a la página, se le ofrece recuperarlo.
//  3. Envíos pendientes (PWA): si un "Guardar" no salió por falta de red, queda
//     en una cola de IndexedDB y se sincroniza solo al volver la conexión.
//  4. Consultas sin red: se muestran los datos guardados y se indica de cuándo son.
// =====================================================================
import { api, sesion, ApiError } from './api';
import { pendientes, quitarPendiente, encolar, aCuerpo, type Pendiente } from './almacen';
import { t } from './i18n';
import { icon } from './icons';
import { toast, limpiarAlertas } from './ui';
import { feedback } from './feedback';

const PREF = 'ap_borrador:';
const OMITIR = 'input[type="password"], input[type="file"], input[type="hidden"], [data-sin-borrador]';

// ---------------------------------------------------------------- banda
function banda(): HTMLElement {
  let b = document.getElementById('banda-conexion');
  if (!b) {
    b = document.createElement('div');
    b.id = 'banda-conexion';
    b.setAttribute('role', 'status');
    b.setAttribute('aria-live', 'polite');
    b.className = 'no-print sticky top-16 z-[15] flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm font-semibold text-white shadow-lg sm:px-6';
    const main = document.getElementById('contenido');
    if (main) main.before(b); else document.body.prepend(b);
  }
  return b;
}
function quitarBanda() { document.getElementById('banda-conexion')?.remove(); }

const usuarioActual = () => String(sesion.usuario()?.id ?? '');
const misPendientes = () => (usuarioActual() ? pendientes(usuarioActual()) : Promise.resolve([] as Pendiente[]));

/** Pasa a la cola de IndexedDB un envío que versiones anteriores guardaban en localStorage */
async function migrarPendienteAntiguo() {
  try {
    const viejo = JSON.parse(localStorage.getItem('ap_pendiente') ?? 'null');
    if (viejo && usuarioActual()) await encolar({ ...viejo, usuario: usuarioActual() });
  } catch {}
  localStorage.removeItem('ap_pendiente');
}

/** Envía en orden los registros en cola. Devuelve cuántos salieron, cuántos rechazó el servidor y cuántos siguen esperando */
let sincronizando = false;
async function sincronizar() {
  const resumen = { enviados: 0, rechazados: [] as string[], quedan: 0 };
  if (sincronizando) return resumen;
  sincronizando = true;
  try {
    const cola = await misPendientes();
    for (let i = 0; i < cola.length; i++) {
      const p = cola[i];
      try {
        await api(p.ruta, { method: p.method, body: aCuerpo(p.body), silencioso: true });
        await quitarPendiente(p.id!);
        borrarBorradores(p.pagina);
        resumen.enviados++;
      } catch (err) {
        if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
          await quitarPendiente(p.id!);                     // el servidor lo rechazó: no se reintenta
          resumen.rechazados.push(err.message);
        } else { resumen.quedan = cola.length - i; break; }   // la red volvió a caer: se intenta después
      }
    }
  } finally { sincronizando = false; }
  return resumen;
}

function pintarSinRed() {
  const b = banda();
  b.className = b.className.replace(/bg-\S+/g, '') + ' bg-slate-800';
  b.innerHTML = `${icon('wifiOff', 'w-5 h-5 shrink-0')}
    <span class="flex-1">${t('Sin conexión a internet.')} <span class="font-normal text-white/85">${t('Lo que escribas se guarda en este dispositivo; podrás enviarlo cuando vuelva la red.')}</span></span>
    <button type="button" class="rounded-lg bg-white/15 px-3 py-1.5 hover:bg-white/25" data-cx="probar">${t('Comprobar conexión')}</button>`;
  b.querySelector('[data-cx="probar"]')!.addEventListener('click', () => {
    if (navigator.onLine) alVolver(); else { feedback.aviso(); toast(t('Todavía no hay conexión. Revisa el wifi o los datos móviles.'), 'info', false); }
  });
}

async function alVolver() {
  limpiarAlertas(); // los avisos de "sin conexión" ya no aplican
  const b = banda();
  b.className = b.className.replace(/bg-\S+/g, '') + ' bg-emerald-600';
  const cola = await misPendientes();
  if (cola.length) {
    b.innerHTML = `${icon('wifi', 'w-5 h-5 shrink-0')}<span class="flex-1">${t('Conexión restablecida.')} <span class="font-normal text-white/90">${t(`Sincronizando ${cola.length} envío(s) pendiente(s)…`)}</span></span>`;
    const r = await sincronizar();
    if (r.rechazados.length) b.className = b.className.replace(/bg-\S+/g, '') + ' bg-amber-700';
    b.innerHTML = `${icon(r.rechazados.length ? 'alert' : 'checkCircle', 'w-5 h-5 shrink-0')}
      <span class="flex-1">${r.enviados ? t(`Listo: se enviaron ${r.enviados} registro(s) que habían quedado pendientes.`) : ''}
        ${r.rechazados.length ? `<span class="font-normal">${t('No se pudo guardar:')} ${r.rechazados.map((m) => m).join(' · ')}</span>` : ''}
        ${r.quedan ? `<span class="font-normal">${t(`Quedan ${r.quedan} por enviar; se reintentará al haber red.`)}</span>` : ''}</span>
      <button type="button" class="rounded-lg bg-white px-3 py-1.5 text-emerald-800 hover:bg-emerald-50" data-cx="recargar">${t('Ver datos actualizados')}</button>`;
    b.querySelector('[data-cx="recargar"]')!.addEventListener('click', () => location.reload());
    if (r.enviados) toast(t(`Se sincronizaron ${r.enviados} registro(s) pendiente(s).`));
  } else {
    b.innerHTML = `${icon('wifi', 'w-5 h-5 shrink-0')}
      <span class="flex-1">${t('Conexión restablecida.')} <span class="font-normal text-white/90">${t('Actualiza para ver los datos más recientes; lo que escribiste se mantiene.')}</span></span>
      <button type="button" class="rounded-lg bg-white px-3 py-1.5 text-emerald-700 hover:bg-emerald-50" data-cx="recargar">${t('Actualizar')}</button>`;
    b.querySelector('[data-cx="recargar"]')!.addEventListener('click', () => location.reload());
    setTimeout(() => { if (navigator.onLine) quitarBanda(); }, 8000);
  }
  feedback.exito();
}

/** Aviso cuando la pantalla muestra la copia local porque no hay red */
let avisoCache = false;
function pintarDesdeCache(fecha: number) {
  if (avisoCache) return;
  avisoCache = true;
  const b = banda();
  b.className = b.className.replace(/bg-\S+/g, '') + ' bg-slate-800';
  const cuando = new Date(fecha).toLocaleString(document.documentElement.lang || 'es-PE', { dateStyle: 'short', timeStyle: 'short' });
  b.innerHTML = `${icon('wifiOff', 'w-5 h-5 shrink-0')}
    <span class="flex-1">${t('Sin conexión: estás viendo los datos guardados en este dispositivo')} (${cuando}). <span class="font-normal text-white/85">${t('Lo que registres se enviará solo cuando vuelva la red.')}</span></span>`;
}

// ---------------------------------------------------------------- borradores
const clave = (pagina: string, form: HTMLFormElement) => `${PREF}${pagina}:${form.id}`;

function campos(form: HTMLFormElement) {
  return [...form.elements].filter(
    (e): e is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement =>
      (e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement) && !!e.name && !e.matches(OMITIR) && !e.disabled,
  );
}
function leer(form: HTMLFormElement) {
  const datos: Record<string, string | boolean> = {};
  for (const c of campos(form)) {
    if (c instanceof HTMLInputElement && (c.type === 'checkbox' || c.type === 'radio')) { if (c.type === 'checkbox') datos[c.name] = c.checked; else if (c.checked) datos[c.name] = c.value; }
    else datos[c.name] = c.value;
  }
  return datos;
}
function escribir(form: HTMLFormElement, datos: Record<string, string | boolean>) {
  for (const c of campos(form)) {
    if (!(c.name in datos)) continue;
    const v = datos[c.name];
    if (c instanceof HTMLInputElement && c.type === 'checkbox') c.checked = v === true;
    else if (c instanceof HTMLInputElement && c.type === 'radio') c.checked = c.value === v;
    else c.value = String(v);
    c.dispatchEvent(new Event('input', { bubbles: true }));
    c.dispatchEvent(new Event('change', { bubbles: true }));
  }
}
const conTexto = (d: Record<string, string | boolean>) => Object.values(d).some((v) => typeof v === 'string' && v.trim().length > 1);

export function borrarBorradores(pagina = location.pathname) {
  try { Object.keys(localStorage).filter((k) => k.startsWith(`${PREF}${pagina}:`)).forEach((k) => localStorage.removeItem(k)); } catch {}
}

function hace(ms: number) {
  const min = Math.round(ms / 60000);
  if (min < 1) return t('hace un momento');
  if (min < 60) return t(`hace ${min} min`);
  return t(`hace ${Math.round(min / 60)} h`);
}

function ofrecer(form: HTMLFormElement, guardado: { datos: Record<string, string | boolean>; fecha: number }) {
  const aviso = document.createElement('div');
  aviso.className = 'panel-entra mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200';
  aviso.setAttribute('role', 'status');
  aviso.innerHTML = `${icon('save', 'w-5 h-5 shrink-0')}
    <span class="flex-1"><b>${t('Encontramos lo que estabas escribiendo')}</b> (${hace(Date.now() - guardado.fecha)}). ${t('¿Quieres recuperarlo?')}</span>
    <button type="button" class="btn-primary btn-sm" data-b="si">${t('Recuperar')}</button>
    <button type="button" class="btn-outline btn-sm" data-b="no">${t('Descartar')}</button>`;
  form.prepend(aviso);
  aviso.querySelector('[data-b="si"]')!.addEventListener('click', () => { escribir(form, guardado.datos); aviso.remove(); toast(t('Recuperamos tu borrador. Revisa y envía cuando quieras.'), 'info'); });
  aviso.querySelector('[data-b="no"]')!.addEventListener('click', () => { localStorage.removeItem(clave(location.pathname, form)); aviso.remove(); feedback.cancelacion(); });
}

function activarBorradores() {
  const forms = [...document.querySelectorAll<HTMLFormElement>('#contenido form[id]')].filter((f) => !f.matches('[data-sin-borrador], [role="search"]'));
  for (const form of forms) {
    const k = clave(location.pathname, form);
    // ofrecer el borrador anterior (después de que la página cargue sus datos)
    try {
      const g = JSON.parse(localStorage.getItem(k) ?? 'null');
      if (g && conTexto(g.datos) && Date.now() - g.fecha < 7 * 864e5) setTimeout(() => {
        if (JSON.stringify(leer(form)) !== JSON.stringify(g.datos)) ofrecer(form, g);
      }, 900);
    } catch {}
    let tm = 0;
    const guardar = () => {
      clearTimeout(tm);
      tm = window.setTimeout(() => {
        const datos = leer(form);
        try { if (conTexto(datos)) localStorage.setItem(k, JSON.stringify({ datos, fecha: Date.now() })); } catch {}
      }, 400);
    };
    form.addEventListener('input', (e) => { if (e.isTrusted) guardar(); });
    form.addEventListener('change', (e) => { if (e.isTrusted) guardar(); });
  }
}

// ---------------------------------------------------------------- inicio
export function iniciarConexion() {
  window.addEventListener('offline', () => { pintarSinRed(); feedback.aviso(); });
  window.addEventListener('online', alVolver);
  window.addEventListener('api-ok', () => borrarBorradores());
  window.addEventListener('api-pendiente', () => { if (!navigator.onLine) pintarSinRed(); });
  window.addEventListener('api-cache', (e) => pintarDesdeCache((e as CustomEvent).detail.fecha));
  migrarPendienteAntiguo().then(async () => {
    if (!navigator.onLine) pintarSinRed();
    else if ((await misPendientes()).length) alVolver();
  });
  activarBorradores();
}
