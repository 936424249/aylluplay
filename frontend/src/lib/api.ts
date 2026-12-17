import { API_URL } from './config';
import { humanizar, MSJ_SIN_CONEXION, MSJ_EN_COLA } from './microcopy';
import { idioma } from './i18n';
import { registrarTraducciones, informarTraduccion } from './contenido';
import { feedback, esperarSonido } from './feedback';
import { encolar, guardarRespuesta, leerRespuesta, vaciarAlmacen, deFormData } from './almacen';

export type Usuario = { id: number; nombres: string; apellidos: string; dni: string; email: string; telefono: string; rol: 'admin' | 'usuario' };

const K_TOKEN = 'ap_token';
const K_USER = 'ap_usuario';

export const sesion = {
  token: (): string | null => localStorage.getItem(K_TOKEN),
  usuario: (): Usuario | null => {
    try { return JSON.parse(localStorage.getItem(K_USER) ?? 'null'); } catch { return null; }
  },
  esAdmin: () => sesion.usuario()?.rol === 'admin',
  guardar(token: string, usuario: Usuario) {
    if (sesion.usuario()?.id !== usuario.id) localStorage.removeItem('ap_pwa_catalogo_v1');
    localStorage.setItem(K_TOKEN, token);
    localStorage.setItem(K_USER, JSON.stringify(usuario));
  },
  actualizarUsuario(usuario: Usuario) { localStorage.setItem(K_USER, JSON.stringify(usuario)); },
  cerrar(redirigir = true) {
    localStorage.removeItem('ap_pwa_catalogo_v1');
    localStorage.removeItem(K_TOKEN);
    localStorage.removeItem(K_USER);
    localStorage.removeItem('ap_pendiente');
    // PWA: borra la copia local (IndexedDB) para que no quede información de esta cuenta en el equipo
    const fin = vaciarAlmacen();
    if (redirigir) {
      // Sonido de despedida (distinto al de bienvenida); se espera a que suene antes de ir al login
      feedback.despedida();
      Promise.all([fin, esperarSonido()]).finally(() => { location.href = '/login'; });
    }
  },
};

export class ApiError extends Error {
  status: number;
  errores: Record<string, string>;
  constructor(status: number, mensaje: string, errores: Record<string, string> = {}) {
    super(mensaje);
    this.status = status;
    this.errores = errores;
  }
}

// ---------------------------------------------------------------------
//  Sincronía UI ↔ API (Actividad 25) y recuperación (Actividad 24)
//  Cada petición avisa a la interfaz con eventos del navegador:
//   api-inicio / api-fin → barra de progreso arriba (lib/progreso.ts)
//   api-ok               → borra el borrador guardado del formulario (lib/conexion.ts)
//   api-fallo            → panel de recuperación 500 / sin red (lib/recuperacion.ts)
//  Los mensajes técnicos se cambian por mensajes humanos (lib/microcopy.ts).
// ---------------------------------------------------------------------
const avisar = (nombre: string, detalle: Record<string, unknown>) => {
  try { window.dispatchEvent(new CustomEvent(nombre, { detail: detalle })); } catch {}
};

/** Simulación de fallos para las pruebas (se activa en Configuración → Pruebas de recuperación) */
export function fallaSimulada(): number {
  try { return Number(sessionStorage.getItem('ap_simular_fallo') ?? 0); } catch { return 0; }
}

/** Guarda en la cola de IndexedDB un envío que no salió por falta de red; se sincroniza al volver la conexión */
async function guardarPendiente(ruta: string, method: string, body: unknown): Promise<boolean> {
  const usuario = sesion.usuario();
  if (method === 'GET' || !usuario) return false;
  try {
    await encolar({ ruta, method, body: body instanceof FormData ? deFormData(body) : body, pagina: location.pathname, fecha: Date.now(), usuario: String(usuario.id) });
    avisar('api-pendiente', { ruta });
    return true;
  } catch { return false; }
}

/** Clave de la copia local de una consulta: depende de la cuenta y del idioma */
const claveCache = (ruta: string) => `${sesion.usuario()?.id ?? 'anonimo'}|${idioma()}|${ruta}`;

/** Sin red: devuelve la última copia guardada de una consulta GET (o null si no hay) */
async function desdeCache<T>(ruta: string): Promise<T | null> {
  if (!sesion.token()) return null;
  const r = await leerRespuesta(claveCache(ruta));
  if (!r) return null;
  avisar('api-cache', { ruta, fecha: r.fecha });
  return r.datos as T;
}

export async function api<T = any>(ruta: string, opciones: { method?: string; body?: unknown; silencioso?: boolean } = {}): Promise<T> {
  const metodo = opciones.method ?? 'GET';
  const headers: Record<string, string> = {};
  const token = sesion.token();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
    if (metodo.toUpperCase() === 'GET' && idioma() !== 'es') headers['X-Ayllu-Content-Language'] = idioma();
  }
  let body: BodyInit | undefined;
  if (opciones.body instanceof FormData) body = opciones.body;
  else if (opciones.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opciones.body);
  }
  const id = Math.random().toString(36).slice(2);
  avisar('api-inicio', { id, ruta, metodo });
  const fallo = (err: ApiError) => {
    if (!opciones.silencioso) avisar('api-fallo', { ruta, metodo, status: err.status, mensaje: err.message });
    return err;
  };
  try {
    // Prueba de recuperación: responde como si el servidor hubiera fallado
    const sim = fallaSimulada();
    if (sim) {
      await new Promise((r) => setTimeout(r, 400));
      throw fallo(new ApiError(sim, humanizar(sim, sim === 503 ? 'No se pudo conectar a la base de datos. ¿Está encendido MySQL?' : 'Error interno del servidor')));
    }
    // Sin red: las consultas se responden con la copia local y los envíos se ponen en cola
    const sinRed = async (): Promise<T> => {
      if (metodo === 'GET') {
        const copia = await desdeCache<T>(ruta);
        if (copia !== null) return copia;
        throw fallo(new ApiError(0, MSJ_SIN_CONEXION));
      }
      const guardado = await guardarPendiente(ruta, metodo, opciones.body);
      throw fallo(new ApiError(0, guardado ? MSJ_EN_COLA : MSJ_SIN_CONEXION));
    };
    if (!navigator.onLine && !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(API_URL)) return await sinRed();
    let res: Response;
    try {
      res = await fetch(`${API_URL}/api${ruta}`, { method: metodo, headers, body });
    } catch {
      return await sinRed();
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && token) {
      sesion.cerrar(false);
      location.href = '/login?expirada=1';
    }
    if (!res.ok) {
      const err = new ApiError(res.status, humanizar(res.status, data.mensaje ?? 'Ocurrió un error'), data.errores ?? {});
      if (res.status >= 500) throw fallo(err);
      throw err;
    }
    if (metodo !== 'GET') avisar('api-ok', { ruta, metodo });
    let resultado: T = data as T;
    if (data?.__aylluLocalized === 1) {
      registrarTraducciones(data.language, data.translations);
      informarTraduccion(data.status);
      resultado = data.data as T;
    }
    // Copia local para consultar sin conexión (solo con sesión iniciada)
    if (metodo === 'GET' && sesion.token()) guardarRespuesta({ clave: claveCache(ruta), usuario: String(sesion.usuario()?.id ?? ''), datos: resultado, fecha: Date.now() });
    return resultado;
  } finally {
    avisar('api-fin', { id });
  }
}

export const imagenUrl = (archivo?: string | null) => (archivo ? `${API_URL}/uploads/${archivo}` : null);
