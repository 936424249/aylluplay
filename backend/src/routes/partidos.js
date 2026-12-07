import { respuestaLocalizada } from '../services/traduccion.js';
import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validar, partidoSchema, resultadoSchema, ValidationError } from '../validators.js';

const r = Router();
r.use(requireAuth);

const SELECT = `SELECT m.*, l.nombre AS local, v.nombre AS visitante, e.nombre AS evento
  FROM partidos m JOIN equipos l ON l.id = m.local_id JOIN equipos v ON v.id = m.visitante_id JOIN eventos e ON e.id = m.evento_id`;

r.get('/', async (req, res) => {
  const { evento_id, desde, hasta } = req.query;
  const where = ['1=1'];
  const params = [];
  if (evento_id) { where.push('m.evento_id = ?'); params.push(evento_id); }
  if (desde) { where.push('m.fecha >= ?'); params.push(desde); }
  if (hasta) { where.push('m.fecha <= ?'); params.push(hasta); }
  return respuestaLocalizada(req, res, await query(`${SELECT} WHERE ${where.join(' AND ')} ORDER BY m.fecha, m.hora`, params), 'partidos');
});

// Tabla de posiciones calculada a partir de los partidos jugados
r.get('/tabla', async (req, res) => {
  const { evento_id } = req.query;
  if (!evento_id) throw new ValidationError({ evento_id: 'Selecciona un evento' });
  const equipos = await query('SELECT id, nombre FROM equipos WHERE evento_id = ?', [evento_id]);
  const partidos = await query('SELECT * FROM partidos WHERE evento_id = ? AND jugado = 1', [evento_id]);
  const t = new Map(equipos.map((e) => [e.id, { id: e.id, equipo: e.nombre, pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, dg: 0, pts: 0 }]));
  for (const m of partidos) {
    const L = t.get(m.local_id), V = t.get(m.visitante_id);
    if (!L || !V) continue;
    L.pj++; V.pj++;
    L.gf += m.goles_local; L.gc += m.goles_visitante;
    V.gf += m.goles_visitante; V.gc += m.goles_local;
    if (m.goles_local > m.goles_visitante) { L.g++; V.p++; L.pts += 3; }
    else if (m.goles_local < m.goles_visitante) { V.g++; L.p++; V.pts += 3; }
    else { L.e++; V.e++; L.pts++; V.pts++; }
  }
  const tabla = [...t.values()].map((x) => ({ ...x, dg: x.gf - x.gc }))
    .sort((a, b) => b.pts - a.pts || b.dg - a.dg || b.gf - a.gf || a.equipo.localeCompare(b.equipo));
  const [{ total, jugados }] = await query('SELECT COUNT(*) total, COALESCE(SUM(jugado),0) jugados FROM partidos WHERE evento_id = ?', [evento_id]);
  const goles = await query(
    'SELECT jornada, SUM(goles_local + goles_visitante) goles FROM partidos WHERE evento_id = ? AND jugado = 1 GROUP BY jornada ORDER BY jornada', [evento_id]);
  return respuestaLocalizada(req, res, { tabla, total: Number(total), jugados: Number(jugados), golesPorJornada: goles.map((g) => ({ jornada: g.jornada, goles: Number(g.goles) })) }, 'tabla');
});

async function validarEquipos(d) {
  const eqs = await query('SELECT id FROM equipos WHERE evento_id = ? AND id IN (?, ?)', [d.evento_id, d.local_id, d.visitante_id]);
  if (eqs.length !== 2) throw new ValidationError({ local_id: 'Ambos equipos deben pertenecer al evento' });
}

r.post('/', requireAdmin, async (req, res) => {
  const d = validar(partidoSchema, req.body);
  await validarEquipos(d);
  const ins = await query('INSERT INTO partidos (evento_id, jornada, local_id, visitante_id, fecha, hora, lugar) VALUES (?,?,?,?,?,?,?)',
    [d.evento_id, d.jornada, d.local_id, d.visitante_id, d.fecha, d.hora, d.lugar]);
  const [m] = await query(`${SELECT} WHERE m.id = ?`, [ins.insertId]);
  res.status(201).json(m);
});

r.put('/:id', requireAdmin, async (req, res) => {
  const d = validar(partidoSchema, req.body);
  await validarEquipos(d);
  const ok = await query('UPDATE partidos SET evento_id=?, jornada=?, local_id=?, visitante_id=?, fecha=?, hora=?, lugar=? WHERE id=?',
    [d.evento_id, d.jornada, d.local_id, d.visitante_id, d.fecha, d.hora, d.lugar, req.params.id]);
  if (!ok.affectedRows) return res.status(404).json({ mensaje: 'Partido no encontrado' });
  res.json({ mensaje: 'Partido actualizado' });
});

r.put('/:id/resultado', requireAdmin, async (req, res) => {
  const d = validar(resultadoSchema, req.body);
  const ok = await query('UPDATE partidos SET goles_local=?, goles_visitante=?, jugado=1 WHERE id=?', [d.goles_local, d.goles_visitante, req.params.id]);
  if (!ok.affectedRows) return res.status(404).json({ mensaje: 'Partido no encontrado' });
  res.json({ mensaje: 'Resultado guardado' });
});

r.delete('/:id/resultado', requireAdmin, async (req, res) => {
  await query('UPDATE partidos SET goles_local=NULL, goles_visitante=NULL, jugado=0 WHERE id=?', [req.params.id]);
  res.json({ mensaje: 'Resultado anulado' });
});

r.delete('/:id', requireAdmin, async (req, res) => {
  const ok = await query('DELETE FROM partidos WHERE id = ?', [req.params.id]);
  if (!ok.affectedRows) return res.status(404).json({ mensaje: 'Partido no encontrado' });
  res.json({ mensaje: 'Partido eliminado' });
});

export default r;
