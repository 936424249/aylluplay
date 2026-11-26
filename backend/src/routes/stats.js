import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { hoyLima } from '../validators.js';

const r = Router();
r.use(requireAuth);

r.get('/', async (req, res) => {
  const hoy = hoyLima();
  const visible = req.user.rol === 'admin' ? '1=1' : `(estado <> 'borrador' OR creado_por = ${Number(req.user.id)})`;
  const [e] = await query(
    `SELECT COUNT(*) total,
       COALESCE(SUM(estado IN ('publicado','en_curso') AND fecha_fin >= ?),0) activos,
       COALESCE(SUM(fecha_inicio > ? AND estado <> 'cancelado'),0) proximos,
       COALESCE(SUM(estado = 'finalizado'),0) finalizados
     FROM eventos WHERE ${visible}`, [hoy, hoy]);
  const porTipo = await query(`SELECT tipo, COUNT(*) total FROM eventos WHERE ${visible} GROUP BY tipo`);
  const [{ participantes }] = await query("SELECT COUNT(*) participantes FROM participantes WHERE estado <> 'rechazado'");
  const [{ usuarios }] = await query('SELECT COUNT(*) usuarios FROM usuarios WHERE activo = 1');
  const [{ reclamos }] = await query(
    req.user.rol === 'admin'
      ? "SELECT COUNT(*) reclamos FROM reclamos WHERE estado IN ('pendiente','en_revision')"
      : "SELECT COUNT(*) reclamos FROM reclamos WHERE estado IN ('pendiente','en_revision') AND usuario_id = ?", [req.user.id]);
  res.json({
    total: Number(e.total), activos: Number(e.activos), proximos: Number(e.proximos), finalizados: Number(e.finalizados),
    porTipo: Object.fromEntries(porTipo.map((t) => [t.tipo, Number(t.total)])),
    participantes: Number(participantes), usuarios: Number(usuarios), reclamos: Number(reclamos),
  });
});

// Inscripciones por tipo de evento (para reportes)
r.get('/inscripciones', async (_req, res) => {
  const filas = await query(
    `SELECT e.tipo, COUNT(p.id) total FROM participantes p JOIN eventos e ON e.id = p.evento_id
     WHERE p.estado <> 'rechazado' GROUP BY e.tipo ORDER BY total DESC`);
  res.json(filas.map((f) => ({ tipo: f.tipo, total: Number(f.total) })));
});

// Notificaciones de la campana
r.get('/notificaciones', async (req, res) => {
  const items = [];
  if (req.user.rol === 'admin') {
    const rec = await query("SELECT c.id, c.asunto, c.tipo, c.creado_en FROM reclamos c WHERE c.estado = 'pendiente' ORDER BY c.creado_en DESC LIMIT 5");
    rec.forEach((c) => items.push({ texto: `Nuevo ${c.tipo}: ${c.asunto}`, fecha: c.creado_en, enlace: '/reclamos' }));
    const [{ n }] = await query("SELECT COUNT(*) n FROM participantes WHERE estado = 'pendiente'");
    if (n > 0) items.push({ texto: `${n} inscripciones pendientes de confirmar`, fecha: null, enlace: '/participantes' });
  } else {
    const rec = await query(
      "SELECT id, asunto, estado, respondido_en FROM reclamos WHERE usuario_id = ? AND respuesta IS NOT NULL ORDER BY respondido_en DESC LIMIT 5", [req.user.id]);
    rec.forEach((c) => items.push({ texto: `Tu caso "${c.asunto}" fue ${c.estado === 'resuelto' ? 'resuelto' : 'respondido'}`, fecha: c.respondido_en, enlace: '/reclamos' }));
    // [Norman · Conductual] Cerrar el ciclo de la inscripción: el usuario se entera cuando el admin la revisa
    const insc = await query(
      `SELECT p.id, p.nombres, p.apellidos, p.estado, e.nombre evento FROM participantes p JOIN eventos e ON e.id = p.evento_id
       WHERE p.registrado_por = ? AND p.estado <> 'pendiente' ORDER BY p.id DESC LIMIT 5`, [req.user.id]);
    insc.forEach((p) => items.push({
      texto: `${p.estado === 'confirmado' ? '✅' : '❌'} Inscripción de ${p.nombres} ${p.apellidos.split(' ')[0]} en "${p.evento}" ${p.estado === 'confirmado' ? 'confirmada' : 'rechazada'}`,
      fecha: null, enlace: '/participantes?mias=1',
    }));
    const [{ n }] = await query("SELECT COUNT(*) n FROM participantes WHERE registrado_por = ? AND estado = 'pendiente'", [req.user.id]);
    if (n > 0) items.push({ texto: `⏳ ${n} inscripción${n > 1 ? 'es' : ''} tuya${n > 1 ? 's' : ''} en espera de confirmación`, fecha: null, enlace: '/participantes?mias=1' });
  }
  const prox = await query(
    "SELECT id, nombre, fecha_inicio FROM eventos WHERE fecha_inicio BETWEEN ? AND DATE_ADD(?, INTERVAL 7 DAY) AND estado IN ('publicado','en_curso') ORDER BY fecha_inicio LIMIT 3",
    [hoyLima(), hoyLima()]);
  const ddmm = (f) => String(f).slice(0, 10).split('-').reverse().join('/');
  prox.forEach((e) => items.push({ texto: `Próximo: ${e.nombre} (${ddmm(e.fecha_inicio)})`, fecha: null, enlace: `/eventos/detalle?id=${e.id}` }));
  res.json(items);
});

export default r;
