// =====================================================================
//  Idiomas de AylluPlay: Español (es) y Quechua chanka – Runasimi (qu)
//  Diccionarios: src/i18n/es.json y src/i18n/qu.json (misma estructura de claves)
//  ⚠ Traducciones de referencia: validarlas con un hablante de quechua.
// =====================================================================
export type Idioma = 'es' | 'qu';
const K = 'ap_idioma';

import es from '../i18n/es.json';
import qu from '../i18n/qu.json';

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
const QU_PLANO = aplanar(qu as Dic);

/** Texto en español → texto en quechua (se emparejan por la misma clave en ambos JSON) */
export const QU: Record<string, string> = Object.fromEntries(
  Object.entries(ES_PLANO).filter(([k]) => QU_PLANO[k]).map(([k, v]) => [v, QU_PLANO[k]]),
);

/** Traducción por clave del diccionario, ej. tk('menu.inicio') */
export const tk = (clave: string) => (idioma() === 'qu' ? QU_PLANO[clave] : ES_PLANO[clave]) ?? ES_PLANO[clave] ?? clave;

export function idioma(): Idioma {
  try { return localStorage.getItem(K) === 'qu' ? 'qu' : 'es'; } catch { return 'es'; }
}

/** Traduce un texto en español al idioma activo (si no hay traducción, lo deja en español) */
export const t = (es: string) => (idioma() === 'qu' ? QU[es] ?? es : es);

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
    el.innerHTML = idioma() === 'qu' ? QU[el.dataset.esHtml] ?? el.dataset.esHtml : el.dataset.esHtml;
  });
  root.querySelectorAll<HTMLInputElement>('[data-i18n-ph]').forEach((el) => {
    if (el.dataset.esPh === undefined) el.dataset.esPh = el.placeholder;
    el.placeholder = t(el.dataset.esPh);
  });
  document.documentElement.lang = idioma() === 'qu' ? 'qu' : 'es';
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
