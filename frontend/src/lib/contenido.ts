import { idioma, t } from './i18n';
import type { Idioma } from './i18n';

const mapas: Record<Idioma, Map<string, string>> = { es: new Map(), en: new Map(), qu: new Map() };
export function registrarTraducciones(lang: unknown, pairs: unknown) {
  if ((lang !== 'es' && lang !== 'en' && lang !== 'qu') || !Array.isArray(pairs)) return;
  const mapa = mapas[lang];
  for (const p of pairs) {
    if (!Array.isArray(p) || typeof p[0] !== 'string' || typeof p[1] !== 'string') continue;
    if (mapa.size >= 6000) { const k = mapa.keys().next().value; if (k !== undefined) mapa.delete(k); }
    mapa.set(p[0], p[1]);
  }
}
export function contenido(texto: string): string {
  return mapas[idioma()].get(texto) ?? texto;
}
export function notificacion(texto: string): string {
  const m = texto.match(/^Próximo: (.+) \(([^)]+)\)$/s);
  if (m) return `${t('Próximo:')} ${contenido(m[1])} (${m[2]})`;
  return t(texto);
}
export function informarTraduccion(status: unknown) {
  if (idioma() === 'es' || !['disabled', 'partial', 'unavailable'].includes(String(status))) return;
  if (document.getElementById('ap-translation-notice')) return;
  // [Evaluación heurística H2] Antes el aviso mezclaba quechua con una frase técnica en español
  // («Traducción local no disponible o incompleta») y aparecía en cada página.
  // Ahora está escrito por completo en el idioma elegido, explica qué se mantiene igual y se puede cerrar.
  try { if (sessionStorage.getItem('ap_aviso_traduccion') === '1') return; } catch {}
  const main = document.querySelector('#contenido') ?? document.querySelector('main');
  if (!main) return;
  const el = document.createElement('div');
  el.id = 'ap-translation-notice';
  el.setAttribute('role', 'status');
  el.setAttribute('data-no-traducir', '');
  el.className = 'mb-3 flex items-start gap-3 rounded-xl border border-amber-500/50 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200';
  const txt = idioma() === 'en'
    ? ['Event names, places and descriptions are shown as their organizers wrote them.', 'Close']
    : ['Raymikunapa sutinkuna, maypi kananku hinaspa willakuyninkunaqa qillqasqanku hinallam rikuchikun.', 'Wichqay'];
  el.innerHTML = `<span class="flex-1"></span><button type="button" class="shrink-0 rounded-lg px-2 py-1 font-semibold underline"></button>`;
  (el.firstElementChild as HTMLElement).textContent = txt[0];
  const b = el.querySelector('button')!;
  b.textContent = txt[1];
  b.addEventListener('click', () => { try { sessionStorage.setItem('ap_aviso_traduccion', '1'); } catch {} el.remove(); });
  main.prepend(el);
}
