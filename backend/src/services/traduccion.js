import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { traducirLocal } from './traductor-local.js';

// Sólo se traducen campos de contenido visible de respuestas ya autorizadas.
// No se alteran objetos originales, claves de formularios ni registros MySQL.
const idiomas = new Set(['es', 'en', 'qu']);
const demo = JSON.parse(readFileSync(new URL('./traducciones-demo.json', import.meta.url), 'utf8'));
const MAX_CACHE = 6000;
const TTL = 24 * 60 * 60 * 1000;
const MAX_TEXT = 2000;
const MAX_RESPONSE = 200;
const MAX_BATCH = 32;
const MAX_CHARS = 9000;
const cache = new Map();
const inFlight = new Map();

const hash = (language, text) => createHash('sha256').update(language + '\0' + text).digest('hex');

export function extraerContenido(kind, data, incluirReclamos = false) {
  const textos = new Set();
  let privadosOmitidos = false;
  const add = (s) => { if (typeof s === 'string' && s.trim()) textos.add(s); };
  const rows = Array.isArray(data) ? data : kind === 'participantes' ? data?.data ?? [] : kind === 'tabla' ? data?.tabla ?? [] : [data];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    if (kind === 'eventos') { add(row.nombre); add(row.descripcion); add(row.lugar); }
    if (['equipos', 'participantes', 'partidos', 'reclamos'].includes(kind)) add(row.evento);
    // Los nombres de equipos son etiquetas de presentación; sus IDs y nombres almacenados no cambian.
    if (kind === 'equipos') add(row.nombre);
    if (kind === 'participantes' || kind === 'tabla') add(row.equipo);
    if (kind === 'partidos') { add(row.lugar); add(row.local); add(row.visitante); }
    if (kind === 'reclamos') {
      if (incluirReclamos) { add(row.asunto); add(row.descripcion); add(row.respuesta); }
      else if (row.asunto || row.descripcion || row.respuesta) privadosOmitidos = true;
    }
    if (kind === 'notificaciones' && typeof row.texto === 'string') {
      let m = row.texto.match(/^Nuevo evento: (.+)$/s) || row.texto.match(/^Próximo: (.+) \((?:\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4})\)$/s);
      if (m) add(m[1]);
      else {
        m = row.texto.match(/^Nuevo (?:reclamo|observacion|sugerencia): (.+)$/s) || row.texto.match(/^Tu caso "(.+)" fue (?:resuelto|respondido)$/s);
        if (m) { if (incluirReclamos) add(m[1]); else privadosOmitidos = true; }
      }
    }
  }
  return { textos: [...textos], privadosOmitidos };
}

function leerCache(key) {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (hit.expires < Date.now()) { cache.delete(key); return undefined; }
  return hit.value;
}
function guardarCache(key, value) {
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
  cache.set(key, { value, expires: Date.now() + TTL });
}
export async function traducirContenido(texts, language, { provider = traducirLocal } = {}) {
  if (!idiomas.has(language)) throw new Error('invalid-language');
  if (language === 'es') return { translations: [...new Set(texts)].map(t => [t, t]), status: 'ok' };
  const translations = [];
  const pending = [];
  let limited = false;
  for (const text of new Set(texts)) {
    if (Object.hasOwn(demo[language] ?? {}, text)) { translations.push([text, demo[language][text]]); continue; }
    if (text.length > MAX_TEXT || pending.length >= MAX_RESPONSE) { limited = true; continue; }
    const cached = leerCache(hash(language, text));
    if (cached !== undefined) { translations.push([text, cached]); continue; }
    pending.push(text);
  }
  if (!pending.length) return { translations, status: limited ? 'partial' : 'ok' };
  let failed = false;
  const batches = [];
  let batch = [], chars = 0;
  for (const text of pending) {
    if (batch.length >= MAX_BATCH || chars + text.length > MAX_CHARS) { batches.push(batch); batch = []; chars = 0; }
    batch.push(text); chars += text.length;
  }
  if (batch.length) batches.push(batch);
  // Reutiliza solicitudes en curso de otras vistas de la misma sesión/servidor.
  await Promise.all(batches.map(async group => {
    const fresh = [];
    const waits = [];
    for (const text of group) {
      const id = hash(language, text);
      const ongoing = inFlight.get(id);
      if (ongoing) waits.push(ongoing.then(v => { translations.push([text, v]); }).catch(() => { failed = true; }));
      else fresh.push(text);
    }
    if (fresh.length) {
      {
        const result = Promise.resolve().then(() => provider(fresh, language));
        for (const [i, text] of fresh.entries()) {
          const id = hash(language, text);
          const task = result.then(values => {
            if (!Array.isArray(values) || typeof values[i] !== 'string' || !values[i].trim()) throw new Error('invalid-translation');
            guardarCache(id, values[i]); return values[i];
          }).finally(() => inFlight.delete(id));
          inFlight.set(id, task);
          waits.push(task.then(v => { translations.push([text, v]); }).catch(() => { failed = true; }));
        }
      }
    }
    await Promise.all(waits);
  }));
  return { translations, status: failed ? 'unavailable' : limited ? 'partial' : 'ok' };
}

/** La API vieja conserva el mismo contrato si el cliente no solicita localización. */
export async function respuestaLocalizada(req, res, data, kind) {
  const language = req.get('X-Ayllu-Content-Language');
  if (!idiomas.has(language) || !req.user) return res.json(data);
  res.set?.('Cache-Control', 'private, no-store');
  res.vary?.('X-Ayllu-Content-Language');
  const { textos, privadosOmitidos } = extraerContenido(kind, data, process.env.TRANSLATION_INCLUDE_CLAIMS === 'true');
  let result;
  try { result = await traducirContenido(textos, language); }
  catch { result = { translations: [], status: 'unavailable' }; }
  return res.json({ __aylluLocalized: 1, data, language, ...result, privadosOmitidos });
}
