/**
 * El aviso de «estamos confirmando tu pago».
 *
 * Wompi confirma por detrás (webhook), y eso puede tardar unos segundos. Esta
 * tarjeta pregunta cada pocos segundos por el pago y le dice a la persona qué pasó,
 * sin que tenga que adivinar si funcionó.
 *
 * Empieza de dos maneras:
 *   - en la web, al volver del checkout con `?pago=<referencia>` en la dirección;
 *   - en la app, cuando se abre el checkout (evento worky:pago).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { EVENTO_PAGO, estadoDeMiPago, type EstadoDePago } from '../services/pagosService';
import { WHATSAPP_NUMBER } from '../utils/datosDeCobro';

const CADA = 4000;
/** Cinco minutos: tiempo de sobra para pagar en el checkout y que Wompi avise. */
const INTENTOS = 75;

const REFERENCIA = /^wk-[0-9a-f]{32}$/;

const referenciaDeLaUrl = (): string | null => {
  try {
    const r = new URLSearchParams(window.location.search).get('pago');
    return r && REFERENCIA.test(r) ? r : null;
  } catch {
    return null;
  }
};

type Vista = 'confirmando' | 'tarda' | EstadoDePago;

export const PagoDeVuelta: React.FC = () => {
  const [referencia, setReferencia] = useState<string | null>(referenciaDeLaUrl);
  const [vista, setVista] = useState<Vista>('confirmando');
  const intentos = useRef(0);

  // Se quita ?pago= de la dirección: recargar la página no debe repetir el aviso.
  useEffect(() => {
    if (!referenciaDeLaUrl()) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('pago');
      window.history.replaceState({}, '', url.pathname + (url.search ? url.search : '') + url.hash);
    } catch { /* no es grave */ }
  }, []);

  useEffect(() => {
    const alIniciar = (e: Event) => {
      const r = (e as CustomEvent<string>).detail;
      if (typeof r === 'string' && REFERENCIA.test(r)) {
        intentos.current = 0;
        setVista('confirmando');
        setReferencia(r);
      }
    };
    window.addEventListener(EVENTO_PAGO, alIniciar);
    return () => window.removeEventListener(EVENTO_PAGO, alIniciar);
  }, []);

  useEffect(() => {
    if (!referencia) return;
    let vigente = true;
    let temporizador: ReturnType<typeof setTimeout>;

    const preguntar = async () => {
      const estado = await estadoDeMiPago(referencia);
      if (!vigente) return;
      if (estado && estado !== 'pendiente') {
        setVista(estado);
        return;
      }
      intentos.current += 1;
      if (intentos.current >= INTENTOS) {
        setVista('tarda');
        return;
      }
      temporizador = setTimeout(preguntar, CADA);
    };
    preguntar();
    return () => { vigente = false; clearTimeout(temporizador); };
  }, [referencia]);

  const cerrar = useCallback(() => setReferencia(null), []);
  if (!referencia) return null;

  const soporte = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    `Hola, pagué con Wompi y mi plan no se activó. Referencia: ${referencia}`,
  )}`;

  const aprobado = vista === 'aprobado';
  const fallo = vista === 'rechazado' || vista === 'anulado' || vista === 'error';

  return (
    <div className="fixed left-3 right-3 bottom-20 z-[70] flex justify-center pointer-events-none">
      <div
        role="status"
        className={`pointer-events-auto w-full max-w-sm rounded-2xl shadow-xl border p-4 ${
          aprobado ? 'bg-emerald-50 border-emerald-200' : fallo ? 'bg-rose-50 border-rose-200' : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex items-start gap-3">
          <div className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-white ${
            aprobado ? 'bg-emerald-500' : fallo ? 'bg-rose-500' : 'bg-blue-600'
          }`}>
            <i className={`fa-solid ${aprobado ? 'fa-check' : fallo ? 'fa-xmark' : vista === 'tarda' ? 'fa-clock' : 'fa-spinner fa-spin'}`}></i>
          </div>
          <div className="flex-1 min-w-0">
            {vista === 'confirmando' && (
              <>
                <p className="text-sm font-bold text-slate-900">Confirmando tu pago…</p>
                <p className="text-xs text-slate-500 mt-0.5">Puede tardar unos segundos. No cierres esta pantalla.</p>
              </>
            )}
            {aprobado && (
              <>
                <p className="text-sm font-bold text-emerald-900">¡Pago recibido!</p>
                <p className="text-xs text-emerald-800 mt-0.5">Tu plan Pro ya está activo. Gracias por confiar en Worky.</p>
              </>
            )}
            {fallo && (
              <>
                <p className="text-sm font-bold text-rose-900">No se pudo completar el pago</p>
                <p className="text-xs text-rose-800 mt-0.5">
                  Puedes intentar de nuevo o pagar por Nequi. Si el banco te descontó el valor, escríbenos y lo revisamos.
                </p>
              </>
            )}
            {vista === 'tarda' && (
              <>
                <p className="text-sm font-bold text-slate-900">Todavía no vemos tu pago</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Si ya pagaste, puede tardar unos minutos en activarse.{' '}
                  <a href={soporte} target="_blank" rel="noopener noreferrer" className="text-blue-600 font-semibold underline">
                    Escríbenos
                  </a>{' '}
                  si no se activa.
                </p>
              </>
            )}
          </div>
          {vista !== 'confirmando' && (
            <button onClick={cerrar} aria-label="Cerrar" className="w-7 h-7 shrink-0 rounded-full bg-black/5 text-slate-500 flex items-center justify-center text-xs">
              <i className="fa-solid fa-xmark"></i>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
