import jwt from 'jsonwebtoken';
import { query } from '../db.js';

const SECRET = () => process.env.JWT_SECRET ?? 'cambia-esta-clave-secreta';

export function firmarToken(usuario) {
  return jwt.sign({ id: usuario.id, rol: usuario.rol }, SECRET(), { expiresIn: '8h' });
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ mensaje: 'Debes iniciar sesión' });
  try {
    const payload = jwt.verify(token, SECRET());
    const [u] = await query('SELECT id, nombres, apellidos, dni, email, telefono, rol, activo FROM usuarios WHERE id = ?', [payload.id]);
    if (!u) return res.status(401).json({ mensaje: 'Usuario no encontrado' });
    if (!u.activo) return res.status(403).json({ mensaje: 'Tu cuenta está desactivada. Contacta al administrador.' });
    req.user = u;
    next();
  } catch {
    return res.status(401).json({ mensaje: 'Sesión expirada, vuelve a iniciar sesión' });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.rol !== 'admin') return res.status(403).json({ mensaje: 'Solo el administrador puede realizar esta acción' });
  next();
}
