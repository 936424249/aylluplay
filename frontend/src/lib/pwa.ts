import type { Evento } from './eventos';
import { sesion } from './api';

const KEY = 'ap_pwa_catalogo_v1';
/** Copia manual de eventos públicos. Sin contactos, participantes, tokens ni respuestas API completas. */
export function guardarCatalogoOffline(eventos: Evento[]): number {
  const user = sesion.usuario();
  if (!sesion.token() || user?.id == null) throw new Error('Inicia sesión para guardar eventos.');
  const items = eventos.filter(e => Number(e.registro_publico) === 1 && ['publicado', 'en_curso'].includes(e.estado))
    .slice(0, 200).map(e => ({ nombre: String(e.nombre ?? '').slice(0, 200), lugar: String(e.lugar ?? '').slice(0, 200), inicio: String(e.fecha_inicio ?? '').slice(0, 10), fin: String(e.fecha_fin ?? '').slice(0, 10) }));
  localStorage.setItem(KEY, JSON.stringify({ owner: String(user.id), savedAt: Date.now(), items }));
  return items.length;
}
