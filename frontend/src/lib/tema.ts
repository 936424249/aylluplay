export type Tema = 'claro' | 'oscuro' | 'sistema';
const K = 'ap_tema';

export const temaActual = (): Tema => (localStorage.getItem(K) as Tema) ?? 'sistema';

export function aplicarTema(t: Tema = temaActual()) {
  const altoContraste = document.documentElement.classList.contains('alto-contraste');
  const oscuro = !altoContraste && (t === 'oscuro' || (t === 'sistema' && matchMedia('(prefers-color-scheme: dark)').matches));
  document.documentElement.classList.toggle('dark', oscuro);
  document.querySelectorAll('[data-tema-icono]').forEach((el) => {
    el.querySelector('.ic-sol')?.classList.toggle('hidden', !oscuro);
    el.querySelector('.ic-luna')?.classList.toggle('hidden', oscuro);
  });
  document.dispatchEvent(new CustomEvent('tema-cambiado'));
}

export function fijarTema(t: Tema) {
  localStorage.setItem(K, t);
  aplicarTema(t);
}

export function alternarTema() {
  fijarTema(document.documentElement.classList.contains('dark') ? 'claro' : 'oscuro');
}

export function iniciarBotonesTema() {
  document.querySelectorAll('[data-tema-toggle]').forEach((b) => b.addEventListener('click', alternarTema));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => temaActual() === 'sistema' && aplicarTema());
  aplicarTema();
}
