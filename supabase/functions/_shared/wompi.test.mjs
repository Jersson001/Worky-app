/**
 * Prueba _shared/wompi.ts (las firmas del cobro con Wompi).
 *
 *     node --experimental-strip-types supabase/functions/_shared/wompi.test.mjs
 */
import { createHash } from 'node:crypto';
import { aCentavos, firmaDeIntegridad, urlDelCheckout, checksumDelEvento, eventoValido, sha256Hex } from './wompi.ts';

let fallos = 0;
const ok = (n, c, d = '') => { console.log(`${c ? '  OK  ' : ' FALLA'}  ${n}${d ? ' — ' + d : ''}`); if (!c) fallos++; };
const sha = (s) => createHash('sha256').update(s).digest('hex');

ok('sha256 coincide con el de Node', (await sha256Hex('hola')) === sha('hola'));
ok('pesos a centavos', aCentavos(29900) === 2990000 && aCentavos(15000) === 1500000);

// Ejemplo de la documentación de Wompi: referencia + monto + moneda + secreto.
ok('la firma de integridad es SHA256(ref + centavos + moneda + secreto)',
  (await firmaDeIntegridad('sk8-438k4-xmxm392-sn2m', 2490000, 'prod_integrity_Z5mMke9x0k8gpErbDqwrJXMqsI6SFli6'))
  === sha('sk8-438k4-xmxm392-sn2m2490000COPprod_integrity_Z5mMke9x0k8gpErbDqwrJXMqsI6SFli6'));
ok('otro monto, otra firma', (await firmaDeIntegridad('r', 100, 's')) !== (await firmaDeIntegridad('r', 101, 's')));
ok('otro secreto, otra firma', (await firmaDeIntegridad('r', 100, 's1')) !== (await firmaDeIntegridad('r', 100, 's2')));

const url = urlDelCheckout({ llavePublica: 'pub_test_abc', referencia: 'wk-1', centavos: 2990000, firma: 'f1', volverA: 'https://worky.ferryapp.co/?pago=wk-1' });
const u = new URL(url);
ok('el checkout es el de Wompi', u.origin === 'https://checkout.wompi.co' && u.pathname === '/p/');
ok('lleva llave, moneda, monto, referencia y firma',
  u.searchParams.get('public-key') === 'pub_test_abc' && u.searchParams.get('currency') === 'COP'
  && u.searchParams.get('amount-in-cents') === '2990000' && u.searchParams.get('reference') === 'wk-1'
  && u.searchParams.get('signature:integrity') === 'f1');
ok('vuelve a la app con la referencia', u.searchParams.get('redirect-url') === 'https://worky.ferryapp.co/?pago=wk-1');

// Un aviso como el de la documentación.
const SECRETO = 'test_events_abc123';
const base = {
  event: 'transaction.updated',
  data: { transaction: { id: '1234-1610641025-49201', status: 'APPROVED', amount_in_cents: 2990000, reference: 'wk-1' } },
  timestamp: 1530291411,
  signature: { properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'], checksum: '' },
};
base.signature.checksum = sha('1234-1610641025-49201' + 'APPROVED' + '2990000' + '1530291411' + SECRETO);

ok('el checksum se arma con los valores, el timestamp y el secreto', (await checksumDelEvento(base, SECRETO)) === base.signature.checksum);
ok('un aviso bien firmado es válido', await eventoValido(base, SECRETO));
ok('también si el checksum viene en mayúsculas', await eventoValido({ ...base, signature: { ...base.signature, checksum: base.signature.checksum.toUpperCase() } }, SECRETO));
ok('y si la cabecera X-Event-Checksum coincide', await eventoValido(base, SECRETO, base.signature.checksum));
ok('pero no si la cabecera dice otra cosa', !(await eventoValido(base, SECRETO, 'deadbeef')));
ok('con otro secreto no es válido', !(await eventoValido(base, 'otro_secreto')));
ok('sin secreto configurado no es válido (nunca se acepta a ciegas)', !(await eventoValido(base, '')));

const manipulado = structuredClone(base);
manipulado.data.transaction.status = 'DECLINED';
ok('cambiar el estado del aviso lo invalida', !(await eventoValido(manipulado, SECRETO)));
const otroMonto = structuredClone(base);
otroMonto.data.transaction.amount_in_cents = 100;
ok('cambiar el monto del aviso lo invalida', !(await eventoValido(otroMonto, SECRETO)));
const otroTiempo = { ...base, timestamp: 1 };
ok('cambiar el timestamp lo invalida', !(await eventoValido(otroTiempo, SECRETO)));

ok('sin firma no es válido', !(await eventoValido({ event: 'x', data: base.data }, SECRETO)));
ok('con propiedades vacías no es válido (no se firma «nada»)', !(await eventoValido({ ...base, signature: { properties: [], checksum: sha('' + 1530291411 + SECRETO) } }, SECRETO)));
ok('una propiedad que no existe cuenta como vacío, sin romper',
  (await checksumDelEvento({ ...base, signature: { properties: ['transaction.nada'], checksum: '' } }, SECRETO)) === sha('' + '1530291411' + SECRETO));
ok('un aviso vacío no rompe', !(await eventoValido({}, SECRETO)));

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
