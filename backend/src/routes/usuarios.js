import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { ValidationError } from '../validators.js';

const r = Router();
r.use(requireAuth, requireAdmin);

r.get('/', async (req, res) => {
  const { q, rol } = req.query;
  const where = ['1=1'];
  const params = [];
  if (rol) { where.push('u.rol = ?'); params.push(rol); }
  if (q) { where.push("(CONCAT(u.nombres,' ',u.apellidos) LIKE ? OR u.dni LIKE ? OR u.email LIKE ?)"); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  res.json(await query(
    `SELECT u.id, u.nombres, u.apellidos, u.dni, u.email, u.telefono, u.rol, u.activo, u.creado_en,
       (SELECT COUNT(*) FROM eventos e WHERE e.creado_por = u.id) AS eventos
     FROM usuarios u WHERE ${where.join(' AND ')} ORDER BY u.rol, u.nombres`, params));
});

function noUnoMismo(req) {
  if (Number(req.params.id) === req.user.id) throw new ValidationError({ _: 'No puedes modificar tu propia cuenta de administrador desde aquí' });
}

r.patch('/:id', async (req, res) => {
  noUnoMismo(req);
  const { rol, activo } = req.body;
  const sets = [];
  const params = [];
  if (rol !== undefined) {
    if (!['admin', 'usuario'].includes(rol)) throw new ValidationError({ rol: 'Rol no válido' });
    sets.push('rol = ?'); params.push(rol);
  }
  if (activo !== undefined) { sets.push('activo = ?'); params.push(activo ? 1 : 0); }
  if (!sets.length) throw new ValidationError({ _: 'Nada que actualizar' });
  const ok = await query(`UPDATE usuarios SET ${sets.join(', ')} WHERE id = ?`, [...params, req.params.id]);
  if (!ok.affectedRows) return res.status(404).json({ mensaje: 'Usuario no encontrado' });
  res.json({ mensaje: 'Usuario actualizado' });
});

r.delete('/:id', async (req, res) => {
  noUnoMismo(req);
  const ok = await query('DELETE FROM usuarios WHERE id = ?', [req.params.id]);
  if (!ok.affectedRows) return res.status(404).json({ mensaje: 'Usuario no encontrado' });
  res.json({ mensaje: 'Usuario eliminado junto con sus eventos y reclamos' });
});

export default r;
