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
  const main = document.querySelector('#contenido') ?? document.querySelector('main');
  if (!main) return;
  const el = document.createElement('p');
  el.id = 'ap-translation-notice';
  el.setAttribute('role', 'status');
  el.setAttribute('data-no-traducir', '');
  el.className = 'mb-3 rounded-xl border border-amber-500/50 p-3 text-sm';
  el.textContent = idioma() === 'en' ? 'Some new content is shown in its original language. Local translation is unavailable or incomplete.' : 'Wakin musuq willakuyqa qallariy simillanpi rikuchikun. (Traducción local no disponible o incompleta.)';
  main.prepend(el);
}
