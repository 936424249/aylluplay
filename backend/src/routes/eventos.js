import { respuestaLocalizada } from '../services/traduccion.js';
import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validar, eventoSchema, reprogramarSchema, ESTADOS_EVENTO, ValidationError } from '../validators.js';

export const UPLOADS = path.resolve('uploads');
fs.mkdirSync(UPLOADS, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS,
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) cb(null, true);
    else cb(new ValidationError({ imagen: 'Solo se permiten imágenes JPG, PNG o WEBP' }));
  },
});

function subirImagen(req, res, next) {
  upload.single('imagen')(req, res, (err) => {
    if (err?.code === 'LIMIT_FILE_SIZE') return next(new ValidationError({ imagen: 'La imagen no puede superar 5 MB' }));
    next(err);
  });
}

function borrarArchivo(nombre) {
  if (nombre) fs.rm(path.join(UPLOADS, path.basename(nombre)), { force: true }, () => {});
}

const SELECT_EVENTO = `
  SELECT e.*, CONCAT(u.nombres, ' ', u.apellidos) AS creador,
    (SELECT COUNT(*) FROM participantes p WHERE p.evento_id = e.id AND p.estado <> 'rechazado') AS inscritos,
    (SELECT COUNT(*) FROM equipos q WHERE q.evento_id = e.id) AS num_equipos
  FROM eventos e JOIN usuarios u ON u.id = e.creado_por`;

const r = Router();
r.use(requireAuth);

r.get('/', async (req, res) => {
  const { tipo, estado, q, desde, hasta, mios, orden } = req.query;
  const where = [];
  const params = [];
  // Los borradores solo los ve su creador o el administrador
  if (req.user.rol !== 'admin') {
    where.push("(e.estado <> 'borrador' OR e.creado_por = ?)");
    params.push(req.user.id);
  }
  if (tipo) { where.push('e.tipo = ?'); params.push(tipo); }
  if (estado) { where.push('e.estado = ?'); params.push(estado); }
  if (desde) { where.push('e.fecha_fin >= ?'); params.push(desde); }
  if (hasta) { where.push('e.fecha_inicio <= ?'); params.push(hasta); }
  if (mios === '1') { where.push('e.creado_por = ?'); params.push(req.user.id); }
  if (q) {
    where.push("(e.nombre LIKE ? OR e.descripcion LIKE ? OR e.lugar LIKE ? OR CONCAT(u.nombres, ' ', u.apellidos) LIKE ?)");
    params.push(...Array(4).fill(`%${q}%`));
  }
  const sql = `${SELECT_EVENTO} ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY ${orden === 'recientes' ? 'e.creado_en DESC' : 'e.fecha_inicio ASC, e.hora_inicio ASC'}`;
  return respuestaLocalizada(req, res, await query(sql, params), 'eventos');
});

r.get('/:id', async (req, res) => {
  const [e] = await query(`${SELECT_EVENTO} WHERE e.id = ?`, [req.params.id]);
  if (!e || (e.estado === 'borrador' && req.user.rol !== 'admin' && e.creado_por !== req.user.id))
    return res.status(404).json({ mensaje: 'Evento no encontrado' });
  return respuestaLocalizada(req, res, e, 'eventos');
});

// Crear: cualquier usuario autenticado
r.post('/', subirImagen, async (req, res) => {
  try {
    const d = validar(eventoSchema({ esNuevo: true }), req.body);
    // un usuario solo puede crear en borrador o publicado
    if (req.user.rol !== 'admin' && !['borrador', 'publicado'].includes(d.estado)) d.estado = 'publicado';
    const ins = await query(
      `INSERT INTO eventos (nombre, tipo, descripcion, fecha_inicio, fecha_fin, hora_inicio, hora_fin, lugar, capacidad, unidad_capacidad,
        cierre_inscripciones, imagen, registro_publico, notificaciones, estado, contacto_nombre, contacto_telefono, contacto_email, creado_por)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [d.nombre, d.tipo, d.descripcion, d.fecha_inicio, d.fecha_fin, d.hora_inicio, d.hora_fin, d.lugar, d.capacidad, d.unidad_capacidad,
        d.cierre_inscripciones, req.file?.filename ?? null, d.registro_publico, d.notificaciones, d.estado,
        d.contacto_nombre, d.contacto_telefono, d.contacto_email, req.user.id],
    );
    const [e] = await query(`${SELECT_EVENTO} WHERE e.id = ?`, [ins.insertId]);
    res.status(201).json(e);
  } catch (err) {
    borrarArchivo(req.file?.filename);
    throw err;
  }
});

// Editar: solo administrador
r.put('/:id', requireAdmin, subirImagen, async (req, res) => {
  try {
    const [actual] = await query('SELECT * FROM eventos WHERE id = ?', [req.params.id]);
    if (!actual) return res.status(404).json({ mensaje: 'Evento no encontrado' });
    const d = validar(eventoSchema({ esNuevo: false }), req.body);
    let imagen = actual.imagen;
    if (req.file) { borrarArchivo(actual.imagen); imagen = req.file.filename; }
    else if (d.quitar_imagen) { borrarArchivo(actual.imagen); imagen = null; }
    await query(
      `UPDATE eventos SET nombre=?, tipo=?, descripcion=?, fecha_inicio=?, fecha_fin=?, hora_inicio=?, hora_fin=?, lugar=?, capacidad=?,
        unidad_capacidad=?, cierre_inscripciones=?, imagen=?, registro_publico=?, notificaciones=?, estado=?, contacto_nombre=?,
        contacto_telefono=?, contacto_email=? WHERE id=?`,
      [d.nombre, d.tipo, d.descripcion, d.fecha_inicio, d.fecha_fin, d.hora_inicio, d.hora_fin, d.lugar, d.capacidad, d.unidad_capacidad,
        d.cierre_inscripciones, imagen, d.registro_publico, d.notificaciones, d.estado, d.contacto_nombre, d.contacto_telefono,
        d.contacto_email, req.params.id],
    );
    const [e] = await query(`${SELECT_EVENTO} WHERE e.id = ?`, [req.params.id]);
    res.json(e);
  } catch (err) {
    borrarArchivo(req.file?.filename);
    throw err;
  }
});

r.patch('/:id/estado', requireAdmin, async (req, res) => {
  const { estado } = req.body;
  if (!ESTADOS_EVENTO.includes(estado)) throw new ValidationError({ estado: 'Estado no válido' });
  const ok = await query('UPDATE eventos SET estado = ? WHERE id = ?', [estado, req.params.id]);
  if (!ok.affectedRows) return res.status(404).json({ mensaje: 'Evento no encontrado' });
  res.json({ mensaje: 'Estado actualizado' });
});

r.patch('/:id/reprogramar', requireAdmin, async (req, res) => {
  const d = validar(reprogramarSchema, req.body);
  const ok = await query('UPDATE eventos SET fecha_inicio=?, fecha_fin=?, hora_inicio=?, hora_fin=? WHERE id=?',
    [d.fecha_inicio, d.fecha_fin, d.hora_inicio, d.hora_fin, req.params.id]);
  if (!ok.affectedRows) return res.status(404).json({ mensaje: 'Evento no encontrado' });
  // si el cierre de inscripciones quedó después del nuevo inicio, se ajusta
  await query('UPDATE eventos SET cierre_inscripciones = fecha_inicio WHERE id = ? AND cierre_inscripciones > fecha_inicio', [req.params.id]);
  res.json({ mensaje: 'Evento reprogramado' });
});

r.delete('/:id', requireAdmin, async (req, res) => {
  const [e] = await query('SELECT imagen FROM eventos WHERE id = ?', [req.params.id]);
  if (!e) return res.status(404).json({ mensaje: 'Evento no encontrado' });
  await query('DELETE FROM eventos WHERE id = ?', [req.params.id]);
  borrarArchivo(e.imagen);
  res.json({ mensaje: 'Evento eliminado' });
});

export default r;
