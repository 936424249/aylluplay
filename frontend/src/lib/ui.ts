import { icon } from './icons';
import { TIPOS, ESTADOS_EVENTO } from './config';
import { feedback } from './feedback';
import { t, t as tr } from './i18n';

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
export function fechaHora(s?: string | null) {
  if (!s) return '—';
  return `${fecha(s.slice(0, 10))} ${hora(s.slice(11, 16))}`;
}
/** 1250.5 → "S/ 1,250.50" (sol peruano, PEN) */
export function moneda(n: number) {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2 }).format(n);
}

// ---------- Badges ----------
export const badgeTipo = (tipo: string) => {
  const t = TIPOS[tipo] ?? TIPOS.deportivo;
  return `<span class="badge ${t.bg} ${t.text}">${icon(t.icon, 'w-3.5 h-3.5')}${tr(t.label)}</span>`;
};
export const badgeEstadoEvento = (estado: string) => {
  const e = ESTADOS_EVENTO[estado] ?? ESTADOS_EVENTO.publicado;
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
export function toast(mensaje: string, tipo: 'ok' | 'error' | 'info' | 'cancel' = 'ok', sonar = true) {
  // Retroalimentación multimodal sincronizada con el aviso visual
  if (sonar) { if (tipo === 'ok') feedback.exito(); else if (tipo === 'error') feedback.error(); else if (tipo === 'cancel') feedback.cancelacion(); }
  let cont = document.getElementById('toasts');
  if (!cont) {
    cont = document.createElement('div');
    cont.id = 'toasts';
    cont.className = 'fixed right-4 bottom-4 z-[100] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2';
    cont.setAttribute('aria-live', 'polite');
    document.body.append(cont);
  }
  const estilos = {
    ok: ['bg-emerald-600', 'checkCircle'],
    error: ['bg-rose-600', 'alert'],
    info: ['bg-navy-800', 'info'],
    cancel: ['bg-slate-600', 'x'],
  }[tipo];
  const el = document.createElement('div');
  el.className = `${estilos[0]} flex items-start gap-3 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-xl transition duration-300 translate-y-2 opacity-0`;
  const etiqueta = t({ ok: 'Éxito', error: 'Error', info: 'Aviso', cancel: 'Cancelado' }[tipo]);
  el.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
  el.innerHTML = `${icon(estilos[1], 'w-5 h-5 shrink-0')}<span class="flex-1"><b class="mr-1">${etiqueta}:</b>${esc(mensaje)}</span><button class="opacity-70 hover:opacity-100" aria-label="Cerrar">${icon('x', 'w-4 h-4')}</button>`;
  cont.append(el);
  requestAnimationFrame(() => el.classList.remove('translate-y-2', 'opacity-0'));
  const quitar = () => { el.classList.add('opacity-0'); setTimeout(() => el.remove(), 300); };
  el.querySelector('button')!.addEventListener('click', quitar);
  const factor = document.documentElement.classList.contains('alto-contraste') ? 2 : 1;
  setTimeout(quitar, (tipo === 'error' ? 6000 : 3500) * factor);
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
export async function conCarga<T>(btn: HTMLButtonElement | null, fn: () => Promise<T>): Promise<T | undefined> {
  if (!btn) return fn();
  const html = btn.innerHTML;
  btn.disabled = true;
  const pararProgreso = feedback.progreso();
  btn.setAttribute('aria-busy', 'true');
  btn.innerHTML = `<svg class="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="3" opacity=".25"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg> Procesando...`;
  try { return await fn(); } finally { pararProgreso(); btn.disabled = false; btn.removeAttribute('aria-busy'); btn.innerHTML = html; }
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
