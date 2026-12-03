/**
 * Prueba supabase_redes_y_video.sql en un Postgres de verdad.
 *
 *     npm install @electric-sql/pglite --no-save
 *     node supabase_redes_y_video.test.mjs
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const db = new PGlite();
let fallos = 0;
const ok = (nombre, condicion, detalle = '') => {
  console.log(`${condicion ? '  OK  ' : ' FALLA'}  ${nombre}${detalle ? ` — ${detalle}` : ''}`);
  if (!condicion) fallos++;
};
const falla = async (f) => { try { await f(); return false; } catch { return true; } };

await db.exec(`
  CREATE TABLE public.user_profiles (id uuid primary key, business_name text);
  CREATE TABLE public.products (id uuid primary key, name text);
  INSERT INTO public.user_profiles VALUES ('11111111-1111-1111-1111-111111111111', 'Hábitat Home');
  INSERT INTO public.products VALUES ('22222222-2222-2222-2222-222222222222', 'Cocina');
`);
const sql = readFileSync('supabase_redes_y_video.sql', 'utf8').replace(/^SELECT table_name[\s\S]*$/m, '').replace(/^NOTIFY.*$/m, '');
await db.exec(sql);
ok('el script se ejecuta sobre filas que ya existían', true);
await db.exec(sql);
ok('se puede volver a ejecutar (idempotente)', true);

const P = '11111111-1111-1111-1111-111111111111';
const A = '22222222-2222-2222-2222-222222222222';
const redes = (v) => db.query('UPDATE public.user_profiles SET redes = $1::jsonb WHERE id = $2', [v === null ? null : JSON.stringify(v), P]);
const video = (v) => db.query('UPDATE public.products SET video_url = $1 WHERE id = $2', [v, A]);

ok('lo que ya existía queda sin redes ni video', (await db.query('SELECT redes FROM public.user_profiles')).rows[0].redes === null
  && (await db.query('SELECT video_url FROM public.products')).rows[0].video_url === null);

await redes({ instagram: 'https://www.instagram.com/mitienda', web: 'https://mitienda.com' });
ok('guarda redes válidas', (await db.query('SELECT redes FROM public.user_profiles')).rows[0].redes.instagram === 'https://www.instagram.com/mitienda');
await redes(null);
ok('se pueden quitar (null)', (await db.query('SELECT redes FROM public.user_profiles')).rows[0].redes === null);
await redes({});
ok('un objeto vacío vale', true);

ok('rechaza http', await falla(() => redes({ instagram: 'http://instagram.com/x' })));
ok('rechaza javascript:', await falla(() => redes({ web: 'javascript:alert(1)' })));
ok('rechaza una red que no existe', await falla(() => redes({ myspace: 'https://myspace.com/x' })));
ok('rechaza un valor que no es texto', await falla(() => redes({ instagram: 123 })));
ok('rechaza que no sea un objeto', await falla(() => redes(['https://a.com'])));
ok('rechaza un enlace con espacios', await falla(() => redes({ web: 'https://a.com/ hola' })));
ok('rechaza un enlace de más de 200', await falla(() => redes({ web: 'https://a.com/' + 'x'.repeat(250) })));

await video('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
ok('guarda un video https', (await db.query('SELECT video_url FROM public.products')).rows[0].video_url.includes('youtube'));
await video(null);
ok('se puede quitar el video', true);
ok('rechaza un video http', await falla(() => video('http://youtu.be/abc')));
ok('rechaza javascript: en el video', await falla(() => video('javascript:alert(1)')));
ok('rechaza un video con espacios', await falla(() => video('https://a.com/x y')));
ok('rechaza un video de más de 300', await falla(() => video('https://a.com/' + 'x'.repeat(320))));

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
