/**
 * Empieza un cobro con Wompi y devuelve la dirección del checkout.
 *
 * La app dice solo QUÉ quiere pagar («inicial_mes», «pro_mes», «empresa_mes» o «kit»). El precio lo pone la
 * base (`crear_pago`), y aquí se firma ese monto con el secreto de integridad,
 * que nunca sale del servidor. Si el teléfono pudiera mandar el monto, cualquiera
 * pagaría un mes de Pro por un peso.
 *
 * Esta función SÍ exige sesión (verify_jwt por defecto). Se despliega con:
 *     supabase functions deploy wompi-cobro
 *
 * ── Lo que necesita configurado ──────────────────────────────────────────────
 *   WOMPI_PUBLIC_KEY        la llave pública (pub_test_… o pub_prod_…)
 *   WOMPI_INTEGRITY_SECRET  el secreto de integridad
 *   SUPABASE_URL, SUPABASE_ANON_KEY   las pone Supabase solas
 *   WOMPI_VOLVER_A          (opcional) a dónde vuelve la persona; por defecto la web
 */
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { aCentavos, firmaDeIntegridad, urlDelCheckout } from '../_shared/wompi.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const responder = (cuerpo: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/** Lo que se puede pagar. El precio de cada uno lo pone la base (`crear_pago`). */
const CONCEPTOS = ['inicial_mes', 'pro_mes', 'empresa_mes', 'kit'];

const VOLVER_A_POR_DEFECTO = 'https://worky.ferryapp.co/';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  try {
    const llavePublica = Deno.env.get('WOMPI_PUBLIC_KEY');
    const secretoDeIntegridad = Deno.env.get('WOMPI_INTEGRITY_SECRET');
    if (!llavePublica || !secretoDeIntegridad || llavePublica.endsWith('_xxx')) {
      return responder({ error: 'El cobro con Wompi todavía no está configurado' }, 503);
    }

    const autorizacion = req.headers.get('Authorization');
    if (!autorizacion) return responder({ error: 'Entra a tu cuenta para pagar' }, 401);

    const { concepto } = await req.json().catch(() => ({}));
    if (!CONCEPTOS.includes(concepto)) {
      return responder({ error: 'No sé qué quieres pagar' }, 400);
    }

    // Con la sesión de la persona: `crear_pago` mira auth.uid() y sus reglas.
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: autorizacion } } },
    );
    const { data, error } = await supabase.rpc('crear_pago', { p_concepto: concepto });
    if (error) return responder({ error: error.message }, 400);

    const pago = Array.isArray(data) ? data[0] : data;
    if (!pago?.referencia || !pago?.monto) return responder({ error: 'No se pudo crear el pago' }, 500);

    const centavos = aCentavos(pago.monto);
    const firma = await firmaDeIntegridad(pago.referencia, centavos, secretoDeIntegridad);
    const base = Deno.env.get('WOMPI_VOLVER_A') || VOLVER_A_POR_DEFECTO;
    const volverA = `${base}${base.includes('?') ? '&' : '?'}pago=${pago.referencia}`;

    return responder({
      url: urlDelCheckout({ llavePublica, referencia: pago.referencia, centavos, firma, volverA }),
      referencia: pago.referencia,
      monto: pago.monto,
    });
  } catch (e) {
    console.error('No se pudo crear el cobro:', e);
    return responder({ error: 'No se pudo crear el cobro. Intenta de nuevo' }, 500);
  }
});
