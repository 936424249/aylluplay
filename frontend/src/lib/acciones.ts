import { api } from './api';
import { icon } from './icons';
import { confirmar, toast } from './ui';
import { favoritos } from './eventos';

/** Delegación de eventos para las tarjetas: favorito y eliminar (admin) */
export function activarAccionesTarjeta(cont: HTMLElement, recargar: () => unknown) {
  cont.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const fav = t.closest<HTMLButtonElement>('[data-fav]');
    if (fav) {
      const on = favoritos.alternar(Number(fav.dataset.fav));
      fav.innerHTML = icon('star', `w-4.5 h-4.5 ${on ? 'fill-current' : ''}`);
      fav.classList.toggle('text-brand-500', on);
      fav.classList.toggle('text-slate-500', !on);
      fav.setAttribute('aria-pressed', String(on));
      toast(on ? 'Agregado a favoritos' : 'Quitado de favoritos', 'info');
      return;
    }
    const del = t.closest<HTMLButtonElement>('[data-eliminar]');
    if (del) {
      const ok = await confirmar({
        titulo: 'Eliminar evento',
        mensaje: `¿Seguro que deseas eliminar "${del.dataset.nombre}"? También se eliminarán sus participantes, equipos y partidos. Esta acción no se puede deshacer.`,
        boton: 'Sí, eliminar',
        peligro: true,
      });
      if (!ok) return;
      try {
        await api(`/eventos/${del.dataset.eliminar}`, { method: 'DELETE' });
        toast('Evento eliminado');
        recargar();
      } catch (err) { toast((err as Error).message, 'error'); }
    }
  });
}
