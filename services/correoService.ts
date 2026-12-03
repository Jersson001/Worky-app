/**
 * Verificación de correo (supabase_verificar_correo.sql + funciones
 * correo-verificar / correo-confirmar).
 *
 * Supabase tiene «Confirm email» apagado, así que su `email_confirmed_at` no
 * prueba nada. La prueba real es la fila de `correos_verificados`.
 */
import type { User } from '@supabase/supabase-js';
import { supabase } from './supabaseConfig';

/** Google ya comprobó el correo: no hay nada que verificar. */
export const entroConGoogle = (user: User): boolean => {
  const proveedores = (user.app_metadata?.providers as string[] | undefined) ?? [];
  return user.app_metadata?.provider === 'google' || proveedores.includes('google');
};

/** ¿Esta cuenta ya demostró que lee su correo? */
export const correoVerificado = async (user: User): Promise<boolean> => {
  if (user.is_anonymous || !user.email || entroConGoogle(user)) return true;
  try {
    const { data, error } = await supabase
      .from('correos_verificados')
      .select('correo')
      .eq('user_id', user.id)
      .maybeSingle();
    if (error) return true; // sin saberlo no se molesta a nadie con un aviso falso
    return !!data && data.correo === (user.email ?? '').toLowerCase();
  } catch {
    return true;
  }
};

const motivoDelFallo = async (error: unknown): Promise<{ texto: string; espera?: number }> => {
  try {
    const respuesta = (error as { context?: Response }).context;
    if (respuesta && typeof respuesta.json === 'function') {
      const cuerpo = await respuesta.json();
      if (cuerpo?.error) return { texto: String(cuerpo.error), espera: cuerpo.espera };
    }
  } catch { /* cae al mensaje genérico */ }
  return { texto: 'No se pudo enviar el correo. Intenta de nuevo' };
};

export type ResultadoDeEnvio =
  | { ok: true; ya?: boolean }
  | { ok: false; error: string; espera?: number };

/** Pide el correo con el enlace de verificación. */
export const enviarCorreoDeVerificacion = async (): Promise<ResultadoDeEnvio> => {
  const { data, error } = await supabase.functions.invoke('correo-verificar', { body: {} });
  if (error) {
    const m = await motivoDelFallo(error);
    return { ok: false, error: m.texto, espera: m.espera };
  }
  return { ok: true, ya: !!data?.ya };
};
