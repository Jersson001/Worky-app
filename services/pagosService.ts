/**
 * Cobro con Wompi (supabase_wompi.sql + funciones wompi-cobro / wompi-webhook).
 *
 * La app solo dice QUÉ quiere pagar. El precio y la firma los pone el servidor.
 */
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { supabase } from './supabaseConfig';

export type ConceptoDePago = 'inicial_mes' | 'pro_mes' | 'empresa_mes' | 'kit';
export type EstadoDePago = 'pendiente' | 'aprobado' | 'rechazado' | 'anulado' | 'error';

/** Evento con el que se le avisa a <PagoDeVuelta> que empezó a vigilar un pago. */
export const EVENTO_PAGO = 'worky:pago';

/** El motivo legible de un fallo de la función, que viene dentro de `context`. */
const motivoDelFallo = async (error: unknown): Promise<string> => {
  try {
    const respuesta = (error as { context?: Response }).context;
    if (respuesta && typeof respuesta.json === 'function') {
      const cuerpo = await respuesta.json();
      if (cuerpo?.error) return String(cuerpo.error);
    }
  } catch { /* cae al mensaje genérico */ }
  return 'No se pudo iniciar el pago. Intenta de nuevo o paga por Nequi';
};

/** Pide el cobro y devuelve a dónde ir a pagar. Lanza un Error con el motivo. */
export const pedirCobro = async (
  concepto: ConceptoDePago,
): Promise<{ url: string; referencia: string; monto: number }> => {
  const { data, error } = await supabase.functions.invoke('wompi-cobro', { body: { concepto } });
  if (error) throw new Error(await motivoDelFallo(error));
  if (!data?.url || !data?.referencia) throw new Error('No se pudo iniciar el pago. Intenta de nuevo o paga por Nequi');
  return data;
};

/**
 * Lleva a la persona al checkout. En la web sale de la página (Wompi la devuelve
 * con `?pago=<referencia>`); en la app se abre dentro, y se avisa para empezar a
 * vigilar el pago desde ya.
 */
export const irAPagar = async (concepto: ConceptoDePago): Promise<void> => {
  const { url, referencia } = await pedirCobro(concepto);
  if (Capacitor.isNativePlatform()) {
    window.dispatchEvent(new CustomEvent(EVENTO_PAGO, { detail: referencia }));
    await Browser.open({ url });
  } else {
    window.location.href = url;
  }
};

/** Cómo va un pago de esta cuenta; null si no existe o no es suyo. */
export const estadoDeMiPago = async (referencia: string): Promise<EstadoDePago | null> => {
  try {
    const { data, error } = await supabase.rpc('estado_de_mi_pago', { p_referencia: referencia });
    if (error || typeof data !== 'string') return null;
    return data as EstadoDePago;
  } catch {
    return null;
  }
};
