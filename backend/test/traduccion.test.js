import test from 'node:test';
import assert from 'node:assert/strict';
import { extraerContenido, traducirContenido, respuestaLocalizada } from '../src/services/traduccion.js';

test('selecciona contenido, nunca campos de identidad o credenciales', () => {
  const evento = { id: 1, nombre: 'Fiesta nueva', descripcion: 'Habrá música', lugar: 'Parque', contacto_nombre: 'Persona', contacto_email: 'p@example.com', contacto_telefono: '999000111', creado_por: 3 };
  assert.deepEqual(extraerContenido('eventos', evento).textos, ['Fiesta nueva', 'Habrá música', 'Parque']);
  assert.deepEqual(extraerContenido('participantes', { data: [{ nombres: 'Nombre', apellidos: 'Apellido', dni: '12345678', telefono: '999000111', equipo: 'Equipo A', evento: 'Fiesta nueva' }] }).textos, ['Fiesta nueva', 'Equipo A']);
  assert.deepEqual(extraerContenido('tabla', { tabla: [{ equipo: 'Equipo A', pts: 10 }] }).textos, ['Equipo A']);
  assert.deepEqual(extraerContenido('partidos', [{ local: 'Equipo A', visitante: 'Equipo B', lugar: 'Cancha', evento: 'Fiesta nueva' }]).textos, ['Fiesta nueva','Cancha','Equipo A','Equipo B']);
});

test('reclamos privados no se envían sin autorización explícita', () => {
  const data = [{ asunto: 'Asunto privado', descripcion: 'Detalle privado', respuesta: 'Respuesta privada', evento: 'Evento visible', email: 'p@example.com' }];
  assert.deepEqual(extraerContenido('reclamos', data), { textos: ['Evento visible'], privadosOmitidos: true });
  assert.deepEqual(extraerContenido('reclamos', data, true), { textos: ['Evento visible','Asunto privado','Detalle privado','Respuesta privada'], privadosOmitidos: false });
  assert.deepEqual(extraerContenido('notificaciones', [{ texto: 'Tu caso "Asunto privado" fue resuelto' }, { texto: 'Nuevo evento: Evento visible' }]), { textos: ['Evento visible'], privadosOmitidos: true });
});

test('traducción de textos nuevos, caché y edición sin clave (motor simulado)', async () => {
  let llamadas = 0;
  const provider = async (texts, target) => { llamadas++; return texts.map(t => `${target}: ${t}`); };
  const inputs = ['Mi nueva actividad', 'Torneo de prueba'];
  for (const lang of ['en','qu']) {
    const res = await traducirContenido(inputs, lang, { provider });
    assert.equal(res.status, 'ok');
    assert.deepEqual(new Map(res.translations), new Map(inputs.map(t => [t,`${lang}: ${t}`])));
    await traducirContenido(inputs, lang, { provider });
  }
  assert.equal(llamadas, 2);
  const edited = await traducirContenido(['Mi nueva actividad editada'], 'en', { provider });
  assert.equal(edited.translations[0][1], 'en: Mi nueva actividad editada');
  assert.equal(llamadas, 3);
  assert.deepEqual(await traducirContenido(inputs, 'es', {provider}), {translations:inputs.map(t=>[t,t]), status:'ok'});
  assert.equal(llamadas, 3);
});

test('sin modelo disponible conserva originales y ejemplos', async () => {
  const res = await traducirContenido(['Campeonato Comunal Fútbol 11', 'Evento sin modelo'], 'en', { provider:async()=>{throw Error('offline model missing')} });
  assert.equal(res.status,'unavailable');
  assert.equal(new Map(res.translations).get('Campeonato Comunal Fútbol 11'),'Community 11-a-side Football Tournament');
  assert.equal(new Map(res.translations).has('Evento sin modelo'),false);
});

test('fallo del proveedor y recuperación en el siguiente intento', async () => {
  const text = ['Evento con fallo simulado'];
  const fail = await traducirContenido(text,'qu',{key:'test',provider:async()=>{throw Error('offline');}});
  assert.equal(fail.status,'unavailable'); assert.deepEqual(fail.translations,[]);
  const ok = await traducirContenido(text,'qu',{key:'test',provider:async()=>['Traducción simulada']});
  assert.equal(ok.status,'ok');
});

test('contrato GET compatible y datos originales intactos', async () => {
  const data = [{ id: 5, nombre: 'Campeonato Comunal Fútbol 11', estado: 'publicado' }];
  const snapshot = structuredClone(data);
  const res = { json: value => value };
  assert.equal(await respuestaLocalizada({get:()=>undefined,user:{id:1}},res,data,'eventos'),data);
  assert.equal(await respuestaLocalizada({get:()=> 'en'},res,data,'eventos'),data);
  const value = await respuestaLocalizada({get:()=> 'en',user:{id:1}},res,data,'eventos');
  assert.equal(value.__aylluLocalized,1); assert.equal(value.language,'en'); assert.deepEqual(value.data,snapshot); assert.deepEqual(data,snapshot);
  assert.equal(value.status,'ok');
});
