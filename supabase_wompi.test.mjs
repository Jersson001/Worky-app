/**
 * Prueba supabase_wompi.sql en un Postgres de verdad.
 *
 *     npm install @electric-sql/pglite --no-save
 *     node supabase_wompi.test.mjs
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const db = new PGlite();
let fallos = 0;
const ok = (nombre, condicion, detalle = '') => {
  console.log(`${condicion ? '  OK  ' : ' FALLA'}  ${nombre}${detalle ? ` — ${detalle}` : ''}`);
  if (!condicion) fallos++;
};

const TIENDA = '11111111-1111-1111-1111-111111111111';
const OTRA = '22222222-2222-2222-2222-222222222222';
const ANON = '33333333-3333-3333-3333-333333333333';
const ADMIN = '44444444-4444-4444-4444-444444444444';

await db.exec(`
  CREATE SCHEMA auth;
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
    SELECT nullif(current_setting('worky.uid', true), '')::uuid;
  $$;
  CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$
    SELECT CASE WHEN nullif(current_setting('worky.uid', true), '')::uuid = '${ANON}'
                THEN '{"is_anonymous": true}'::jsonb ELSE '{}'::jsonb END;
  $$;
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
  GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
  CREATE TABLE public.user_profiles (
    id uuid primary key, is_admin boolean not null default false, is_pro boolean not null default false,
    trial_ends_at timestamptz not null default now(), subscription_ends_at timestamptz,
    business_name text, owner_name text);
  INSERT INTO public.user_profiles (id, is_admin, business_name, owner_name) VALUES
    ('${TIENDA}', false, 'Hábitat Home', 'Ana'), ('${OTRA}', false, '', 'Luis'),
    ('${ANON}', false, '', ''), ('${ADMIN}', true, 'Worky', 'Admin');
  CREATE FUNCTION public.is_current_user_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT coalesce((SELECT is_admin FROM public.user_profiles WHERE id = auth.uid()), false);
  $$;
`);

const quitarFinal = (s) => s.replace(/^SELECT c\.relname[\s\S]*$/m, '');
await db.exec(quitarFinal(readFileSync('supabase_pedidos_kit.sql', 'utf8')));
const sql = quitarFinal(readFileSync('supabase_wompi.sql', 'utf8'));
await db.exec(sql);
ok('el script se ejecuta', true);
await db.exec(sql);
ok('se puede volver a ejecutar (idempotente)', true);

const como = (uid) => db.exec(`SELECT set_config('worky.uid', '${uid ?? ''}', false)`);
const rol = (r) => db.exec(`SELECT set_config('request.jwt.claim.role', '${r ?? ''}', false)`);
const falla = async (f) => { try { await f(); return null; } catch (e) { return e.message; } };
const perfil = async (id) => (await db.query('SELECT is_pro, subscription_ends_at FROM public.user_profiles WHERE id = $1', [id])).rows[0];
const crear = (c) => db.query('SELECT * FROM public.crear_pago($1)', [c]);
const aplicar = async (ref, estado = 'APPROVED', centavos, wid = 'tx-1') => {
  const { rows: [{ monto }] } = await db.query('SELECT monto FROM public.pagos WHERE referencia = $1', [ref]).then((r) => (r.rows.length ? r : { rows: [{ monto: 0 }] }));
  const c = centavos ?? monto * 100;
  return (await db.query('SELECT public.aplicar_pago($1,$2,$3,$4) AS r', [ref, wid, estado, c])).rows[0].r;
};
const estadoPago = async (ref) => (await db.query('SELECT estado FROM public.pagos WHERE referencia = $1', [ref])).rows[0]?.estado;

// ---- Quién puede empezar un pago
await como(null);
ok('sin sesión no se paga', (await falla(() => crear('pro_mes'))) !== null);
await como(ANON);
ok('una cuenta anónima no paga', /Guarda tu cuenta/.test((await falla(() => crear('pro_mes'))) ?? ''));
await como(TIENDA);
ok('un concepto raro se rechaza', /qué quieres pagar/.test((await falla(() => crear('gratis'))) ?? ''));
ok('el kit sin pedido no se cobra', /No tienes un kit por pagar/.test((await falla(() => crear('kit'))) ?? ''));

const mes = (await crear('pro_mes')).rows[0];
ok('el mes lo cobra la base: $29.900', mes.monto === 29900, String(mes.monto));
ok('la referencia empieza por wk-', /^wk-[0-9a-f]{32}$/.test(mes.referencia), mes.referencia);

// ---- Un pago aprobado activa un mes
ok('antes de pagar no es Pro', (await perfil(TIENDA)).is_pro === false);
ok('un pago pendiente de Wompi no activa nada', (await aplicar(mes.referencia, 'PENDING')) === 'pendiente' && (await perfil(TIENDA)).is_pro === false);

await rol('authenticated');
ok('la propia tienda NO puede aplicar su pago', (await falla(async () => {
  await db.exec('SET ROLE authenticated');
  try { await db.query('SELECT public.aplicar_pago($1,$2,$3,$4)', [mes.referencia, 'x', 'APPROVED', 2990000]); } finally { await db.exec('RESET ROLE'); }
})) !== null);
ok('y sigue sin ser Pro', (await perfil(TIENDA)).is_pro === false);

// Un usuario normal no se regala Pro por la tabla de perfiles: el trigger lo devuelve.
await db.exec(`UPDATE public.user_profiles SET is_pro = true WHERE id = '${TIENDA}'`);
ok('un usuario normal no se pone Pro a mano', (await perfil(TIENDA)).is_pro === false);

// Sin el rol de servicio el aviso no activaría nada (el trigger lo deshace).
await rol(null);
ok('sin rol de servicio la activación FALLA fuerte, no queda un pago aprobado en falso',
  /No se pudo activar el plan/.test((await falla(() => aplicar(mes.referencia, 'APPROVED'))) ?? '')
  && (await estadoPago(mes.referencia)) === 'pendiente' && (await perfil(TIENDA)).is_pro === false);

await rol('service_role');
ok('aprobado con el rol de servicio: activa Pro', (await aplicar(mes.referencia, 'APPROVED')) === 'aprobado' && (await perfil(TIENDA)).is_pro === true);
const vence1 = (await perfil(TIENDA)).subscription_ends_at;
const dias = (new Date(vence1).getTime() - Date.now()) / 86400000;
ok('vence en un mes', dias > 27 && dias < 32, dias.toFixed(1) + ' días');
ok('el pago queda aprobado', (await estadoPago(mes.referencia)) === 'aprobado');

ok('el mismo aviso repetido no activa otro mes', (await aplicar(mes.referencia, 'APPROVED')) === 'ya'
  && +new Date((await perfil(TIENDA)).subscription_ends_at) === +new Date(vence1));
ok('un aviso viejo de «rechazado» no baja un pago aprobado', (await aplicar(mes.referencia, 'DECLINED')) === 'ya' && (await estadoPago(mes.referencia)) === 'aprobado');

// ---- Si ya era Pro, se suma al vencimiento
await como(TIENDA);
const mes2 = (await crear('pro_mes')).rows[0];
await aplicar(mes2.referencia, 'APPROVED', undefined, 'tx-2');
const vence2 = (await perfil(TIENDA)).subscription_ends_at;
const extra = (new Date(vence2).getTime() - new Date(vence1).getTime()) / 86400000;
ok('un segundo mes se suma al vencimiento, no a hoy', extra > 27 && extra < 32, extra.toFixed(1) + ' días');

// ---- Rechazos, anulaciones y errores
const r3 = (await crear('pro_mes')).rows[0];
ok('rechazado: no activa y queda rechazado', (await aplicar(r3.referencia, 'DECLINED')) === 'rechazado' && (await estadoPago(r3.referencia)) === 'rechazado');
const r4 = (await crear('pro_mes')).rows[0];
ok('anulado queda anulado', (await aplicar(r4.referencia, 'VOIDED')) === 'anulado' && (await estadoPago(r4.referencia)) === 'anulado');
const r5 = (await crear('pro_mes')).rows[0];
ok('error de Wompi queda como error', (await aplicar(r5.referencia, 'ERROR')) === 'error');

// ---- El monto tiene que cuadrar
const r6 = (await crear('pro_mes')).rows[0];
const antes = (await perfil(TIENDA)).subscription_ends_at;
ok('un monto distinto no activa nada', (await aplicar(r6.referencia, 'APPROVED', 100)) === 'monto'
  && +new Date((await perfil(TIENDA)).subscription_ends_at) === +new Date(antes));
ok('y el pago queda en error con la explicación', (await estadoPago(r6.referencia)) === 'error');
ok('una referencia que no existe se ignora', (await aplicar('wk-inventada', 'APPROVED', 2990000)) === 'desconocido');

// ---- Tope de pagos sin terminar
await como(OTRA);
for (let i = 0; i < 6; i++) await crear('pro_mes');
ok('no se acumulan pagos sin terminar', /varios pagos sin terminar/.test((await falla(() => crear('pro_mes'))) ?? ''));

// ---- El kit
await db.exec(`UPDATE public.pagos SET estado = 'anulado' WHERE usuario_id = '${OTRA}'`);
await como(OTRA);
ok('sin pedido de kit no hay pago del kit', /No tienes un kit por pagar/.test((await falla(() => crear('kit'))) ?? ''));
await db.query(`SELECT public.solicitar_kit('Luis', '3001234567', 'Calle 1 # 2-3', 'Centro', 'Bogotá')`);
const kit = (await crear('kit')).rows[0];
ok('el kit cobra el monto del pedido: $15.000', kit.monto === 15000, String(kit.monto));
await rol('service_role');
ok('kit aprobado: activa Pro', (await aplicar(kit.referencia, 'APPROVED', undefined, 'tx-k')) === 'aprobado' && (await perfil(OTRA)).is_pro === true);
const { rows: [ped] } = await db.query(`SELECT estado, pagado_en FROM public.pedidos_kit WHERE usuario_id = $1`, [OTRA]);
ok('y el pedido queda pagado, listo para programar la etiqueta', ped.estado === 'pagado' && ped.pagado_en !== null, ped.estado);
ok('repetir el aviso del kit no suma otro mes', (await aplicar(kit.referencia, 'APPROVED')) === 'ya');

// ---- Kit que ya no estaba por pagar
await como(TIENDA);
await rol(null);
await db.query(`SELECT public.solicitar_kit('Ana', '3001234567', 'Calle 1 # 2-3', 'Centro', 'Bogotá')`);
const kit2 = (await crear('kit')).rows[0];
await db.exec(`UPDATE public.pedidos_kit SET estado = 'cancelado' WHERE usuario_id = '${TIENDA}'`);
const antesK = (await perfil(TIENDA)).subscription_ends_at;
await rol('service_role');
ok('si el pedido ya no estaba por pagar, se marca «revisar» y no regala el mes',
  (await aplicar(kit2.referencia, 'APPROVED', undefined, 'tx-k2')) === 'revisar'
  && +new Date((await perfil(TIENDA)).subscription_ends_at) === +new Date(antesK));

// ---- Cada quien ve solo sus pagos
const estadoDe = async (uid, ref) => { await como(uid); return (await db.query('SELECT public.estado_de_mi_pago($1) AS e', [ref])).rows[0].e; };
ok('la tienda ve el estado de su pago', (await estadoDe(TIENDA, mes.referencia)) === 'aprobado');
ok('otra cuenta no ve el pago ajeno', (await estadoDe(OTRA, mes.referencia)) === null);
ok('una referencia inventada da null', (await estadoDe(TIENDA, 'wk-nada')) === null);

// ---- La tabla no se toca por la API
await rol(null);
ok('la tienda no lee la tabla de pagos', (await falla(async () => {
  await db.exec('SET ROLE authenticated');
  try { await db.query('SELECT * FROM public.pagos'); } finally { await db.exec('RESET ROLE'); }
})) !== null);

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
