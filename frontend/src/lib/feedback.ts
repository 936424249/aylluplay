// =====================================================================
//  Retroalimentación multimodal (sonido + vibración) de AylluPlay
//  - Sonidos generados con Web Audio API (sin archivos de audio)
//  - Vibración con Vibration API (Chrome Android)
//  - Respeta las preferencias del usuario (WCAG 1.4.2)
// =====================================================================

export type Estado = 'exito' | 'error' | 'cancelacion' | 'progreso';
export type Prefs = { sonido: boolean; vibracion: boolean; volumen: number; clics: boolean };

const K = 'ap_feedback';
const PREFS_BASE: Prefs = { sonido: true, vibracion: true, volumen: 0.3, clics: true };

export function leerPrefs(): Prefs {
  try { return { ...PREFS_BASE, ...JSON.parse(localStorage.getItem(K) ?? '{}') }; } catch { return { ...PREFS_BASE }; }
}
export function guardarPrefs(p: Partial<Prefs>) {
  const nuevas = { ...leerPrefs(), ...p };
  try { localStorage.setItem(K, JSON.stringify(nuevas)); } catch {}
  document.dispatchEvent(new CustomEvent('feedback-prefs', { detail: nuevas }));
  return nuevas;
}

// ---------- Matriz de firmas (documentación usada también por la página de laboratorio) ----------
export const FIRMAS: Record<Estado, { nombre: string; sonido: string; haptico: number[]; hapticoTxt: string; mapeo: string; icono: string; color: string }> = {
  exito: {
    nombre: 'Éxito',
    sonido: 'Intervalo ascendente de quinta justa Do5 (523 Hz) → Sol5 (784 Hz). Onda senoidal, 2 notas de 100 y 140 ms (≈ 250 ms).',
    haptico: [40],
    hapticoTxt: '1 pulso corto de 40 ms',
    mapeo: 'Lo que sube = logro / afirmación',
    icono: 'checkCircle',
    color: 'emerald',
  },
  error: {
    nombre: 'Error',
    sonido: 'Grave y disonante: La3 + La♯3 (220 + 233 Hz, segunda menor) que caen a Mi3 (165 Hz). Onda cuadrada (áspera), 450 ms.',
    haptico: [200, 100, 200, 100, 200],
    hapticoTxt: '3 pulsos largos de 200 ms con pausas de 100 ms (≈ 800 ms)',
    mapeo: 'Grave + disonancia = alerta / problema',
    icono: 'alert',
    color: 'rose',
  },
  cancelacion: {
    nombre: 'Cancelación',
    sonido: 'Glissando descendente suave y consonante Sol4 (392 Hz) → Do4 (262 Hz). Onda triangular, volumen 50 %, 350 ms.',
    haptico: [80, 120, 80],
    hapticoTxt: '2 pulsos medios de 80 ms con pausa de 120 ms',
    mapeo: 'Baja sin aspereza = "se deshizo", neutro',
    icono: 'x',
    color: 'slate',
  },
  progreso: {
    nombre: 'Progreso',
    sonido: 'Tic agudo Do6 (1047 Hz), 30 ms, onda triangular, volumen 25 %, repetido cada 500 ms mientras dura la tarea.',
    haptico: [15],
    hapticoTxt: 'Micro-pulso de 15 ms en cada tic (cada 500 ms)',
    mapeo: 'Ritmo constante = "sigue trabajando"',
    icono: 'refresh',
    color: 'blue',
  },
};

// ---------- Motor de audio ----------
let ctx: AudioContext | null = null;
function audio() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as any).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tono(frecuencias: number | number[], inicio: number, dur: number, tipo: OscillatorType, vol = 1, frecFinal?: number) {
  const p = leerPrefs();
  if (!p.sonido || p.volumen <= 0) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + inicio;
  for (const f of ([] as number[]).concat(frecuencias)) {
    const osc = ac.createOscillator();
    const gan = ac.createGain();
    osc.type = tipo;
    osc.frequency.setValueAtTime(f, t);
    if (frecFinal) osc.frequency.exponentialRampToValueAtTime(frecFinal * (f / ([] as number[]).concat(frecuencias)[0]), t + dur);
    // envolvente: ataque de 10 ms y caída exponencial (evita "clics")
    gan.gain.setValueAtTime(0.0001, t);
    gan.gain.exponentialRampToValueAtTime(Math.max(0.0002, p.volumen * vol), t + 0.01);
    gan.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gan).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
}

function vibrar(patron: number[]) {
  if (!leerPrefs().vibracion) return;
  try { navigator.vibrate?.(patron); } catch {}
}

export const soportaVibracion = () => typeof navigator !== 'undefined' && 'vibrate' in navigator;

// ---------- API pública ----------
export const feedback = {
  exito() {
    tono(523.25, 0, 0.1, 'sine');
    tono(783.99, 0.11, 0.14, 'sine');
    vibrar(FIRMAS.exito.haptico);
  },
  error() {
    tono([220, 233.08], 0, 0.45, 'square', 0.45, 164.81);
    vibrar(FIRMAS.error.haptico);
  },
  cancelacion() {
    tono(392, 0, 0.35, 'triangle', 0.5, 261.63);
    vibrar(FIRMAS.cancelacion.haptico);
  },
  /** Inicio de sesión o registro correcto: arpegio ascendente Do5-Mi5-Sol5 (bienvenida, ≈ 450 ms) */
  bienvenida() {
    tono(523.25, 0, 0.12, 'sine');
    tono(659.25, 0.13, 0.12, 'sine');
    tono(783.99, 0.26, 0.2, 'sine');
    vibrar([40, 60, 40]);
  },
  /** Cierre de sesión: el mismo arpegio pero descendente y más suave Sol5-Mi5-Do5 (despedida, ≈ 450 ms) */
  despedida() {
    tono(783.99, 0, 0.12, 'sine', 0.7);
    tono(659.25, 0.13, 0.12, 'sine', 0.7);
    tono(523.25, 0.26, 0.2, 'sine', 0.7);
    vibrar([30]);
  },
  /** Aviso neutro de dos notas iguales (La4-La4): "atención, necesito que decidas" (conflictos y sugerencias) */
  aviso() {
    tono(440, 0, 0.09, 'sine', 0.8);
    tono(440, 0.16, 0.09, 'sine', 0.8);
    vibrar([60, 80, 60]);
  },
  tic() {
    tono(1046.5, 0, 0.03, 'triangle', 0.25);
    vibrar(FIRMAS.progreso.haptico);
  },
  /** "Toc" muy corto y suave al pulsar un botón: confirma que el toque se registró */
  tap() {
    if (!leerPrefs().clics) return;
    tono(660, 0, 0.045, 'sine', 0.35);
  },
  /** Inicia los tics de progreso; devuelve una función para detenerlos */
  progreso(): () => void {
    feedback.tic();
    const id = window.setInterval(() => feedback.tic(), 500);
    return () => window.clearInterval(id);
  },
  /** Reproduce un estado por nombre (para pruebas). Progreso dura `msProgreso`. */
  reproducir(e: Estado, msProgreso = 2000) {
    if (e === 'progreso') { const parar = feedback.progreso(); window.setTimeout(parar, msProgreso); }
    else feedback[e]();
  },
};

/**
 * Sonido al pulsar botones y enlaces con forma de botón (también con Enter / Espacio).
 * Se puede apagar en Configuración → "Sonido al pulsar botones".
 * No suena en botones deshabilitados ni en los que ya producen su propio sonido de éxito/error.
 */
export function iniciarSonidoBotones() {
  document.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('button, [role="button"], a.btn, a[class*="btn-"], .nav-link, .chip-tab, .tile-facil, summary');
    if (!el || (el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true' || el.dataset.sinSonido !== undefined) return;
    feedback.tap();
  }, true);
};
/** Espera a que termine un sonido antes de cambiar de página (si el sonido está apagado no se espera) */
export const esperarSonido = (ms = 480) => new Promise<void>((ok) => setTimeout(ok, leerPrefs().sonido ? ms : 0));
