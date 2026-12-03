/**
 * Recibe los avisos de Wompi («transaction.updated») y activa lo pagado.
 *
 * Esta dirección es PÚBLICA: Wompi no manda sesión. Lo que la protege es la firma:
 * solo se aplica un aviso cuyo checksum se recalcula bien con el secreto de
 * eventos (que solo conocemos nosotros y Wompi). Un aviso inventado, o uno al que
 * le cambiaron el estado o el monto, no pasa.
 *
 * Aun con la firma buena, `aplicar_pago` comprueba que el monto cobrado sea el que
 * pedimos para esa referencia y no aplica dos veces el mismo pago.
 *
 * Wompi reintenta si no recibe 200. Por eso:
 *   - un aviso que no entendemos o que no es de pagos → 200 (no hay nada que reintentar)
 *   - firma mala → 401
 *   - un fallo de la base → 500, para que Wompi lo repita
 *
 * Se despliega SIN verificación de sesión:
 *     supabase functions deploy wompi-webhook --no-verify-jwt
 * y la URL se pone en Wompi, en «URL de eventos»:
 *     https://<proyecto>.supabase.co/functions/v1/wompi-webhook
 *
 * ── Lo que necesita configurado ──────────────────────────────────────────────
 *   WOMPI_EVENTS_SECRET     el secreto de eventos
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY   las pone Supabase solas
 */
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { eventoValido, type EventoDeWompi } from '../_shared/wompi.ts';

const responder = (cuerpo: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return responder({ ok: false, error: 'Solo POST' }, 405);

  const secreto = Deno.env.get('WOMPI_EVENTS_SECRET') ?? '';
  if (!secreto || secreto.endsWith('_xxx')) {
    // Sin secreto no se puede validar nada, y no se acepta a ciegas.
    console.error('Falta WOMPI_EVENTS_SECRET');
    return responder({ ok: false, error: 'Sin configurar' }, 503);
  }

  let evento: EventoDeWompi;
  try {
    evento = await req.json();
  } catch {
    return responder({ ok: true, saltado: 'sin cuerpo' });
  }

  if (!(await eventoValido(evento, secreto, req.headers.get('X-Event-Checksum')))) {
    console.error('Aviso con firma mala');
    return responder({ ok: false, error: 'Firma no válida' }, 401);
  }

  if (evento.event !== 'transaction.updated') return responder({ ok: true, saltado: evento.event ?? 'sin tipo' });

  const tx = (evento.data as { transaction?: Record<string, unknown> } | undefined)?.transaction;
  const referencia = String(tx?.reference ?? '');
  if (!tx || !referencia.startsWith('wk-')) return responder({ ok: true, saltado: 'no es de Worky' });

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const { data, error } = await supabase.rpc('aplicar_pago', {
    p_referencia: referencia,
    p_wompi_id: String(tx.id ?? ''),
    p_estado: String(tx.status ?? ''),
    p_centavos: Number(tx.amount_in_cents ?? 0),
  });

  if (error) {
    console.error('No se pudo aplicar el pago', referencia, error.message);
    return responder({ ok: false, error: 'No se pudo aplicar' }, 500);
  }
  if (data === 'monto' || data === 'revisar' || data === 'desconocido') {
    console.error(`Pago ${referencia} necesita revisión: ${data}`);
  }
  return responder({ ok: true, resultado: data });
});
