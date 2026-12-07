// =====================================================================
//  Pruebas con usuarios reales (Actividades 20, 26 y 27)
//  - Guion de 3 tareas críticas (Think-Aloud)
//  - Cronómetro por tarea (Time on Task) y resultado (Task Completion Rate)
//  - Escala SAM (valencia, activación, dominio) tras cada flujo crítico
//  - Cuestionario SUS de 10 ítems y su puntaje (meta > 80)
//  - Bitácora de hallazgos con la mejora aplicada
//  Todo se guarda en este navegador (localStorage) y se exporta a CSV/JSON.
// =====================================================================
import { descargarCSV, hoyISO } from './ui';

export type Estado = 'exito' | 'ayuda' | 'fallo';
export type Flujo = 'A' | 'B';
export type Tarea = { id: string; titulo: string; instruccion: string; inicio: string; esperado: number; criterio: string; flujo: Flujo | null; detectar?: string };
export type SAM = { v: number; a: number; d: number };
export type Nota = { id: string; tarea: string; tipo: 'duda' | 'error' | 'bloqueo' | 'comentario'; texto: string; severidad: number; pagina: string; seg: number; mejora: string; aplicada: boolean };
export type Participante = {
  id: string; alias: string; perfil: string; fecha: string;
  resultados: Record<string, { estado: Estado; seg: number }>;
  sam: Partial<Record<Flujo, SAM>>;
  sus: number[] | null;
  notas: Nota[];
};
export type Sesion = { participante: string; tarea: number; inicio: number | null; acumulado: number; pausado: boolean; fase: 'tarea' | 'sam' | 'sus' | 'fin' };
export type Datos = { tareas: Tarea[]; flujos: Record<Flujo, string>; participantes: Participante[]; sesion: Sesion | null };

const K = 'ap_ux';

export const FLUJOS_DEF: Record<Flujo, string> = {
  A: 'Inscribir a un participante',
  B: 'Crear y publicar un evento',
};

export const TAREAS_DEF: Tarea[] = [
  {
    id: 'T1', flujo: null, inicio: '/', esperado: 60, detectar: '',
    titulo: 'Buscar y filtrar',
    instruccion: 'Quieres saber si todavía hay cupo en el campeonato de fútbol de este mes. Encuéntralo y dime cuántos cupos le quedan.',
    criterio: 'Abre el detalle del campeonato de fútbol y dice en voz alta los cupos disponibles.',
  },
  {
    id: 'T2', flujo: 'A', inicio: '/', esperado: 90, detectar: 'POST /participantes',
    titulo: 'Inscribir a una persona',
    instruccion: 'Tu vecina Rosa Quispe Huamán (DNI 45678912, celular 987654321) quiere jugar en el campeonato de fútbol. Inscríbela como jugadora.',
    criterio: 'La inscripción queda registrada y se ve la confirmación.',
  },
  {
    id: 'T3', flujo: 'B', inicio: '/', esperado: 150, detectar: 'POST /eventos',
    titulo: 'Crear un evento',
    instruccion: 'La junta vecinal organizará una faena de limpieza del canal el próximo sábado en la mañana, en la plaza principal. Regístrala para que los vecinos puedan verla.',
    criterio: 'El evento queda publicado (no como borrador) con fecha, hora y lugar.',
  },
];

/** Cuestionario SUS estándar (Brooke, 1996) en español */
export const SUS_ITEMS = [
  'Creo que me gustaría usar este sistema con frecuencia.',
  'Encontré el sistema innecesariamente complejo.',
  'Pensé que el sistema era fácil de usar.',
  'Creo que necesitaría el apoyo de una persona técnica para poder usar este sistema.',
  'Encontré que las distintas funciones del sistema estaban bien integradas.',
  'Pensé que había demasiada inconsistencia en este sistema.',
  'Imagino que la mayoría de las personas aprendería a usar este sistema muy rápidamente.',
  'Encontré el sistema muy difícil de usar.',
  'Me sentí muy seguro(a) usando el sistema.',
  'Necesité aprender muchas cosas antes de poder empezar a usar este sistema.',
];
export const LIKERT = ['Totalmente en desacuerdo', 'En desacuerdo', 'Neutral', 'De acuerdo', 'Totalmente de acuerdo'];

export const PREGUNTAS_TA = [
  '¿Qué estás buscando ahora?',
  '¿Qué esperas que pase si haces clic ahí?',
  '¿Qué te hace dudar en esta pantalla?',
  'Sigue contando en voz alta lo que piensas.',
];

// ------------------------------------------------------------ almacenamiento
export function leer(): Datos {
  try {
    const d = JSON.parse(localStorage.getItem(K) ?? 'null');
    if (d && Array.isArray(d.tareas)) return { flujos: { ...FLUJOS_DEF }, ...d };
  } catch {}
  return { tareas: structuredClone(TAREAS_DEF), flujos: { ...FLUJOS_DEF }, participantes: [], sesion: null };
}
export function guardar(d: Datos) {
  localStorage.setItem(K, JSON.stringify(d));
  window.dispatchEvent(new CustomEvent('ux-cambio'));
}
export function actualizar(fn: (d: Datos) => void) {
  const d = leer();
  fn(d);
  guardar(d);
  return d;
}
export const participante = (d: Datos, id: string) => d.participantes.find((p) => p.id === id);
export const siguienteId = (d: Datos) => `P${d.participantes.reduce((m, p) => Math.max(m, Number(p.id.slice(1)) || 0), 0) + 1}`;
export const uid = () => Math.random().toString(36).slice(2, 9);

// ------------------------------------------------------------ cronómetro
export function segundos(s: Sesion | null): number {
  if (!s) return 0;
  return Math.round((s.acumulado + (s.inicio && !s.pausado ? Date.now() - s.inicio : 0)) / 1000);
}
export const mmss = (seg: number) => `${String(Math.floor(seg / 60)).padStart(2, '0')}:${String(seg % 60).padStart(2, '0')}`;

// ------------------------------------------------------------ cálculos
/** SUS: ítems impares (r − 1), pares (5 − r); suma × 2,5 → 0 a 100 */
export function puntajeSUS(r: number[] | null): number | null {
  if (!r || r.length !== 10 || r.some((x) => !x)) return null;
  return r.reduce((s, x, i) => s + (i % 2 === 0 ? x - 1 : 5 - x), 0) * 2.5;
}
/** Escala adjetiva de Bangor, Kortum y Miller (2009) */
export function adjetivoSUS(p: number) {
  if (p >= 85) return 'Excelente';
  if (p >= 80.3) return 'Muy buena';
  if (p >= 68) return 'Buena';
  if (p >= 51) return 'Aceptable con mejoras';
  return 'Deficiente';
}
const prom = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
export const redondear = (n: number | null, dec = 1) => (n === null ? null : Math.round(n * 10 ** dec) / 10 ** dec);

export function metricasTarea(d: Datos, t: Tarea) {
  const con = d.participantes.filter((p) => p.resultados[t.id]);
  const exitos = con.filter((p) => p.resultados[t.id].estado === 'exito');
  const tiempos = exitos.map((p) => p.resultados[t.id].seg);
  const tasa = con.length ? (exitos.length / con.length) * 100 : null;
  const tiempo = prom(tiempos);
  return { evaluados: con.length, exitos: exitos.length, ayudas: con.filter((p) => p.resultados[t.id].estado === 'ayuda').length, tasa, tiempo, lenta: tiempo !== null && tiempo > t.esperado };
}

export function resumen(d: Datos) {
  const tareas = d.tareas.map((t) => ({ t, ...metricasTarea(d, t) }));
  const tasas = tareas.map((x) => x.tasa).filter((x): x is number => x !== null);
  const sus = d.participantes.map((p) => ({ p, puntaje: puntajeSUS(p.sus) })).filter((x) => x.puntaje !== null) as { p: Participante; puntaje: number }[];
  const susProm = prom(sus.map((x) => x.puntaje));
  const sam = (['A', 'B'] as Flujo[]).map((f) => {
    const xs = d.participantes.map((p) => p.sam[f]).filter((x): x is SAM => !!x);
    const v = prom(xs.map((x) => x.v)), a = prom(xs.map((x) => x.a)), dd = prom(xs.map((x) => x.d));
    // índice de malestar: baja valencia + alta activación + bajo control (cuanto más alto, peor)
    const malestar = v === null ? null : (10 - v) + (a ?? 5) + (10 - (dd ?? 5));
    return { flujo: f, nombre: d.flujos[f], n: xs.length, v, a, d: dd, malestar };
  });
  const conSam = sam.filter((s) => s.malestar !== null);
  const critico = conSam.length ? conSam.reduce((m, s) => (s.malestar! > m.malestar! ? s : m)) : null;
  return { tareas, tasaGeneral: prom(tasas), sus, susProm, sam, critico };
}

// ------------------------------------------------------------ exportar
export function exportarMetricas(d: Datos) {
  const r = resumen(d);
  const filas: (string | number)[][] = [['TASA DE ÉXITO Y TIEMPO EN TAREA'], ['Participante', ...d.tareas.flatMap((t) => [`${t.id} resultado`, `${t.id} segundos`])]];
  for (const p of d.participantes) filas.push([p.id, ...d.tareas.flatMap((t) => [p.resultados[t.id]?.estado ?? '', p.resultados[t.id]?.seg ?? ''])]);
  filas.push([]);
  filas.push(['Tarea', 'Evaluados', 'Éxitos sin ayuda', 'Con ayuda', 'Tasa de éxito (%)', 'Tiempo promedio (s)', 'Tiempo esperado (s)', '¿Más lento de lo esperado?']);
  for (const x of r.tareas) filas.push([`${x.t.id} · ${x.t.titulo}`, x.evaluados, x.exitos, x.ayudas, redondear(x.tasa) ?? '', redondear(x.tiempo) ?? '', x.t.esperado, x.lenta ? 'Sí' : 'No']);
  filas.push(['Promedio general del flujo', '', '', '', redondear(r.tasaGeneral) ?? '']);
  filas.push([]);
  filas.push(['SUS', 'Ítem 1', 'Ítem 2', 'Ítem 3', 'Ítem 4', 'Ítem 5', 'Ítem 6', 'Ítem 7', 'Ítem 8', 'Ítem 9', 'Ítem 10', 'Puntaje SUS']);
  for (const p of d.participantes) if (p.sus) filas.push([p.id, ...p.sus, puntajeSUS(p.sus) ?? '']);
  filas.push(['Promedio global', '', '', '', '', '', '', '', '', '', '', redondear(r.susProm) ?? '']);
  filas.push(['¿Supera 80?', r.susProm === null ? '' : r.susProm > 80 ? 'Sí' : 'No']);
  descargarCSV(`metricas_usabilidad_${hoyISO()}.csv`, filas);
}

export function exportarSAM(d: Datos) {
  const r = resumen(d);
  const filas: (string | number)[][] = [['Participante', 'Flujo', 'Valencia (1-9)', 'Activación (1-9)', 'Dominio (1-9)']];
  for (const p of d.participantes) for (const f of ['A', 'B'] as Flujo[]) { const s = p.sam[f]; if (s) filas.push([p.id, `${f} · ${d.flujos[f]}`, s.v, s.a, s.d]); }
  filas.push([]);
  filas.push(['Flujo', 'Evaluaciones', 'Valencia promedio', 'Activación promedio', 'Dominio promedio', 'Índice de malestar']);
  for (const s of r.sam) filas.push([`${s.flujo} · ${s.nombre}`, s.n, redondear(s.v) ?? '', redondear(s.a) ?? '', redondear(s.d) ?? '', redondear(s.malestar) ?? '']);
  if (r.critico) filas.push(['Flujo más desfavorable', `${r.critico.flujo} · ${r.critico.nombre}`]);
  descargarCSV(`sam_${hoyISO()}.csv`, filas);
}

export function exportarBitacora(d: Datos) {
  const filas: (string | number)[][] = [['Participante', 'Tarea', 'Segundo', 'Pantalla', 'Tipo', 'Severidad (1-4)', 'Observación (Think-Aloud)', 'Mejora aplicada', 'Estado']];
  for (const p of d.participantes) for (const n of p.notas) filas.push([p.id, n.tarea, n.seg, n.pagina, n.tipo, n.severidad, n.texto, n.mejora, n.aplicada ? 'Aplicada' : 'Pendiente']);
  descargarCSV(`bitacora_think_aloud_${hoyISO()}.csv`, filas);
}

export function exportarJSON(d: Datos) {
  const blob = new Blob([JSON.stringify({ ...d, sesion: null }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `pruebas_usabilidad_${hoyISO()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

// ------------------------------------------------------------ SAM (figuras)
/**
 * Figura del Self-Assessment Manikin (Bradley y Lang, 1994), dibujada en SVG.
 * dim: 'v' valencia (boca triste → sonriente), 'a' activación (calma → agitación),
 * 'd' dominio (figura pequeña → grande). nivel 1 a 5.
 */
export function maniqui(dim: 'v' | 'a' | 'd', nivel: number): string {
  const k = (nivel - 1) / 4; // 0 a 1
  const escala = dim === 'd' ? 0.55 + k * 0.45 : 0.9;
  const boca = dim === 'v' ? `M20 ${30 + 0} Q28 ${30 + (k - 0.5) * 12} 36 30` : 'M21 30 Q28 31 35 30';
  const ojosA = dim === 'a' ? 1.3 + k * 1.6 : 1.8;
  const brillo = dim === 'a'
    ? `<g stroke="currentColor" stroke-width="1.6" opacity="${0.25 + k * 0.75}">${Array.from({ length: 4 + Math.round(k * 6) }, (_, i) => {
        const ang = (i / (4 + Math.round(k * 6))) * Math.PI * 2;
        const r1 = 8, r2 = 10 + k * 7;
        return `<line x1="${28 + Math.cos(ang) * r1}" y1="${62 + Math.sin(ang) * r1}" x2="${28 + Math.cos(ang) * r2}" y2="${62 + Math.sin(ang) * r2}"/>`;
      }).join('')}<circle cx="28" cy="62" r="${2 + k * 4}" fill="currentColor" stroke="none"/></g>`
    : '';
  return `<svg viewBox="0 0 56 96" class="h-16 w-10" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <g transform="translate(28 96) scale(${escala}) translate(-28 -96)">
      <circle cx="28" cy="24" r="14"/>
      <circle cx="23" cy="21" r="${ojosA}" fill="currentColor" stroke="none"/><circle cx="33" cy="21" r="${ojosA}" fill="currentColor" stroke="none"/>
      <path d="${boca}"/>
      <path d="M14 94 L18 48 Q28 40 38 48 L42 94 Z"/>
      <path d="M18 52 L6 70 M38 52 L50 70"/>
      ${brillo}
    </g></svg>`;
}
