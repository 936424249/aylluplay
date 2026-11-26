import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db.js';
import { firmarToken, requireAuth } from '../middleware/auth.js';
import { validar, registroSchema, loginSchema, perfilSchema, cambioPasswordSchema, ValidationError } from '../validators.js';

const r = Router();
const publico = (u) => ({ id: u.id, nombres: u.nombres, apellidos: u.apellidos, dni: u.dni, email: u.email, telefono: u.telefono, rol: u.rol });

r.post('/register', async (req, res) => {
  const d = validar(registroSchema, req.body);
  const dup = await query('SELECT email, dni FROM usuarios WHERE email = ? OR dni = ?', [d.email, d.dni]);
  const errores = {};
  if (dup.some((u) => u.email === d.email)) errores.email = 'Este correo ya está registrado';
  if (dup.some((u) => u.dni === d.dni)) errores.dni = 'Este DNI ya está registrado';
  if (Object.keys(errores).length) throw new ValidationError(errores);

  const hash = await bcrypt.hash(d.password, 10);
  const ins = await query(
    'INSERT INTO usuarios (nombres, apellidos, dni, email, telefono, password_hash, rol) VALUES (?,?,?,?,?,?,?)',
    [d.nombres, d.apellidos, d.dni, d.email, d.telefono, hash, 'usuario'],
  );
  const [u] = await query('SELECT * FROM usuarios WHERE id = ?', [ins.insertId]);
  res.status(201).json({ token: firmarToken(u), usuario: publico(u) });
});

r.post('/login', async (req, res) => {
  const d = validar(loginSchema, req.body);
  const [u] = await query('SELECT * FROM usuarios WHERE email = ?', [d.email]);
  if (!u || !(await bcrypt.compare(d.password, u.password_hash)))
    return res.status(401).json({ mensaje: 'Correo o contraseña incorrectos' });
  if (!u.activo) return res.status(403).json({ mensaje: 'Tu cuenta está desactivada. Contacta al administrador.' });
  res.json({ token: firmarToken(u), usuario: publico(u) });
});

r.get('/me', requireAuth, (req, res) => res.json(publico(req.user)));

r.put('/perfil', requireAuth, async (req, res) => {
  const d = validar(perfilSchema, req.body);
  await query('UPDATE usuarios SET nombres = ?, apellidos = ?, telefono = ? WHERE id = ?', [d.nombres, d.apellidos, d.telefono, req.user.id]);
  const [u] = await query('SELECT * FROM usuarios WHERE id = ?', [req.user.id]);
  res.json(publico(u));
});

r.put('/password', requireAuth, async (req, res) => {
  const d = validar(cambioPasswordSchema, req.body);
  const [u] = await query('SELECT password_hash FROM usuarios WHERE id = ?', [req.user.id]);
  if (!(await bcrypt.compare(d.actual, u.password_hash))) throw new ValidationError({ actual: 'La contraseña actual es incorrecta' });
  await query('UPDATE usuarios SET password_hash = ? WHERE id = ?', [await bcrypt.hash(d.nueva, 10), req.user.id]);
  res.json({ mensaje: 'Contraseña actualizada' });
});

export default r;
