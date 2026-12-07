// =====================================================================
//  Prueba de estrés por expansión de texto (l10n · pseudolocalización)
//  - Alarga TODOS los textos visibles un 35 % (como pasa al traducir:
//    "Iniciar trámite" → "Qallariy ruwayta"). El alargue se pega a la
//    última palabra, igual que los sufijos del quechua (-kunapaqmi),
//    para probar el peor caso: palabras largas que no se pueden cortar.
//  - Detecta y marca en rojo los elementos que se desbordan
//    (botones, etiquetas, pestañas, menú, títulos, celdas).
//  - Se activa desde Configuración o con Alt + E, y sigue activa al
//    cambiar de página hasta que se apague (sessionStorage).
// =====================================================================
import { t } from './i18n';

const K = 'ap_prueba_expansion';
const FACTOR = 0.35;
const RELLENO = 'kunapaqmiñataqsi'; // sufijos quechuas encadenados
const IGNORAR = 'script,style,code,kbd,textarea,svg,[data-no-pseudo],#pe-indicador';
const VIGILAR = 'button, a[class*="btn"], .badge, .chip-tab, .nav-link, .card-title, .label, th, .tile-facil, select, [role="tab"]';

const originales = new WeakMap<Text, { orig: string; largo: string }>();
const placeholders = new WeakMap<HTMLElement, { orig: string; largo: string }>();
let activa = false;
let observador: MutationObserver | null = null;
let temporizador = 0;

export const pruebaExpansionActiva = () => { try { return sessionStorage.getItem(K) === '1'; } catch { return false; } };

/** "Inicio" (6) → "Iniciokun" (6 + 35 % ≈ 9) */
function alargar(s: string) {
  const limpio = s.trimEnd();
  const extra = Math.ceil(limpio.replace(/\s+/g, ' ').trim().length * FACTOR);
  if (!extra) return s;
  let relleno = '';
  while (relleno.length < extra) relleno += RELLENO;
  return limpio + relleno.slice(0, extra) + s.slice(limpio.length);
}

function procesarTexto(n: Text) {
  const p = n.parentElement;
  if (!p || p.closest(IGNORAR) || !/[A-Za-zÁÉÍÓÚáéíóúÑñ]{2}/.test(n.data)) return;
  const prev = originales.get(n);
  if (prev && n.data === prev.largo) return; // ya está alargado
  const largo = alargar(n.data);
  originales.set(n, { orig: n.data, largo });
  n.data = largo;
}
function procesarPlaceholder(el: HTMLElement) {
  const v = el.getAttribute('placeholder');
  if (!v) return;
  const prev = placeholders.get(el);
  if (prev && v === prev.largo) return;
  const largo = alargar(v);
  placeholders.set(el, { orig: v, largo });
  el.setAttribute('placeholder', largo);
}
function recorrer(raiz: Node) {
  if (raiz.nodeType === Node.TEXT_NODE) return procesarTexto(raiz as Text);
  if (!(raiz instanceof Element)) return;
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  let n: Node | null;
  while ((n = w.nextNode())) procesarTexto(n as Text);
  raiz.querySelectorAll<HTMLElement>('[placeholder]').forEach(procesarPlaceholder);
}
function restaurar() {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n: Node | null;
  while ((n = w.nextNode())) {
    const r = originales.get(n as Text);
    if (r && (n as Text).data === r.largo) (n as Text).data = r.orig;
  }
  document.querySelectorAll<HTMLElement>('[placeholder]').forEach((el) => {
    const r = placeholders.get(el);
    if (r && el.getAttribute('placeholder') === r.largo) el.setAttribute('placeholder', r.orig);
  });
}

// ---------- Detector de desbordes (Layout Break) ----------
function visible(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
}
function desborda(el: HTMLElement) {
  if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'auto') return true;
  const padre = el.parentElement;
  if (!padre) return false;
  const a = el.getBoundingClientRect();
  const b = padre.getBoundingClientRect();
  const ps = getComputedStyle(padre);
  const recorta = ['hidden', 'clip'].includes(ps.overflowX);
  return recorta && (a.right > b.right + 1 || a.left < b.left - 1);
}
function medir() {
  document.querySelectorAll('.pe-desborde').forEach((e) => e.classList.remove('pe-desborde'));
  const malos = [...document.querySelectorAll<HTMLElement>(VIGILAR)].filter((el) => !el.closest(IGNORAR) && visible(el) && desborda(el));
  malos.forEach((el) => el.classList.add('pe-desborde'));
  pintarIndicador(malos.length);
  return malos;
}

// ---------- Indicador flotante ----------
function pintarIndicador(n: number) {
  let ind = document.getElementById('pe-indicador');
  if (!activa) { ind?.remove(); return; }
  if (!ind) {
    ind = document.createElement('div');
    ind.id = 'pe-indicador';
    ind.setAttribute('role', 'status');
    ind.className = 'no-print fixed bottom-4 left-4 z-[96] flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-2xl';
    document.body.append(ind);
  }
  ind.className = ind.className.replace(/bg-\S+/g, '') + (n ? ' bg-rose-600' : ' bg-emerald-600');
  ind.innerHTML = `<span aria-hidden="true">${n ? '⚠' : '✓'}</span>
    <span><b class="block">${t('Prueba de expansión +35 % activa')}</b>${n ? t(`Elementos desbordados: ${n} (marcados en rojo)`) : t('Sin desbordes: el diseño se adapta')}</span>
    <button type="button" class="rounded-lg bg-white/20 px-2.5 py-1 text-xs font-bold hover:bg-white/30" data-pe-apagar>${t('Desactivar')}</button>`;
  ind.querySelector('[data-pe-apagar]')!.addEventListener('click', () => fijarPruebaExpansion(false));
}

function programarMedicion() {
  clearTimeout(temporizador);
  temporizador = window.setTimeout(medir, 250);
}

export function fijarPruebaExpansion(on: boolean) {
  try { on ? sessionStorage.setItem(K, '1') : sessionStorage.removeItem(K); } catch {}
  activa = on;
  document.documentElement.classList.toggle('prueba-expansion', on);
  if (on) {
    recorrer(document.body);
    observador ??= new MutationObserver((ms) => {
      if (!activa) return;
      for (const m of ms) {
        if (m.type === 'characterData') procesarTexto(m.target as Text);
        else if (m.type === 'attributes') procesarPlaceholder(m.target as HTMLElement);
        else m.addedNodes.forEach((n) => { if (!(n instanceof Element && n.closest(IGNORAR))) recorrer(n); });
      }
      programarMedicion();
    });
    observador.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder'] });
    medir();
  } else {
    observador?.disconnect();
    observador = null;
    restaurar();
    document.querySelectorAll('.pe-desborde').forEach((e) => e.classList.remove('pe-desborde'));
    pintarIndicador(0);
  }
  document.dispatchEvent(new CustomEvent('prueba-expansion', { detail: on }));
}

export function iniciarPruebaExpansion() {
  window.addEventListener('resize', () => activa && programarMedicion());
  document.addEventListener('keydown', (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'e') { e.preventDefault(); fijarPruebaExpansion(!activa); }
  });
  // esperar a que el traductor (i18n) termine su primera pasada
  if (pruebaExpansionActiva()) setTimeout(() => fijarPruebaExpansion(true), 300);
}