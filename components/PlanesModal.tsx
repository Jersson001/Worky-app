/**
 * Los planes de Worky, para quien tocó una herramienta bloqueada.
 *
 * Solo muestra lo que de verdad se puede comprar hoy: Pro por mes (Wompi) y el
 * kit NFC, que trae el primer mes de Pro. Nequi queda como alternativa.
 */
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { KitNfcModal } from './KitNfcModal';
import { BotonPagarWompi } from './BotonPagarWompi';
import { miPedidoKit, type PedidoKit } from '../services/kitNfcService';
import { NEQUI_KEY, WHATSAPP_NUMBER, PRECIO_KIT_PRIMER_MES, PRECIO_MES, enPesos } from '../utils/datosDeCobro';

const WHATSAPP_MESSAGE = 'Hola, ya realicé el pago por Nequi para seguir usando Worky. Adjunto el comprobante.';

const INCLUYE = [
  'Contratos con firma y PDF',
  'Cotizaciones por capítulos de obra',
  'Avisos y descuentos para quienes te siguen',
];

const Punto: React.FC<{ texto: string }> = ({ texto }) => (
  <li className="flex items-start gap-2 text-[13px] text-slate-600 leading-snug">
    <i className="fa-solid fa-check text-emerald-500 mt-0.5 text-xs"></i>
    <span>{texto}</span>
  </li>
);

/** Cuántos días de prueba le quedan; null si no está en prueba (venció o ya es Pro). */
export const PlanesModal: React.FC<{ onClose: () => void; diasDePrueba?: number | null }> = ({ onClose, diasDePrueba }) => {
  const enPrueba = typeof diasDePrueba === 'number' && diasDePrueba > 0;
  const [pidiendoKit, setPidiendoKit] = useState(false);
  // undefined mientras se pregunta; null si nunca ha pedido el kit. La oferta del
  // kit es de una sola vez: quien ya lo tiene no debe verla otra vez.
  const [pedido, setPedido] = useState<PedidoKit | null | undefined>(undefined);

  useEffect(() => {
    let vigente = true;
    miPedidoKit().then((p) => { if (vigente) setPedido(p); });
    return () => { vigente = false; };
  }, []);

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape' && !pidiendoKit) onClose(); };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [onClose, pidiendoKit]);

  if (pidiendoKit) return createPortal(<KitNfcModal onClose={() => setPidiendoKit(false)} />, document.body);

  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`;
  const ofreceKit = pedido === null;
  const kitPedido = pedido?.estado === 'solicitado';

  return createPortal(
    <div
      className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center bg-slate-900/50 p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Planes de Worky"
    >
      <div
        className="bg-white w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative px-6 pt-7 pb-5 text-center bg-gradient-to-br from-blue-50 via-white to-violet-50 rounded-t-3xl">
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="absolute top-4 right-4 w-8 h-8 rounded-full text-slate-400 hover:text-slate-600 hover:bg-white/80 transition"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/30">
            <i className={`fa-solid ${enPrueba ? 'fa-gift' : 'fa-lock'} text-lg`}></i>
          </div>
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            {enPrueba ? 'Estás en tu prueba gratis' : 'Tu periodo de uso finalizó'}
          </h2>
          <p className="mt-1 text-[13px] text-slate-500">
            {enPrueba
              ? `Te quedan ${diasDePrueba} ${diasDePrueba === 1 ? 'día' : 'días'} con todo desbloqueado. Después, elige un plan para seguir.`
              : 'Elige cómo seguir usando todas las herramientas de Worky.'}
          </p>
        </div>

        <div className="p-5 space-y-4">
          {/* Pro */}
          <section className="rounded-2xl border-2 border-blue-600 p-5 relative">
            <span className="absolute -top-3 left-5 bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full">
              Recomendado
            </span>
            <div className="flex items-end justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Pro</h3>
                <p className="text-[12px] text-slate-500">Todo Worky, mes a mes</p>
              </div>
              <p className="text-right shrink-0 whitespace-nowrap">
                <span className="text-2xl font-extrabold text-slate-900">{enPesos(PRECIO_MES)}</span>
                <span className="text-[12px] text-slate-500"> /mes</span>
              </p>
            </div>
            <ul className="mt-4 space-y-2">
              {INCLUYE.map((t) => <Punto key={t} texto={t} />)}
            </ul>
            <div className="mt-5">
              <BotonPagarWompi
                concepto="pro_mes"
                texto={`Pagar ${enPesos(PRECIO_MES)} con Wompi`}
                className="w-full bg-gradient-to-br from-blue-600 to-blue-700 text-white text-sm font-bold py-3 px-4 rounded-xl shadow-md shadow-blue-500/30 hover:shadow-lg transition disabled:opacity-60"
              />
              <p className="mt-2 text-center text-[11px] text-slate-400">
                Tarjeta, PSE, Nequi o Bancolombia. Se activa solo al confirmarse el pago.
              </p>
            </div>
          </section>

          {/* Kit NFC */}
          {(ofreceKit || kitPedido) && (
            <section className="rounded-2xl border border-slate-200 p-5">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Kit NFC</h3>
                  <p className="text-[12px] text-slate-500">Etiqueta para tu vitrina + 1.er mes de Pro</p>
                </div>
                <p className="text-right shrink-0 whitespace-nowrap">
                  <span className="text-xl font-extrabold text-slate-900">{enPesos(PRECIO_KIT_PRIMER_MES)}</span>
                  <span className="text-[12px] text-slate-500"> una vez</span>
                </p>
              </div>
              <p className="mt-3 text-[12px] text-slate-500 leading-snug">
                Tus clientes acercan el celular y ven tu catálogo. Desde el segundo mes, {enPesos(PRECIO_MES)} al mes.
              </p>
              <button
                type="button"
                onClick={() => setPidiendoKit(true)}
                className="mt-4 w-full bg-white border border-blue-200 text-blue-700 text-sm font-bold py-3 px-4 rounded-xl hover:bg-blue-50 transition"
              >
                {kitPedido ? 'Ver mi pedido del kit' : 'Pedir el kit NFC'}
              </button>
            </section>
          )}

          {/* Alternativa manual */}
          <section className="rounded-2xl bg-slate-50 p-4 text-center">
            <p className="text-[12px] text-slate-500 leading-snug">
              ¿Prefieres pagar por Nequi? Transfiere a la llave{' '}
              <span className="font-mono font-semibold text-slate-700">{NEQUI_KEY}</span>, a nombre de{' '}
              <span className="font-semibold text-slate-700">Ferry App SAS</span>, y envía el comprobante.
            </p>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center justify-center gap-2 text-[13px] font-bold text-emerald-700 hover:text-emerald-800"
            >
              <i className="fa-brands fa-whatsapp text-base"></i>
              Ya pagué, enviar comprobante
            </a>
          </section>
        </div>
      </div>
    </div>,
    document.body,
  );
};
