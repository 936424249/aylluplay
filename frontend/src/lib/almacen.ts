// =====================================================================
//  Persistencia local con IndexedDB (PWA · Modalidad B de la guía final)
//  Base "aylluplay" con dos almacenes:
//   respuestas → copia de las últimas consultas GET a la API, por usuario,
//                para seguir consultando la información sin conexión.
//   pendientes → registros que no se pudieron enviar por falta de red
//                (cola); se sincronizan solos al restablecerse la conexión.
//  Al cerrar sesión se borra todo (no queda información de otra persona).
// =====================================================================
const DB = 'aylluplay';
const VERSION = 1;

export type Pendiente = { id?: number; ruta: string; method: string; body: unknown; pagina: string; fecha: number; usuario: string };
export type Respuesta = { clave: string; usuario: string; datos: unknown; fecha: number };

let conexion: Promise<IDBDatabase> | null = null;

function abrir(): Promise<IDBDatabase> {
  if (conexion) return conexion;
  conexion = new Promise((ok, mal) => {
    if (!('indexedDB' in globalThis)) return mal(new Error('IndexedDB no disponible'));
    const req = indexedDB.open(DB, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('respuestas')) db.createObjectStore('respuestas', { keyPath: 'clave' }).createIndex('usuario', 'usuario');
      if (!db.objectStoreNames.contains('pendientes')) db.createObjectStore('pendientes', { keyPath: 'id', autoIncrement: true }).createIndex('usuario', 'usuario');
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => { conexion = null; mal(req.error); };
  });
  return conexion;
}

/** Ejecuta una operación en un almacén y devuelve su resultado como promesa */
async function operar<T>(almacen: string, modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await abrir();
  return new Promise((ok, mal) => {
    const tx = db.transaction(almacen, modo);
    const req = fn(tx.objectStore(almacen));
    tx.oncomplete = () => ok(req.result as T);
    tx.onerror = () => mal(tx.error);
  });
}

// ------------------------------------------------------------ respuestas
export const guardarRespuesta = (r: Respuesta) => operar('respuestas', 'readwrite', (s) => s.put(r)).catch(() => undefined);
export const leerRespuesta = (clave: string) => operar<Respuesta | undefined>('respuestas', 'readonly', (s) => s.get(clave)).catch(() => undefined);

// ------------------------------------------------------------ pendientes
/** Un FormData (p. ej. evento con imagen) se guarda como lista de pares; IndexedDB conserva los archivos (Blob) */
export const deFormData = (fd: FormData) => ({ __formData: [...fd.entries()] });
export function aCuerpo(body: unknown): unknown {
  const b = body as { __formData?: [string, FormDataEntryValue][] } | null;
  if (!b || !Array.isArray(b.__formData)) return body;
  const fd = new FormData();
  for (const [k, v] of b.__formData) fd.append(k, v);
  return fd;
}

export const encolar = (p: Pendiente) => operar<number>('pendientes', 'readwrite', (s) => s.add(p));
export const quitarPendiente = (id: number) => operar('pendientes', 'readwrite', (s) => s.delete(id));
export async function pendientes(usuario: string): Promise<Pendiente[]> {
  try {
    const todos = await operar<Pendiente[]>('pendientes', 'readonly', (s) => s.index('usuario').getAll(usuario));
    return todos.sort((a, b) => a.fecha - b.fecha);
  } catch { return []; }
}

/** Borra todo lo guardado en este dispositivo (al cerrar sesión) */
export async function vaciarAlmacen() {
  try {
    await operar('respuestas', 'readwrite', (s) => s.clear());
    await operar('pendientes', 'readwrite', (s) => s.clear());
  } catch {}
}
