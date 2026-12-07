// =====================================================================
//  Idiomas de AylluPlay: Español (es), Quechua chanka – Runasimi (qu) e Inglés (en)
//  Diccionarios por clave:   src/i18n/es.json · qu.json · en.json (misma estructura)
//  Diccionarios por texto:   src/i18n/qu-extra.json · en-extra.json ("texto en español" → traducción)
//  ⚠ Traducciones de referencia: validarlas con hablantes nativos.
// =====================================================================
export type Idioma = 'es' | 'qu' | 'en';
type Destino = Exclude<Idioma, 'es'>;
const K = 'ap_idioma';
export const IDIOMAS: Record<Idioma, { nombre: string; lang: string }> = {
  es: { nombre: 'Español', lang: 'es' },
  qu: { nombre: 'Runasimi', lang: 'qu' },
  en: { nombre: 'English', lang: 'en' },
};

import es from '../i18n/es.json';
import qu from '../i18n/qu.json';
import en from '../i18n/en.json';
// Diccionarios ampliados: "texto en español" → traducción (toda la interfaz, alertas y mensajes del servidor).
// Las claves con {n}, {x}… son plantillas para textos con números o nombres.
import quExtra from '../i18n/qu-extra.json';
import enExtra from '../i18n/en-extra.json';

type Dic = { [k: string]: string | Dic };

/** Aplana {menu:{inicio:"Inicio"}} → {"menu.inicio":"Inicio"} (ignora claves que empiezan con "_") */
function aplanar(o: Dic, pre = ''): Record<string, string> {
  const r: Record<string, string> = {};
  for (const [k, v] of Object.entries(o)) {
    if (k.startsWith('_')) continue;
    const ruta = pre ? `${pre}.${k}` : k;
    if (typeof v === 'string') r[ruta] = v;
    else Object.assign(r, aplanar(v, ruta));
  }
  return r;
}
const ES_PLANO = aplanar(es as Dic);
const PLANOS: Record<Destino, Record<string, string>> = { qu: aplanar(qu as Dic), en: aplanar(en as Dic) };
const EXTRAS: Record<Destino, Record<string, string>> = { qu: quExtra as Record<string, string>, en: enExtra as Record<string, string> };

/** Texto en español → traducción (se emparejan por la misma clave en ambos JSON + el diccionario ampliado) */
function construir(d: Destino): Record<string, string> {
  return {
    ...Object.fromEntries(Object.entries(ES_PLANO).filter(([k]) => PLANOS[d][k]).map(([k, v]) => [v, PLANOS[d][k]])),
    ...Object.fromEntries(Object.entries(EXTRAS[d]).filter(([k]) => !k.startsWith('_') && !k.includes('{'))),
  };
}
export const QU: Record<string, string> = construir('qu');
export const EN: Record<string, string> = construir('en');
const DIC: Record<Destino, Record<string, string>> = { qu: QU, en: EN };

// {n},{a},{b},{c},{g} = número · {p} = porcentaje · {f} = fecha dd/mm/aaaa · {x},{e} = cualquier texto
const COMODIN: Record<string, string> = {
  n: '(\\d[\\d.,]*)', a: '(\\d[\\d.,]*)', b: '(\\d[\\d.,]*)', c: '(\\d[\\d.,]*)', g: '(\\d+)',
  p: '(\\d+%)', f: '(\\d{2}/\\d{2}/\\d{4})', h: '(\\d{2}/\\d{2}/\\d{4})', i: '(\\d{2}/\\d{2}/\\d{4})',
};
/** Plantillas: "{n} / {m} personas" → /^(.+?) \/ (.+?) personas$/ */
function plantillas(d: Destino) {
  return Object.entries(EXTRAS[d])
    .filter(([k]) => k.includes('{') && !k.startsWith('_'))
    .map(([k, v]) => {
      const nombres: string[] = [];
      const rx = new RegExp('^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\w+)\}/g, (_, n) => { nombres.push(n); return COMODIN[n] ?? '(.+?)'; }) + '$');
      return { rx, nombres, txt: v };
    });
}
const PLANTILLAS: Record<Destino, ReturnType<typeof plantillas>> = { qu: plantillas('qu'), en: plantillas('en') };

function traducirTexto(es: string, d: Idioma = idioma()): string | null {
  if (d === 'es') return null;
  const directo = DIC[d][es];
  if (directo) return directo;
  for (const p of PLANTILLAS[d]) {
    const m = es.match(p.rx);
    if (m) return p.nombres.reduce((acc, n, i) => acc.replace(`{${n}}`, DIC[d][m[i + 1]] ?? m[i + 1]), p.txt);
  }
  return null;
}

/** Traducción por clave del diccionario, ej. tk('menu.inicio') */
export const tk = (clave: string) => { const d = idioma(); return (d === 'es' ? ES_PLANO[clave] : PLANOS[d][clave]) ?? ES_PLANO[clave] ?? clave; };

export function idioma(): Idioma {
  try { const v = localStorage.getItem(K); return v === 'qu' || v === 'en' ? v : 'es'; } catch { return 'es'; }
}

/** Traduce un texto en español al idioma activo (si no hay traducción, lo deja en español) */
export const t = (es: string) => (idioma() === 'es' ? es : traducirTexto(es) ?? es);

/** Primer nodo de texto con contenido dentro del elemento (para no borrar íconos) */
function nodoTexto(el: HTMLElement): Text | null {
  for (const n of el.childNodes) if (n.nodeType === Node.TEXT_NODE && n.textContent!.trim()) return n as Text;
  return null;
}

/**
 * Traduce lo marcado en la página:
 *  data-i18n       → el texto del elemento (respeta los íconos que tenga dentro)
 *  data-i18n-html  → el contenido HTML (para textos con <span> de color)
 *  data-i18n-ph    → el placeholder de un campo
 */
export function traducirPagina(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const nodo = nodoTexto(el);
    if (el.dataset.es === undefined) el.dataset.es = (nodo?.textContent ?? el.textContent ?? '').trim();
    const txt = t(el.dataset.i18n || el.dataset.es);
    if (nodo) nodo.textContent = txt;
    else if (el.childElementCount === 0) el.textContent = txt;
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach((el) => {
    if (el.dataset.esHtml === undefined) el.dataset.esHtml = el.innerHTML.trim();
    const d = idioma();
    el.innerHTML = d === 'es' ? el.dataset.esHtml : DIC[d][el.dataset.esHtml] ?? el.dataset.esHtml;
  });
  root.querySelectorAll<HTMLInputElement>('[data-i18n-ph]').forEach((el) => {
    if (el.dataset.esPh === undefined) el.dataset.esPh = el.placeholder;
    el.placeholder = t(el.dataset.esPh);
  });
  document.documentElement.lang = IDIOMAS[idioma()].lang;
  if (idioma() !== 'es') { traducirTodo(root); observar(); }
}

// ---------- Traducción automática de TODO el texto visible ----------
// Antes solo se traducía lo marcado con data-i18n, por eso quedaban textos en español.
// Ahora se recorre cada texto de la página (también lo que los scripts agregan después:
// tarjetas, tablas, modales, alertas) y se traduce si está en el diccionario.
// El contenido que escriben los usuarios (nombres de eventos, lugares, personas) no se toca.
const ATRIBUTOS = ['placeholder', 'title', 'aria-label'];
const NO_TRADUCIR = 'script, style, textarea, code, [data-no-traducir], [contenteditable]';

function traducirNodoTexto(n: Text) {
  const p = n.parentElement;
  if (!p || p.closest(NO_TRADUCIR)) return;
  const original = n.textContent ?? '';
  const limpio = original.replace(/\s+/g, ' ').trim();
  if (!limpio || !/[A-Za-zÁÉÍÓÚáéíóúñÑ]/.test(limpio)) return;
  const tr = traducirTexto(limpio);
  if (tr && tr !== limpio) n.textContent = original.replace(original.trim(), tr);
}

function traducirElemento(el: Element) {
  if (el.closest('[data-no-traducir], [contenteditable]')) return; // (un <textarea> sí traduce su placeholder)
  for (const a of ATRIBUTOS) {
    const v = el.getAttribute(a);
    if (!v) continue;
    const tr = traducirTexto(v.trim());
    if (tr && tr !== v) el.setAttribute(a, tr);
  }
}

export function traducirTodo(root: ParentNode = document) {
  const base = root instanceof Document ? root.body : (root as Element);
  if (!base) return;
  const w = document.createTreeWalker(base, NodeFilter.SHOW_TEXT);
  let n: Node | null;
  while ((n = w.nextNode())) traducirNodoTexto(n as Text);
  if (base instanceof Element) traducirElemento(base);
  base.querySelectorAll?.(ATRIBUTOS.map((a) => `[${a}]`).join(',')).forEach(traducirElemento);
  const partes = document.title.split(' · ');
  document.title = partes.map((x) => traducirTexto(x) ?? x).join(' · ');
}

let observador: MutationObserver | null = null;
function observar() {
  if (observador || typeof MutationObserver === 'undefined') return;
  observador = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'characterData') traducirNodoTexto(m.target as Text);
      else if (m.type === 'attributes') traducirElemento(m.target as Element);
      else m.addedNodes.forEach((nd) => {
        if (nd.nodeType === Node.TEXT_NODE) traducirNodoTexto(nd as Text);
        else if (nd.nodeType === Node.ELEMENT_NODE) traducirTodo(nd as Element);
      });
    }
  });
  observador.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATRIBUTOS });
}

export function cambiarIdioma(i: Idioma) {
  try { localStorage.setItem(K, i); } catch {}
  location.reload(); // recarga para que también se traduzca el contenido generado por los scripts
}

/** Activa los <select data-idioma> de la página */
export function iniciarSelectorIdioma() {
  document.querySelectorAll<HTMLSelectElement>('select[data-idioma]').forEach((s) => {
    s.value = idioma();
    s.addEventListener('change', () => cambiarIdioma(s.value as Idioma));
  });
  traducirPagina();
}
