import { respuestaLocalizada } from '../services/traduccion.js';
import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validar, reclamoSchema, respuestaReclamoSchema, ValidationError } from '../validators.js';

const r = Router();
r.use(requireAuth);

r.get('/', async (req, res) => {
  const { estado, tipo, q } = req.query;
  const where = ['1=1'];
  const params = [];
  if (req.user.rol !== 'admin') { where.push('c.usuario_id = ?'); params.push(req.user.id); }
  if (estado) { where.push('c.estado = ?'); params.push(estado); }
  if (tipo) { where.push('c.tipo = ?'); params.push(tipo); }
  if (q) { where.push('(c.asunto LIKE ? OR c.descripcion LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
  return respuestaLocalizada(req, res, await query(
    `SELECT c.*, CONCAT(u.nombres,' ',u.apellidos) AS usuario, u.email, e.nombre AS evento
     FROM reclamos c JOIN usuarios u ON u.id = c.usuario_id LEFT JOIN eventos e ON e.id = c.evento_id
     WHERE ${where.join(' AND ')} ORDER BY FIELD(c.estado,'pendiente','en_revision','resuelto','rechazado'), c.creado_en DESC`, params), 'reclamos');
});

r.post('/', async (req, res) => {
  const d = validar(reclamoSchema, req.body);
  if (d.evento_id) {
    const [ev] = await query('SELECT id FROM eventos WHERE id = ?', [d.evento_id]);
    if (!ev) throw new ValidationError({ evento_id: 'El evento no existe' });
  }
  const ins = await query('INSERT INTO reclamos (usuario_id, evento_id, tipo, asunto, descripcion, prioridad) VALUES (?,?,?,?,?,?)',
    [req.user.id, d.evento_id, d.tipo, d.asunto, d.descripcion, d.prioridad]);
  res.status(201).json({ id: ins.insertId, mensaje: 'Registrado correctamente' });
});

r.put('/:id', requireAdmin, async (req, res) => {
  const d = validar(respuestaReclamoSchema, req.body);
  if (['resuelto', 'rechazado'].includes(d.estado) && !d.respuesta)
    throw new ValidationError({ respuesta: 'Escribe una respuesta para cerrar el caso' });
  const ok = await query(
    `UPDATE reclamos SET estado = ?, respuesta = ?, respondido_en = IF(? IS NULL, respondido_en, NOW()) WHERE id = ?`,
    [d.estado, d.respuesta, d.respuesta, req.params.id]);
  if (!ok.affectedRows) return res.status(404).json({ mensaje: 'Reclamo no encontrado' });
  res.json({ mensaje: 'Reclamo actualizado' });
});

// [Evaluación heurística H3] El usuario puede retirar su propio caso mientras siga «pendiente»
// (por ejemplo, si lo envió por error). El administrador puede eliminar cualquiera.
r.delete('/:id', async (req, res) => {
  if (req.user.rol === 'admin') {
    const ok = await query('DELETE FROM reclamos WHERE id = ?', [req.params.id]);
    if (!ok.affectedRows) return res.status(404).json({ mensaje: 'Reclamo no encontrado' });
    return res.json({ mensaje: 'Reclamo eliminado' });
  }
  const ok = await query("DELETE FROM reclamos WHERE id = ? AND usuario_id = ? AND estado = 'pendiente'", [req.params.id, req.user.id]);
  if (!ok.affectedRows) return res.status(409).json({ mensaje: 'Solo puedes retirar tus casos que aún están pendientes' });
  res.json({ mensaje: 'Caso retirado' });
});

export default r;
