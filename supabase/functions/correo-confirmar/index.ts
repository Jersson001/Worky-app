/**
 * El enlace del correo de verificación.
 *
 * Se abre desde el buzón, sin sesión: por eso se despliega SIN verify_jwt
 *     supabase functions deploy correo-confirmar --no-verify-jwt
 * La prueba es el token: llega solo por el correo, y aquí se compara su hash.
 *
 * Al terminar devuelve a la persona a la app con `?correo=ok` o `?correo=error`.
 */
import { createClient } from 'jsr:@supabase/supabase-js@2';

const APP = Deno.env.get('WORKY_URL') ?? 'https://worky.ferryapp.co/';

const volver = (resultado: 'ok' | 'error') =>
  new Response(null, { status: 302, headers: { Location: `${APP}?correo=${resultado}`, 'Cache-Control': 'no-store' } });

const sha256 = async (texto: string): Promise<string> => {
  const resumen = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(resumen)].map((b) => b.toString(16).padStart(2, '0')).join('');
};

Deno.serve(async (req) => {
  try {
    const token = new URL(req.url).searchParams.get('t') ?? '';
    if (!/^[0-9a-f]{64}$/.test(token)) return volver('error');

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: pendiente } = await admin
      .from('correo_verificaciones')
      .select('user_id, correo, expira_en')
      .eq('token_hash', await sha256(token))
      .maybeSingle();
    if (!pendiente || new Date(pendiente.expira_en).getTime() < Date.now()) return volver('error');

    // Si la persona cambió de correo después de pedir el enlace, este ya no vale.
    const { data: dato } = await admin.auth.admin.getUserById(pendiente.user_id);
    if (dato?.user?.email?.toLowerCase() !== pendiente.correo) return volver('error');

    const { error } = await admin.from('correos_verificados').upsert(
      { user_id: pendiente.user_id, correo: pendiente.correo, verificado_en: new Date().toISOString() },
      { onConflict: 'user_id' },
    );
    if (error) return volver('error');

    // El token NO se borra: Outlook, Gmail y otros abren los enlaces antes que la
    // persona, y su segundo toque caía en «enlace vencido» aunque ya estuviera
    // verificada. Repetirlo es inocuo (verifica el mismo correo) y vence a las 24 h.
    return volver('ok');
  } catch (e) {
    console.error('correo-confirmar', e);
    return volver('error');
  }
});
