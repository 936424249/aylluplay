import { icon } from './icons';
import { TIPOS, ESTADOS_EVENTO } from './config';
import { feedback } from './feedback';
import { t, t as tr } from './i18n';
import { MOV } from './movimiento';
import { MSJ_EN_COLA } from './microcopy';

// ---------- Escapar HTML (todo texto de la BD pasa por aquí) ----------
export const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
export const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll(sel)] as T[];

// ---------- Fechas ----------
export const MESES_LARGOS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function hoyISO() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
}
export const parseISO = (s: string) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
export const toISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ---------- Formatos regionales (l10n): fecha DD/MM/AAAA, hora 24h/12h, moneda S/ ----------
export type FormatoHora = '24' | '12';
export function formatoHora(): FormatoHora {
  try { return localStorage.getItem('ap_hora') === '12' ? '12' : '24'; } catch { return '24'; }
}
export function fijarFormatoHora(f: FormatoHora) { try { localStorage.setItem('ap_hora', f); } catch {} }

const dd = (n: number) => String(n).padStart(2, '0');

/** 2026-11-14 → 14/11/2026 (con conDia: "Sáb 14/11/2026") */
export function fecha(s?: string | null, conDia = false) {
  if (!s) return '—';
  const d = parseISO(s);
  return `${conDia ? DIAS[d.getDay()] + ' ' : ''}${dd(d.getDate())}/${dd(d.getMonth() + 1)}/${d.getFullYear()}`;
}
export function rangoFechas(a: string, b: string) {
  return a === b ? fecha(a, true) : `${fecha(a)} – ${fecha(b)}`;
}
/** "18:30" → "18:30" (24h) o "06:30 p. m." (12h) según la preferencia del usuario */
export function hora(h?: string | null) {
  if (!h) return '';
  const [H, M] = h.split(':').map(Number);
  if (formatoHora() === '24') return `${dd(H)}:${dd(M)}`;
  return `${dd(((H + 11) % 12) + 1)}:${dd(M)} ${H >= 12 ? 'p. m.' : 'a. m.'}`;
}
/** Parte del día en palabras, para que «05:00» no se confunda con las 5 de la tarde */
export function turno(h?: string | null) {
  if (!h) return '';
  const H = Number(h.split(':')[0]);
  return tr(H < 6 ? 'madrugada' : H < 12 ? 'mañana' : H < 19 ? 'tarde' : 'noche');
}
/**
 * [Evaluación heurística H6] Rango horario sin ambigüedad.
 * 24 h: «17:00 – 19:00 h (tarde)» · 12 h: «05:00 p. m. – 07:00 p. m.»
 */
export function rangoHoras(a?: string | null, b?: string | null) {
  if (formatoHora() === '12') return `${hora(a)} – ${hora(b)}`;
  const ta = turno(a), tb = turno(b);
  return `${hora(a)} – ${hora(b)} h (${ta === tb ? ta : `${ta} – ${tb}`})`;
}
export function fechaHora(s?: string | null) {
  if (!s) return '—';
  return `${fecha(s.slice(0, 10))} ${hora(s.slice(11, 16))}`;
}
/** 1250.5 → "S/ 1,250.50" (sol peruano, PEN) */
export function moneda(n: number) {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2 }).format(n);
}

/** Minúsculas y sin tildes: «Vóley» → «voley» (para buscar sin depender de la acentuación) */
export const sinTildes = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// ---------- Badges ----------
export const badgeTipo = (tipo: string) => {
  const t = TIPOS[tipo] ?? TIPOS.deportivo;
  return `<span class="badge ${t.bg} ${t.text}">${icon(t.icon, 'w-3.5 h-3.5')}${tr(t.label)}</span>`;
};
/**
 * [Evaluación heurística H1 · severidad 3] Estado que la persona ve, calculado con las fechas de hoy.
 * Antes una tarjeta podía decir «En inscripción» y a la vez «Inscripciones cerradas el 01/12/2026».
 * Ahora una sola etiqueta resume si todavía puede inscribirse.
 */
export type EventoEstado = { estado: string; fecha_inicio: string; fecha_fin: string; cierre_inscripciones?: string | null; capacidad?: number; inscritos?: number | string; unidad_capacidad?: string };
export function estadoEfectivo(e: EventoEstado): string {
  if (e.estado === 'borrador' || e.estado === 'cancelado' || e.estado === 'finalizado') return e.estado;
  const hoy = hoyISO();
  if (e.fecha_fin.slice(0, 10) < hoy) return 'finalizado';
  if (e.fecha_inicio.slice(0, 10) <= hoy) return 'en_curso';
  if (e.estado === 'en_curso') return 'en_curso';
  if (e.cierre_inscripciones && e.cierre_inscripciones.slice(0, 10) < hoy) return 'cerrado';
  if (e.unidad_capacidad === 'personas' && e.capacidad && Number(e.inscritos ?? 0) >= e.capacidad) return 'cerrado';
  return 'publicado';
}
/** Badge de estado. Si se pasa el evento completo, muestra el estado efectivo (con fechas). */
export const badgeEstadoEvento = (estado: string, ev?: EventoEstado) => {
  const clave = ev ? estadoEfectivo(ev) : estado;
  const e = ESTADOS_EVENTO[clave] ?? ESTADOS_EVENTO.publicado;
  return `<span class="badge ${e.cls}">${tr(e.label)}</span>`;
};
export const badge = (label: string, cls: string, ic?: string) => `<span class="badge ${cls}">${ic ? icon(ic, 'w-3.5 h-3.5') : ''}${esc(label)}</span>`;

export function iniciales(nombre: string) {
  return nombre.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
}
export function avatar(nombre: string, size = 'w-9 h-9 text-xs') {
  const colores = ['bg-brand-100 text-brand-700', 'bg-navy-100 text-navy-700', 'bg-emerald-100 text-emerald-700', 'bg-purple-100 text-purple-700', 'bg-pink-100 text-pink-700'];
  const c = colores[[...nombre].reduce((a, ch) => a + ch.charCodeAt(0), 0) % colores.length];
  return `<span class="inline-flex ${size} shrink-0 items-center justify-center rounded-full font-bold ${c}">${esc(iniciales(nombre))}</span>`;
}

// Portada por defecto para eventos sin imagen.
// [Norman · Visceral] Antes era un bloque azul oscuro idéntico en todas las tarjetas (pesado y monótono).
// Ahora es un degradado suave con el color del tipo de evento: más liviano y se distingue cada tipo de un vistazo.
export function portada(tipo: string, cls = 'h-40') {
  const t = TIPOS[tipo] ?? TIPOS.deportivo;
  const c = t.color;
  return `<div class="portada relative ${cls} overflow-hidden" style="--c:${c}">
    <div class="absolute -right-6 -bottom-8 opacity-[0.12]" style="color:${c}">${icon(t.icon, 'w-40 h-40')}</div>
    <div class="absolute inset-0 flex items-center justify-center">
      <span class="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/80 shadow-sm dark:bg-navy-950/50" style="color:${c}">${icon(t.icon, 'w-9 h-9')}</span>
    </div>
  </div>`;
}

// ---------- Toasts ----------
/**
 * Alerta visible (éxito, error, aviso, cancelado) con sonido y vibración sincronizados.
 * - Aparece arriba al centro, con letra grande e ícono: se nota aunque la persona no mire la esquina.
 * - Éxito se va sola a los 4 s; un error se queda 9 s (o hasta pulsar "Entendido").
 * - Lectores de pantalla: role="alert" para errores, role="status" para el resto.
 * - Se traduce al idioma activo (español / quechua).
 */
export function toast(mensaje: string, tipo: 'ok' | 'error' | 'info' | 'cancel' = 'ok', sonar = true) {
  // PWA: un envío que quedó en la cola sin conexión no es un error; se muestra como aviso informativo
  if (tipo === 'error' && (mensaje === MSJ_EN_COLA || mensaje === t(MSJ_EN_COLA))) tipo = 'info';
  // Retroalimentación multimodal sincronizada con el aviso visual
  if (sonar) { if (tipo === 'ok') feedback.exito(); else if (tipo === 'error') feedback.error(); else if (tipo === 'cancel') feedback.cancelacion(); }
  if (tipo === 'error') window.dispatchEvent(new CustomEvent('aviso-error'));
  let cont = document.getElementById('toasts');
  if (!cont) {
    cont = document.createElement('div');
    cont.id = 'toasts';
    // popover = "capa superior" del navegador: la alerta queda por encima incluso de los modales abiertos
    cont.setAttribute('popover', 'manual');
    // [Evaluación heurística H8] Antes el aviso salía en top-3 y tapaba idioma, tema y menú de la barra superior.
    // Ahora aparece justo debajo de la barra (4.5rem), así los controles siguen visibles.
    cont.className = 'pointer-events-none fixed inset-x-0 top-[4.75rem] bottom-auto z-[100] m-0 mx-auto flex w-[min(520px,calc(100vw-1.5rem))] flex-col gap-2 overflow-visible border-0 bg-transparent p-0';
    cont.setAttribute('aria-live', 'polite');
    document.body.append(cont);
  }
  // un aviso de éxito reemplaza a los errores anteriores (ya se corrigieron)
  if (tipo === 'ok') limpiarAlertas();
  const estilos = {
    ok: ['bg-emerald-600 ring-emerald-300', 'checkCircle'],
    error: ['bg-rose-600 ring-rose-300', 'alert'],
    info: ['bg-navy-800 ring-navy-400', 'info'],
    cancel: ['bg-slate-600 ring-slate-300', 'x'],
  }[tipo];
  // solo un aviso igual a la vez
  [...cont.children].forEach((c) => { if ((c as HTMLElement).dataset.msg === mensaje) c.remove(); });
  const el = document.createElement('div');
  el.dataset.msg = mensaje;
  el.className = `${estilos[0]} pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-2xl px-5 py-4 text-base font-medium text-white shadow-2xl ring-2 -translate-y-3 opacity-0`;
  // Motion Spec: entra en 240 ms desacelerando; sale en 180 ms acelerando
  el.style.transition = `opacity ${MOV.media}ms ${MOV.curvaEntrada}, transform ${MOV.media}ms ${MOV.curvaEntrada}`;
  const etiqueta = t({ ok: '¡Listo!', error: 'Hay un problema', info: 'Aviso', cancel: 'Cancelado' }[tipo]);
  const dur = (tipo === 'error' ? 9000 : 4000) * (document.documentElement.classList.contains('alto-contraste') ? 2 : 1);
  el.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
  el.innerHTML = `<span class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20">${icon(estilos[1], 'w-6 h-6')}</span>
    <span class="flex-1"><b class="block text-lg leading-tight">${etiqueta}</b><span class="mt-0.5 block leading-snug text-white/95">${esc(t(mensaje))}</span></span>
    <button class="rounded-lg bg-white/20 px-3 py-1.5 text-sm font-bold hover:bg-white/30" data-sin-sonido>${t(tipo === 'error' ? 'Entendido' : 'Cerrar')}</button>
    <span class="absolute bottom-0 left-0 h-1 w-full origin-left bg-white/50" style="animation: barra-toast ${dur}ms linear forwards"></span>`;
  cont.append(el);
  // Con un modal abierto, el resto de la página queda "inerte": la alerta se mueve dentro del modal
  // (sigue viéndose arriba al centro porque es un popover de la capa superior) para poder pulsar "Entendido".
  const modales = [...document.querySelectorAll('dialog')].filter((d) => d.matches(':modal'));
  const destino = modales.at(-1) ?? document.body;
  try {
    if (cont.matches(':popover-open')) cont.hidePopover();
    if (cont.parentElement !== destino) destino.append(cont);
    cont.showPopover();
  } catch {}
  requestAnimationFrame(() => el.classList.remove('-translate-y-3', 'opacity-0'));
  const quitar = () => {
    el.style.transition = `opacity ${MOV.corta}ms ${MOV.curvaSalida}, transform ${MOV.corta}ms ${MOV.curvaSalida}`;
    el.classList.add('opacity-0', '-translate-y-2');
    setTimeout(() => el.remove(), MOV.corta);
  };
  el.querySelector('button')!.addEventListener('click', quitar);
  setTimeout(quitar, dur);
}

/** Quita las alertas de error visibles (p. ej. cuando el usuario ya corrigió y el registro salió bien) */
export function limpiarAlertas() {
  document.querySelectorAll('#toasts > [role="alert"]').forEach((e) => e.remove());
}

// ---------- Diálogo de confirmación ----------
export function confirmar(opts: { titulo: string; mensaje: string; boton?: string; peligro?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'modal !w-[min(440px,calc(100vw-2rem))]';
    d.innerHTML = `<div class="modal-body flex gap-4">
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${opts.peligro ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/15' : 'bg-brand-100 text-brand-600 dark:bg-brand-500/15'}">${icon(opts.peligro ? 'alert' : 'help', 'w-6 h-6')}</span>
        <div><h3 class="text-lg font-bold text-navy-900 dark:text-white">${esc(opts.titulo)}</h3><p class="mt-1 text-sm text-slate-600 dark:text-slate-300">${esc(opts.mensaje)}</p></div>
      </div>
      <div class="modal-foot"><button class="btn-outline" data-r="0">${t('Cancelar')}</button><button class="${opts.peligro ? 'btn-danger' : 'btn-primary'}" data-r="1">${esc(opts.boton ?? 'Confirmar')}</button></div>`;
    document.body.append(d);
    const fin = (v: boolean) => { if (!v) feedback.cancelacion(); d.close(); d.remove(); resolve(v); };
    d.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('[data-r]') as HTMLElement | null;
      if (b) fin(b.dataset.r === '1');
      else if (e.target === d) fin(false);
    });
    d.addEventListener('cancel', (e) => { e.preventDefault(); fin(false); });
    d.showModal();
    (d.querySelector('[data-r="1"]') as HTMLElement).focus();
  });
}

// ---------- Modales (<dialog data-modal="id">) ----------
export function abrirModal(id: string) {
  const d = document.getElementById(id) as HTMLDialogElement;
  d?.showModal();
  return d;
}
export function cerrarModal(id: string) { (document.getElementById(id) as HTMLDialogElement)?.close(); }
// cerrar con cualquier [data-cerrar] o clic en el fondo
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const btn = t.closest<HTMLElement>('[data-cerrar]');
  if (btn) {
    // "Cancelar" o la X = el usuario abandona la operación
    if (btn.textContent?.trim() === 'Cancelar' || btn.getAttribute('aria-label') === 'Cerrar') feedback.cancelacion();
    (btn.closest('dialog') as HTMLDialogElement)?.close();
  }
  else if (t.tagName === 'DIALOG' && t.classList.contains('modal')) (t as HTMLDialogElement).close();
});

// Botón con estado "cargando"
// [Actividad 25 · Sincronía] El botón queda bloqueado (evita el doble clic que duplicaba registros),
// dice qué está pasando y, si la API tarda, lo explica. [Actividad 23 · Microinteracción] Al terminar
// bien se pinta de verde con un check un instante: la persona sabe que su acción funcionó.
export async function conCarga<T>(btn: HTMLButtonElement | null, fn: () => Promise<T>): Promise<T | undefined> {
  if (!btn) return fn();
  if (btn.getAttribute('aria-busy') === 'true') return; // ya está trabajando
  const html = btn.innerHTML;
  const ancho = btn.offsetWidth;
  btn.disabled = true;
  btn.style.minWidth = `${ancho}px`; // el botón no "salta" de tamaño al cambiar el texto
  const pararProgreso = feedback.progreso();
  btn.setAttribute('aria-busy', 'true');
  const giro = `<svg class="h-4 w-4 shrink-0 animate-spin" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="3" opacity=".25"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`;
  const poner = (txt: string) => (btn.innerHTML = `${giro}<span>${t(txt)}</span>`);
  poner('Procesando...');
  const t1 = setTimeout(() => poner('Sigue procesando…'), 1500);
  const t2 = setTimeout(() => poner('Casi listo, no cierres la ventana…'), 6000);
  let huboOk = false, huboError = false;
  const ok = () => (huboOk = true), mal = () => (huboError = true);
  window.addEventListener('api-ok', ok);
  window.addEventListener('aviso-error', mal);
  try { return await fn(); } finally {
    clearTimeout(t1); clearTimeout(t2);
    window.removeEventListener('api-ok', ok);
    window.removeEventListener('aviso-error', mal);
    pararProgreso();
    btn.removeAttribute('aria-busy');
    if (huboOk && !huboError && btn.isConnected) {
      btn.classList.add('mi-exito');
      btn.innerHTML = `${icon('check', 'w-4 h-4')}<span>${t('¡Listo!')}</span>`;
      await new Promise((r) => setTimeout(r, 900));
      btn.classList.remove('mi-exito');
    }
    btn.disabled = false; btn.innerHTML = html; btn.style.minWidth = '';
  }
}

/** Skeleton Screen de una tabla: filas grises animadas con la forma real de los datos mientras responde el backend */
export function filasEsqueleto(filas: number, columnas: number) {
  const celda = (c: number) => c === 1
    ? '<td><div class="flex items-center gap-3"><div class="skeleton h-9 w-9 shrink-0 !rounded-full"></div><div class="flex-1 space-y-1.5"><div class="skeleton h-3 w-32"></div><div class="skeleton h-2.5 w-20"></div></div></div></td>'
    : `<td><div class="skeleton h-3 ${['w-8', 'w-24', 'w-16', 'w-20', 'w-14'][c % 5]}"></div></td>`;
  const fila = `<tr class="fila-esqueleto" aria-hidden="true">${Array.from({ length: columnas }, (_, c) => celda(c)).join('')}</tr>`;
  return fila.repeat(filas);
}

/** Skeleton Screen de una lista de tarjetas */
export function tarjetasEsqueleto(n: number, alto = 'h-28') {
  return `<li class="card p-5" aria-hidden="true"><div class="flex gap-4"><div class="skeleton h-10 w-10 shrink-0 !rounded-full"></div><div class="flex-1 space-y-2"><div class="skeleton h-4 w-1/2"></div><div class="skeleton h-3 w-5/6"></div><div class="skeleton ${alto === 'h-28' ? 'h-3 w-2/3' : alto}"></div></div></div></li>`.repeat(n);
}

/** Marca una región como "cargando" para lectores de pantalla (aria-busy) mientras se muestran los esqueletos */
export function ocupado(sel: string, si: boolean) {
  document.querySelector(sel)?.setAttribute('aria-busy', String(si));
}

export function vacio(texto: string, ic = 'info') {
  return `<div class="flex flex-col items-center justify-center gap-2 py-10 text-center text-slate-500 dark:text-slate-400">${icon(ic, 'w-10 h-10 opacity-60')}<p class="text-sm">${esc(texto)}</p></div>`;
}

export const qs = (k: string) => new URLSearchParams(location.search).get(k);

// Descargar un CSV que Excel abre correctamente (UTF-8 con BOM y separador ;)
export function descargarCSV(nombre: string, filas: (string | number)[][]) {
  const csv = 'sep=;\n' + filas.map((f) => f.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(a.href);
}
