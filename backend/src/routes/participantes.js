import { respuestaLocalizada } from '../services/traduccion.js';
import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validar, participanteSchema, estadoParticipanteSchema, ValidationError, hoyLima } from '../validators.js';

const r = Router();
r.use(requireAuth);

r.get('/', async (req, res) => {
  const { evento_id, estado, categoria, equipo_id, q } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 8));
  const where = ['1=1'];
  const params = [];
  if (evento_id) { where.push('p.evento_id = ?'); params.push(evento_id); }
  if (estado) { where.push('p.estado = ?'); params.push(estado); }
  if (categoria) { where.push('p.categoria = ?'); params.push(categoria); }
  if (equipo_id) { where.push('p.equipo_id = ?'); params.push(equipo_id); }
  // [Norman · Conductual] "Mis inscripciones": el usuario puede seguir el estado de lo que registró
  if (req.query.mias === '1') { where.push('p.registrado_por = ?'); params.push(req.user.id); }
  if (q) {
    where.push("(CONCAT(p.nombres,' ',p.apellidos) LIKE ? OR p.dni LIKE ? OR q.nombre LIKE ?)");
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const base = `FROM participantes p LEFT JOIN equipos q ON q.id = p.equipo_id JOIN eventos e ON e.id = p.evento_id WHERE ${where.join(' AND ')}`;
  const [{ total }] = await query(`SELECT COUNT(*) total ${base}`, params);
  const filas = await query(
    `SELECT p.*, q.nombre AS equipo, e.nombre AS evento ${base} ORDER BY p.creado_en DESC, p.id DESC LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit],
  );
  const enmascarar = (v) => '•'.repeat(Math.max(0, v.length - 3)) + v.slice(-3);
  const data = req.user.rol === 'admin' ? filas : filas.map((f) =>
    f.registrado_por === req.user.id ? f : { ...f, dni: enmascarar(f.dni), telefono: enmascarar(f.telefono) });
  return respuestaLocalizada(req, res, { data, total, page, limit, paginas: Math.max(1, Math.ceil(total / limit)) }, 'participantes');
});

r.get('/resumen', async (req, res) => {
  const { evento_id } = req.query;
  const cond = evento_id ? 'WHERE evento_id = ?' : '';
  const params = evento_id ? [evento_id] : [];
  const [s] = await query(
    `SELECT COUNT(*) inscritos, COALESCE(SUM(estado='pendiente'),0) pendientes, COALESCE(SUM(estado='confirmado'),0) confirmados,
            COALESCE(SUM(estado='rechazado'),0) rechazados, COALESCE(SUM(asistio=1),0) asistentes FROM participantes ${cond}`, params);
  const [{ equipos }] = await query(`SELECT COUNT(*) equipos FROM equipos ${cond}`, params);
  const categorias = await query(`SELECT categoria, COUNT(*) total FROM participantes ${cond} GROUP BY categoria`, params);
  res.json({ ...Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Number(v)])), equipos: Number(equipos), categorias });
});

// Inscribir: cualquier usuario autenticado
r.post('/', async (req, res) => {
  const d = validar(participanteSchema, req.body);
  const [ev] = await query('SELECT * FROM eventos WHERE id = ?', [d.evento_id]);
  if (!ev) throw new ValidationError({ evento_id: 'El evento no existe' });
  const esAdmin = req.user.rol === 'admin';
  if (!esAdmin) {
    if (['finalizado', 'cancelado', 'borrador'].includes(ev.estado)) throw new ValidationError({ evento_id: 'Este evento no acepta inscripciones' });
    if (ev.fecha_fin < hoyLima()) throw new ValidationError({ evento_id: 'Este evento ya se realizó' });
    if (ev.cierre_inscripciones && ev.cierre_inscripciones < hoyLima()) throw new ValidationError({ evento_id: 'Las inscripciones para este evento ya cerraron' });
    if (ev.unidad_capacidad === 'personas') {
      const [{ n }] = await query("SELECT COUNT(*) n FROM participantes WHERE evento_id = ? AND estado <> 'rechazado'", [d.evento_id]);
      if (n >= ev.capacidad) throw new ValidationError({ evento_id: 'El evento ya alcanzó su capacidad máxima' });
    }
  }
  if (d.equipo_id) {
    const [eq] = await query('SELECT * FROM equipos WHERE id = ? AND evento_id = ?', [d.equipo_id, d.evento_id]);
    if (!eq) throw new ValidationError({ equipo_id: 'El equipo no pertenece a este evento' });
    const [{ n }] = await query("SELECT COUNT(*) n FROM participantes WHERE equipo_id = ? AND estado <> 'rechazado'", [d.equipo_id]);
    if (n >= eq.max_jugadores) throw new ValidationError({ equipo_id: `El equipo ya tiene ${eq.max_jugadores} integrantes (completo)` });
  }
  const [dup] = await query('SELECT id FROM participantes WHERE evento_id = ? AND dni = ?', [d.evento_id, d.dni]);
  if (dup) throw new ValidationError({ dni: 'Este DNI ya está inscrito en el evento' });

  const ins = await query(
    'INSERT INTO participantes (evento_id, equipo_id, nombres, apellidos, dni, telefono, categoria, estado, registrado_por) VALUES (?,?,?,?,?,?,?,?,?)',
    [d.evento_id, d.equipo_id, d.nombres, d.apellidos, d.dni, d.telefono, d.categoria, esAdmin ? 'confirmado' : 'pendiente', req.user.id],
  );
  const [p] = await query('SELECT p.*, q.nombre equipo FROM participantes p LEFT JOIN equipos q ON q.id = p.equipo_id WHERE p.id = ?', [ins.insertId]);
  res.status(201).json(p);
});

r.put('/:id', requireAdmin, async (req, res) => {
  const d = validar(participanteSchema, req.body);
  const [dup] = await query('SELECT id FROM participantes WHERE evento_id = ? AND dni = ? AND id <> ?', [d.evento_id, d.dni, req.params.id]);
  if (dup) throw new ValidationError({ dni: 'Este DNI ya está inscrito en el evento' });
  if (d.equipo_id) {
    const [eq] = await query('SELECT id FROM equipos WHERE id = ? AND evento_id = ?', [d.equipo_id, d.evento_id]);
    if (!eq) throw new ValidationError({ equipo_id: 'El equipo no pertenece a este evento' });
  }
  const ok = await query('UPDATE participantes SET evento_id=?, equipo_id=?, nombres=?, apellidos=?, dni=?, telefono=?, categoria=? WHERE id=?',
    [d.evento_id, d.equipo_id, d.nombres, d.apellidos, d.dni, d.telefono, d.categoria, req.params.id]);
  if (!ok.affectedRows) return res.status(404).json({ mensaje: 'Participante no encontrado' });
  res.json({ mensaje: 'Participante actualizado' });
});

r.patch('/:id', requireAdmin, async (req, res) => {
  const d = validar(estadoParticipanteSchema, req.body);
  const sets = [];
  const params = [];
  if (d.estado) { sets.push('estado = ?'); params.push(d.estado); }
  if (d.asistio !== undefined) { sets.push('asistio = ?'); params.push(d.asistio); }
  if (!sets.length) throw new ValidationError({ estado: 'Nada que actualizar' });
  const ok = await query(`UPDATE participantes SET ${sets.join(', ')} WHERE id = ?`, [...params, req.params.id]);
  if (!ok.affectedRows) return res.status(404).json({ mensaje: 'Participante no encontrado' });
  res.json({ mensaje: 'Participante actualizado' });
});

r.delete('/:id', requireAdmin, async (req, res) => {
  const ok = await query('DELETE FROM participantes WHERE id = ?', [req.params.id]);
  if (!ok.affectedRows) return res.status(404).json({ mensaje: 'Participante no encontrado' });
  res.json({ mensaje: 'Participante eliminado' });
});

export default r;
