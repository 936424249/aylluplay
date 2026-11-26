import { API_URL } from './config';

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
    localStorage.setItem(K_TOKEN, token);
    localStorage.setItem(K_USER, JSON.stringify(usuario));
  },
  actualizarUsuario(usuario: Usuario) { localStorage.setItem(K_USER, JSON.stringify(usuario)); },
  cerrar(redirigir = true) {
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

export async function api<T = any>(ruta: string, opciones: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = sesion.token();
  if (token) headers.Authorization = `Bearer ${token}`;
  let body: BodyInit | undefined;
  if (opciones.body instanceof FormData) body = opciones.body;
  else if (opciones.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opciones.body);
  }
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api${ruta}`, { method: opciones.method ?? 'GET', headers, body });
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor. Verifica que el backend esté encendido.');
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) {
    sesion.cerrar(false);
    location.href = '/login?expirada=1';
  }
  if (!res.ok) throw new ApiError(res.status, data.mensaje ?? 'Ocurrió un error', data.errores ?? {});
  return data as T;
}

export const imagenUrl = (archivo?: string | null) => (archivo ? `${API_URL}/uploads/${archivo}` : null);
