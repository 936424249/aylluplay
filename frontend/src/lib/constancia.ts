// =====================================================================
//  [Norman · Nivel reflexivo] Constancia de inscripción
//  Al terminar una inscripción el usuario se lleva un documento ordenado,
//  con código, datos del evento y estado: respaldo de que el trámite quedó
//  bien hecho y algo que puede mostrar (al delegado, al colegio, a la familia).
//  Se abre en una pestaña nueva lista para imprimir o "Guardar como PDF".
// =====================================================================
import { APP, CATEGORIAS, ESTADOS_PART, TIPOS } from './config';
import { esc, fecha, hora, rangoFechas, hoyISO } from './ui';
import type { Evento } from './eventos';

export type Inscripcion = {
  id: number; evento_id: number; nombres: string; apellidos: string; dni: string; telefono: string;
  categoria: string; estado: string; equipo?: string | null; creado_en: string;
};

export const codigoInscripcion = (p: Pick<Inscripcion, 'id' | 'evento_id'>) =>
  `AP-${String(p.evento_id).padStart(3, '0')}-${String(p.id).padStart(5, '0')}`;

const NOTA_ESTADO: Record<string, string> = {
  pendiente: 'La inscripción fue recibida y está en revisión. El organizador la confirmará antes del evento; el cambio se verá en la campana de notificaciones de AylluPlay.',
  confirmado: 'La inscripción está confirmada por el organizador. Presenta esta constancia y tu DNI el día del evento.',
  rechazado: 'La inscripción no fue aceptada. Comunícate con el organizador o envía una observación desde AylluPlay.',
};

export function abrirConstancia(p: Inscripcion, ev: Evento) {
  const w = window.open('', '_blank');
  if (!w) return false;
  const tipo = TIPOS[ev.tipo] ?? TIPOS.deportivo;
  const est = ESTADOS_PART[p.estado] ?? ESTADOS_PART.pendiente;
  const color = { confirmado: '#059669', pendiente: '#b45309', rechazado: '#e11d48' }[p.estado] ?? '#b45309';
  const fila = (k: string, v: string) => `<tr><th>${k}</th><td>${v}</td></tr>`;
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8">
<title>Constancia ${codigoInscripcion(p)} · ${esc(APP.nombre)}</title>
<style>
  *{box-sizing:border-box} body{margin:0;background:#eef2f7;font-family:"Segoe UI",system-ui,sans-serif;color:#0b1f3a}
  .hoja{max-width:760px;margin:24px auto;background:#fff;border-radius:16px;box-shadow:0 10px 30px rgb(11 31 58/.12);overflow:hidden}
  header{background:linear-gradient(135deg,#0b1f3a,#163661);color:#fff;padding:24px 32px;display:flex;justify-content:space-between;align-items:center;gap:16px}
  .logo{font-size:26px;font-weight:800;letter-spacing:-.5px}.logo span{color:#f97316}
  .lema{font-size:12px;opacity:.8;margin-top:2px}
  .codigo{text-align:right;font-size:12px;opacity:.85}.codigo b{display:block;font-size:18px;letter-spacing:1px;opacity:1;margin-top:2px}
  main{padding:28px 32px}
  h1{margin:0 0 4px;font-size:22px} .sub{margin:0 0 20px;color:#475569;font-size:14px}
  .estado{display:inline-block;padding:6px 14px;border-radius:999px;font-weight:700;font-size:13px;color:#fff;background:${color}}
  .nota{margin:12px 0 22px;padding:12px 14px;border-left:4px solid ${color};background:#f8fafc;font-size:13px;color:#334155;border-radius:0 8px 8px 0}
  h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#64748b;margin:22px 0 8px}
  table{width:100%;border-collapse:collapse;font-size:14px}
  th{width:38%;text-align:left;font-weight:600;color:#475569;padding:8px 0;border-bottom:1px solid #e2e8f0}
  td{padding:8px 0;border-bottom:1px solid #e2e8f0;font-weight:600}
  .tipo{color:${tipo.color}}
  .firmas{display:flex;gap:40px;margin-top:48px}.firmas div{flex:1;border-top:1px solid #94a3b8;padding-top:6px;font-size:12px;color:#475569;text-align:center}
  footer{padding:14px 32px;background:#f8fafc;font-size:11px;color:#64748b;display:flex;justify-content:space-between;gap:12px}
  .acciones{max-width:760px;margin:0 auto 24px;display:flex;justify-content:flex-end;gap:8px}
  button{font:inherit;font-weight:700;border:0;border-radius:10px;padding:10px 18px;cursor:pointer}
  .imp{background:#f97316;color:#fff}.cer{background:#fff;color:#0b1f3a;border:1px solid #cbd5e1}
  @media print{body{background:#fff}.hoja{box-shadow:none;margin:0;border-radius:0}.acciones{display:none}header,.estado{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
<div class="hoja">
  <header>
    <div><div class="logo">${esc(APP.parte1)}<span>${esc(APP.parte2)}</span></div><div class="lema">${esc(APP.lema)}</div></div>
    <div class="codigo">Código de inscripción<b>${codigoInscripcion(p)}</b></div>
  </header>
  <main>
    <h1>Constancia de inscripción</h1>
    <p class="sub">Se deja constancia de que la siguiente persona fue registrada en el evento indicado.</p>
    <span class="estado">${esc(est.label)}</span>
    <div class="nota">${NOTA_ESTADO[p.estado] ?? ''}</div>

    <h2>Participante</h2>
    <table>
      ${fila('Apellidos y nombres', `${esc(p.apellidos)}, ${esc(p.nombres)}`)}
      ${fila('DNI', esc(p.dni))}
      ${fila('Categoría', esc(CATEGORIAS[p.categoria]?.label ?? p.categoria))}
      ${fila('Equipo', esc(p.equipo ?? 'Individual (sin equipo)'))}
      ${fila('Fecha de registro', fecha(p.creado_en.slice(0, 10)))}
    </table>

    <h2>Evento</h2>
    <table>
      ${fila('Evento', esc(ev.nombre))}
      ${fila('Tipo', `<span class="tipo">${esc(tipo.label)}</span>`)}
      ${fila('Fecha', esc(rangoFechas(ev.fecha_inicio, ev.fecha_fin)))}
      ${fila('Horario', `${hora(ev.hora_inicio)} – ${hora(ev.hora_fin)}`)}
      ${fila('Lugar', esc(ev.lugar))}
      ${fila('Organizador / contacto', `${esc(ev.contacto_nombre)} · ${esc(ev.contacto_telefono)}`)}
    </table>

    <div class="firmas"><div>Participante</div><div>Organizador del evento</div></div>
  </main>
  <footer><span>Documento generado con ${esc(APP.nombre)} el ${fecha(hoyISO())}.</span><span>Verificable con el organizador usando el código ${codigoInscripcion(p)}.</span></footer>
</div>
<div class="acciones"><button class="cer" onclick="window.close()">Cerrar</button><button class="imp" onclick="window.print()">Imprimir / Guardar PDF</button></div>
</body></html>`);
  w.document.close();
  return true;
}
