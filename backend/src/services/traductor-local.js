import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const MODEL = 'Xenova/nllb-200-distilled-600M';
const CACHE = fileURLToPath(new URL('../../.modelos/', import.meta.url));
const LANG = { en: 'eng_Latn', qu: 'quy_Latn' };
let modelo, cola = Promise.resolve();
const palabras = s => s.toLocaleLowerCase().match(/\p{L}+(?:['’]\p{L}+)*/gu) ?? [];
const numeros = s => (s.match(/\d+/g) ?? []).sort().join('|');
export function traduccionValida(original, salida) {
  if (typeof salida !== 'string' || !salida.trim()) return false;
  const a = original.trim(), b = salida.trim();
  if (!/\p{L}/u.test(b) || numeros(a) !== numeros(b)) return false;
  if (b.length > Math.max(36, a.length * 2.8 + 12)) return false;
  const p = palabras(b), origen = palabras(a);
  if (p.length > Math.max(6, origen.length * 2.5 + 3)) return false;
  if (/(?:[♪♫♬♩])/.test(b) && !/(?:[♪♫♬♩])/.test(a)) return false;
  if (/(.)\1{5,}/u.test(b) && !/(.)\1{5,}/u.test(a)) return false;
  for (let n = 1; n <= 5; n++) {
    for (let i = 0; i + n * 3 <= p.length; i++) {
      const parte = p.slice(i, i+n).join(' ');
      if (parte === p.slice(i+n,i+2*n).join(' ') && parte === p.slice(i+2*n,i+3*n).join(' ')) return false;
    }
  }
  const conteo = new Map();
  for (const w of p) conteo.set(w, (conteo.get(w) ?? 0) + 1);
  if (p.length >= 5 && [...conteo.values()].some(n => n >= 4 && n/p.length > .4)) return false;
  return true;
}
// Conservar ubicaciones y nombres propios: evitar que el modelo invente topónimos.
export function preparar(texto, destino) {
  const t = texto.trim();
  if (!/\p{L}/u.test(t)) return { directo: texto };
  const lugar = t.match(/^(estadio|coliseo|cancha|parque|campo deportivo)\s+(.+)$/iu);
  if (lugar && palabras(t).length <= 12 && !/[.!?;\n]/.test(t)) return { directo: texto };
  const inter = t.match(/^(?:(?:campeonato|torneo|competencia)\s+(?:de\s+)?)?inter\s*carreras(?:\s+(\d{4}))?$/iu);
  if (inter && destino === 'en') return { directo: 'Inter-program competition' + (inter[1] ? ' ' + inter[1] : '') };
  if (inter) return { entrada: 'Competencia entre carreras universitarias' + (inter[1] ? ' ' + inter[1] : '') };
  return { entrada: t.replace(/\binter\s*carreras\b/gi, 'competencia entre carreras universitarias') };
}
async function cargar(descargar = false) {
  if (!modelo) {
    modelo = (async () => {
      const { pipeline, env } = await import('@huggingface/transformers');
      env.cacheDir = CACHE;
      env.allowRemoteModels = descargar;
      env.allowLocalModels = true;
      return pipeline('translation', MODEL, {
        device: 'cpu', dtype: 'q8', cache_dir: CACHE, local_files_only: !descargar,
        ...(descargar ? { progress_callback: p => { if (p.status === 'done') console.log('Descargado:', p.file); } } : {})
      });
    })().catch(e => { modelo = undefined; throw e; });
  }
  return modelo;
}
export function traducirLocal(textos, destino) {
  if (destino === 'es') return Promise.resolve([...textos]);
  if (!LANG[destino]) return Promise.reject(new Error('Idioma no válido'));
  const tarea = cola.then(async () => {
    const salida = [];
    for (const texto of textos) {
      const p = preparar(texto, destino);
      if ('directo' in p) { salida.push(p.directo); continue; }
      try {
        const traductor = await cargar(false);
        const limite = Math.min(160, Math.max(16, Math.ceil(p.entrada.length / 2) + 8));
        const r = await traductor(p.entrada, {
          src_lang: 'spa_Latn', tgt_lang: LANG[destino], max_new_tokens: limite,
          num_beams: 2, do_sample: false, no_repeat_ngram_size: 3, repetition_penalty: 1.15
        });
        const valor = r?.[0]?.translation_text?.trim();
        if (!traduccionValida(texto, valor)) { salida.push(null); continue; }
        salida.push(valor);
      } catch (e) { console.warn('Traducción local no disponible:', e.message); salida.push(null); }
    }
    return salida;
  });
  cola = tarea.catch(() => {});
  return tarea;
}
if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  try {
    if (!['--descargar','--probar'].includes(process.argv[2])) throw new Error('Usa --descargar o --probar');
    await cargar(process.argv[2] === '--descargar');
    const { env } = await import('@huggingface/transformers'); env.allowRemoteModels = false;
    const textos = ['Campeonato inter carreras 2010', 'Habrá un torneo de fútbol en la comunidad.', 'Estadio Maucacalle', 'INTERCARRERAS 2026', 'Campeonato de Free Fire 2027'];
    for (const lang of ['en','qu']) console.log(lang, await traducirLocal(textos, lang));
    console.log('OK: prueba local completada (null = se conserva el original).', CACHE);
  } catch (e) { console.error('No se pudo preparar el traductor:', e.message); process.exitCode = 1; }
}
