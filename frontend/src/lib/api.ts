import { API_URL } from './config';
import { humanizar, MSJ_SIN_CONEXION } from './microcopy';
import { idioma } from './i18n';
import { registrarTraducciones, informarTraduccion } from './contenido';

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
    if (redirigir) location.href = '/login';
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

/** Guarda un envío que no salió por falta de red para reintentarlo al volver la conexión */
function guardarPendiente(ruta: string, method: string, body: unknown) {
  if (body instanceof FormData || method === 'GET') return;
  try { localStorage.setItem('ap_pendiente', JSON.stringify({ ruta, method, body, pagina: location.pathname, fecha: Date.now() })); } catch {}
  avisar('api-pendiente', { ruta });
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
    if (!navigator.onLine && !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(API_URL)) {
      guardarPendiente(ruta, metodo, opciones.body);
      const guardado = metodo !== 'GET' && !(opciones.body instanceof FormData);
      throw fallo(new ApiError(0, guardado ? 'Estás sin conexión. Guardamos lo que enviaste en este dispositivo y te ofreceremos mandarlo cuando vuelva la red.' : MSJ_SIN_CONEXION));
    }
    let res: Response;
    try {
      res = await fetch(`${API_URL}/api${ruta}`, { method: metodo, headers, body });
    } catch {
      guardarPendiente(ruta, metodo, opciones.body);
      throw fallo(new ApiError(0, MSJ_SIN_CONEXION));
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
    if (data?.__aylluLocalized === 1) {
      registrarTraducciones(data.language, data.translations);
      informarTraduccion(data.status);
      return data.data as T;
    }
    return data as T;
  } finally {
    avisar('api-fin', { id });
  }
}

export const imagenUrl = (archivo?: string | null) => (archivo ? `${API_URL}/uploads/${archivo}` : null);
