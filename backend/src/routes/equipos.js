import { respuestaLocalizada } from '../services/traduccion.js';
import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validar, equipoSchema, ValidationError } from '../validators.js';

const r = Router();
r.use(requireAuth);

r.get('/', async (req, res) => {
  const { evento_id, q } = req.query;
  const where = ['1=1'];
  const params = [];
  if (evento_id) { where.push('q.evento_id = ?'); params.push(evento_id); }
  if (q) { where.push('q.nombre LIKE ?'); params.push(`%${q}%`); }
  return respuestaLocalizada(req, res, await query(
    `SELECT q.*, e.nombre AS evento,
       (SELECT COUNT(*) FROM participantes p WHERE p.equipo_id = q.id AND p.estado <> 'rechazado') AS integrantes
     FROM equipos q JOIN eventos e ON e.id = q.evento_id WHERE ${where.join(' AND ')} ORDER BY e.fecha_inicio, q.nombre`, params), 'equipos');
});

r.post('/', async (req, res) => {
  const d = validar(equipoSchema, req.body);
  const [ev] = await query('SELECT * FROM eventos WHERE id = ?', [d.evento_id]);
  if (!ev) throw new ValidationError({ evento_id: 'El evento no existe' });
  if (ev.unidad_capacidad === 'equipos') {
    const [{ n }] = await query('SELECT COUNT(*) n FROM equipos WHERE evento_id = ?', [d.evento_id]);
    if (n >= ev.capacidad) throw new ValidationError({ evento_id: `El evento ya tiene ${ev.capacidad} equipos (capacidad completa)` });
  }
  const [dup] = await query('SELECT id FROM equipos WHERE evento_id = ? AND nombre = ?', [d.evento_id, d.nombre]);
  if (dup) throw new ValidationError({ nombre: 'Ya existe un equipo con ese nombre en el evento' });
  const ins = await query('INSERT INTO equipos (evento_id, nombre, delegado, max_jugadores) VALUES (?,?,?,?)',
    [d.evento_id, d.nombre, d.delegado, d.max_jugadores]);
  res.status(201).json({ id: ins.insertId, ...d });
});

r.put('/:id', requireAdmin, async (req, res) => {
  const d = validar(equipoSchema, req.body);
  const [dup] = await query('SELECT id FROM equipos WHERE evento_id = ? AND nombre = ? AND id <> ?', [d.evento_id, d.nombre, req.params.id]);
  if (dup) throw new ValidationError({ nombre: 'Ya existe un equipo con ese nombre en el evento' });
  const ok = await query('UPDATE equipos SET evento_id=?, nombre=?, delegado=?, max_jugadores=? WHERE id=?',
    [d.evento_id, d.nombre, d.delegado, d.max_jugadores, req.params.id]);
  if (!ok.affectedRows) return res.status(404).json({ mensaje: 'Equipo no encontrado' });
  res.json({ mensaje: 'Equipo actualizado' });
});

r.delete('/:id', requireAdmin, async (req, res) => {
  const ok = await query('DELETE FROM equipos WHERE id = ?', [req.params.id]);
  if (!ok.affectedRows) return res.status(404).json({ mensaje: 'Equipo no encontrado' });
  res.json({ mensaje: 'Equipo eliminado' });
});

export default r;
