/**
 * Prueba supabase_planes.sql en un Postgres de verdad.
 *
 *     node supabase_planes.test.mjs
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const db = new PGlite();
let fallos = 0;
const ok = (nombre, condicion, detalle = '') => {
  console.log(`${condicion ? '  OK  ' : ' FALLA'}  ${nombre}${detalle ? ` — ${detalle}` : ''}`);
  if (!condicion) fallos++;
};

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
const C = '33333333-3333-3333-3333-333333333333';
const ADMIN = '44444444-4444-4444-4444-444444444444';

await db.exec(`
  CREATE SCHEMA auth;
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
    SELECT nullif(current_setting('worky.uid', true), '')::uuid;
  $$;
  CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT '{}'::jsonb; $$;
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
  GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
  CREATE TABLE public.user_profiles (
    id uuid primary key, is_admin boolean not null default false, is_pro boolean not null default false,
    trial_ends_at timestamptz not null default now(), subscription_ends_at timestamptz,
    business_name text, owner_name text);
  INSERT INTO public.user_profiles (id, is_admin, is_pro, subscription_ends_at) VALUES
    ('${A}', false, false, null), ('${B}', false, false, null),
    ('${C}', false, true, now() + interval '10 days'), ('${ADMIN}', true, false, null);
  CREATE FUNCTION public.is_current_user_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT coalesce((SELECT is_admin FROM public.user_profiles WHERE id = auth.uid()), false);
  $$;
`);

const quitarFinal = (s) => s.replace(/^SELECT c\.relname[\s\S]*$/m, '');
await db.exec(quitarFinal(readFileSync('supabase_pedidos_kit.sql', 'utf8')));
await db.exec(quitarFinal(readFileSync('supabase_wompi.sql', 'utf8')));
const sql = readFileSync('supabase_planes.sql', 'utf8');
await db.exec(sql);
ok('el script se ejecuta', true);
await db.exec(sql);
ok('se puede volver a ejecutar (idempotente)', true);

const como = (uid) => db.exec(`SELECT set_config('worky.uid', '${uid ?? ''}', false)`);
const rol = (r) => db.exec(`SELECT set_config('request.jwt.claim.role', '${r ?? ''}', false)`);
const falla = async (f) => { try { await f(); return null; } catch (e) { return e.message; } };
const perfil = async (id) => (await db.query('SELECT is_pro, plan, subscription_ends_at FROM public.user_profiles WHERE id = $1', [id])).rows[0];
const crear = (c) => db.query('SELECT * FROM public.crear_pago($1)', [c]);
const aplicar = async (ref) => {
  const { rows: [{ monto }] } = await db.query('SELECT monto FROM public.pagos WHERE referencia = $1', [ref]);
  return (await db.query('SELECT public.aplicar_pago($1,$2,$3,$4) AS r', [ref, 'tx', 'APPROVED', monto * 100])).rows[0].r;
};

ok('quien ya era Pro queda con plan «pro»', (await perfil(C)).plan === 'pro');

// ---- Precios
await como(A);
const ini = (await crear('inicial_mes')).rows[0];
const pro = (await crear('pro_mes')).rows[0];
const emp = (await crear('empresa_mes')).rows[0];
ok('Inicial cuesta 19.900', ini.monto === 19900, String(ini.monto));
ok('Pro cuesta 29.900', pro.monto === 29900, String(pro.monto));
ok('Empresa cuesta 44.900', emp.monto === 44900, String(emp.monto));
ok('un plan que no existe se rechaza', /No sé qué quieres pagar/.test((await falla(() => crear('platino_mes'))) ?? ''));

// ---- Activación (con el rol de servicio, como el aviso de Wompi)
await rol('service_role');
ok('aprobar Inicial', (await aplicar(ini.referencia)) === 'aprobado');
let p = await perfil(A);
ok('queda en plan inicial y con Pro vigente', p.plan === 'inicial' && p.is_pro === true && new Date(p.subscription_ends_at) > new Date());
ok('aprobar Empresa', (await aplicar(emp.referencia)) === 'aprobado');
ok('pasa a plan empresa', (await perfil(A)).plan === 'empresa');
ok('un pago ya aprobado no se repite', (await aplicar(emp.referencia)) === 'ya');

// ---- Blindaje: nadie se pone un plan desde la app
await rol(null);
await como(B);
await db.query(`UPDATE public.user_profiles SET plan = 'empresa', is_pro = true WHERE id = $1`, [B]);
const b = await perfil(B);
ok('una cuenta normal no puede ponerse un plan', b.plan === null && b.is_pro === false, JSON.stringify(b));

await como(ADMIN);
await db.query(`UPDATE public.user_profiles SET plan = 'pro' WHERE id = $1`, [B]);
ok('un administrador sí puede', (await perfil(B)).plan === 'pro');

await rol('service_role');
let malo = await falla(() => db.query(`UPDATE public.user_profiles SET plan = 'platino' WHERE id = $1`, [A]));
ok('un plan inventado no pasa la restricción', malo !== null);

console.log(fallos ? `\n${fallos} fallos` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
