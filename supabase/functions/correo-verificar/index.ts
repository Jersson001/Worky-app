/**
 * Manda el correo para verificar la dirección de quien tiene sesión.
 *
 * El enlace del correo apunta a `correo-confirmar`. Aquí solo se crea el token
 * (en la base queda su hash, nunca el token) y se manda con Resend.
 *
 * Exige sesión (verify_jwt por defecto). Se despliega con:
 *     supabase functions deploy correo-verificar
 *
 * ── Lo que necesita configurado ──────────────────────────────────────────────
 *   RESEND_API_KEY   la llave de Resend (el dominio mail.ferryapp.co ya está verificado)
 *   CORREO_REMITENTE (opcional) por defecto «Worky <verificar@mail.ferryapp.co>»
 *   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY   las pone Supabase
 */
import { createClient } from 'jsr:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const responder = (cuerpo: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/** Un reenvío cada minuto: evita que el botón sirva para llenar un buzón ajeno. */
const ESPERA_MS = 60_000;
const VIGENCIA_MS = 24 * 60 * 60 * 1000;

export const sha256 = async (texto: string): Promise<string> => {
  const bytes = new TextEncoder().encode(texto);
  const resumen = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(resumen)].map((b) => b.toString(16).padStart(2, '0')).join('');
};

const escapar = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const cuerpoDelCorreo = (enlace: string, nombre: string) => `<!doctype html>
<html lang="es"><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:16px;padding:32px">
<tr><td>
<h1 style="margin:0 0 12px;font-size:22px">Verifica tu correo</h1>
<p style="margin:0 0 20px;line-height:1.5;color:#475569">Hola${nombre ? ' ' + escapar(nombre) : ''}, toca el botón para confirmar que este correo es tuyo y que podamos avisarte de lo importante en Worky.</p>
<p style="margin:0 0 24px"><a href="${escapar(enlace)}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:12px">Verificar mi correo</a></p>
<p style="margin:0;font-size:12px;line-height:1.5;color:#94a3b8">El enlace sirve por 24 horas. Si no creaste una cuenta en Worky, ignora este mensaje.</p>
</td></tr></table></td></tr></table></body></html>`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  try {
    const llaveDeResend = Deno.env.get('RESEND_API_KEY');
    if (!llaveDeResend) return responder({ error: 'El envío de correos todavía no está configurado' }, 503);

    const autorizacion = req.headers.get('Authorization');
    if (!autorizacion) return responder({ error: 'Entra a tu cuenta para verificar tu correo' }, 401);

    const url = Deno.env.get('SUPABASE_URL')!;
    const conSesion = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: autorizacion } },
    });
    const { data: dato, error: errorDeSesion } = await conSesion.auth.getUser();
    const usuario = dato?.user;
    if (errorDeSesion || !usuario?.email) return responder({ error: 'Tu sesión venció. Entra de nuevo' }, 401);

    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const correo = usuario.email.toLowerCase();

    const { data: yaVerificado } = await admin
      .from('correos_verificados').select('correo').eq('user_id', usuario.id).maybeSingle();
    if (yaVerificado?.correo === correo) return responder({ ya: true });

    const { data: previo } = await admin
      .from('correo_verificaciones').select('enviado_en').eq('user_id', usuario.id).maybeSingle();
    if (previo) {
      const falta = ESPERA_MS - (Date.now() - new Date(previo.enviado_en).getTime());
      if (falta > 0) {
        return responder({ error: `Espera ${Math.ceil(falta / 1000)} segundos para pedir otro correo`, espera: Math.ceil(falta / 1000) }, 429);
      }
    }

    const token = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
    const { error: errorAlGuardar } = await admin.from('correo_verificaciones').upsert({
      user_id: usuario.id,
      correo,
      token_hash: await sha256(token),
      expira_en: new Date(Date.now() + VIGENCIA_MS).toISOString(),
      enviado_en: new Date().toISOString(),
    }, { onConflict: 'user_id' });
    if (errorAlGuardar) return responder({ error: 'No se pudo preparar el correo. Intenta de nuevo' }, 500);

    const enlace = `${url}/functions/v1/correo-confirmar?t=${token}`;
    const nombre = String(usuario.user_metadata?.full_name ?? '').split(' ')[0];
    const envio = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${llaveDeResend}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('CORREO_REMITENTE') ?? 'Worky <verificar@mail.ferryapp.co>',
        to: [correo],
        subject: 'Verifica tu correo en Worky',
        html: cuerpoDelCorreo(enlace, nombre),
      }),
    });
    if (!envio.ok) {
      console.error('Resend', envio.status, await envio.text().catch(() => ''));
      // Se libera la espera: el correo no salió, y quien pulsa no debe esperar por nada.
      await admin.from('correo_verificaciones').delete().eq('user_id', usuario.id);
      return responder({ error: 'No pudimos enviar el correo. Revisa que la dirección sea correcta' }, 502);
    }

    return responder({ enviado: true, correo });
  } catch (e) {
    console.error('correo-verificar', e);
    return responder({ error: 'No se pudo enviar el correo. Intenta de nuevo' }, 500);
  }
});
