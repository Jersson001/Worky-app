/**
 * Los planes de Worky.
 *
 * Gratis (al terminar la prueba), Inicial, Pro y Empresa, más el kit NFC y el
 * espacio extra. Lo que todavía no existe en la app (videos, varios usuarios,
 * espacio extra) sale marcado «Próximamente»: no se vende nada que no funcione.
 */
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { KitNfcModal } from './KitNfcModal';
import { BotonPagarWompi } from './BotonPagarWompi';
import { miPedidoKit, type PedidoKit } from '../services/kitNfcService';
import type { ConceptoDePago } from '../services/pagosService';
import {
  NEQUI_KEY, WHATSAPP_NUMBER, PRECIO_KIT_PRIMER_MES, PRECIO_MES, PRECIO_INICIAL, PRECIO_EMPRESA,
  PRECIO_ESPACIO_EXTRA, enPesos,
} from '../utils/datosDeCobro';

const WHATSAPP_MESSAGE = 'Hola, ya realicé el pago por Nequi para seguir usando Worky. Adjunto el comprobante.';

type PlanDePago = 'inicial' | 'pro' | 'empresa';

interface Plan {
  id: 'gratis' | PlanDePago;
  nombre: string;
  precio: number;
  espacio: string;
  detalle: string;
  incluye: string[];
  proximamente?: string[];
  concepto?: ConceptoDePago;
  recomendado?: boolean;
  /** Todavía no existe: se muestra, pero no se puede elegir. */
  pronto?: boolean;
}

const PLANES: Plan[] = [
  {
    id: 'gratis', nombre: 'Gratis', precio: 0, espacio: '100 MB',
    detalle: 'Para quien recién empieza',
    incluye: ['Vitrina básica (hasta 15 ítems)', 'Cotizaciones y cuentas de cobro (10 documentos al mes)', 'Con la marca de Worky', 'Solo fotos comprimidas'],
    pronto: true,
  },
  {
    id: 'inicial', nombre: 'Inicial', precio: PRECIO_INICIAL, espacio: '1 GB', concepto: 'inicial_mes',
    detalle: 'Unas 2.500 fotos o recibos',
    incluye: ['Todas las herramientas sin marca de agua', 'Vitrina, cotizaciones, cuentas de cobro, recibos y documentos', 'Fotos comprimidas automáticamente'],
  },
  {
    id: 'pro', nombre: 'Pro', precio: PRECIO_MES, espacio: '5 GB', concepto: 'pro_mes', recomendado: true,
    detalle: 'Unas 12.000 fotos o documentos',
    incluye: ['Todo lo de Inicial', 'Más espacio: 5 GB', 'Varias fotos por ítem y PDFs más pesados'],
    proximamente: ['Soporte prioritario'],
  },
  {
    id: 'empresa', nombre: 'Empresa', precio: PRECIO_EMPRESA, espacio: '15 GB', concepto: 'empresa_mes',
    detalle: 'Para negocios con mucho movimiento',
    incluye: ['Todo lo de Pro'],
    proximamente: ['Videos cortos en la vitrina (hasta 30 s)', 'Historial ampliado', 'Varios usuarios'],
  },
];

const Punto: React.FC<{ texto: string; pronto?: boolean }> = ({ texto, pronto }) => (
  <li className={`flex items-start gap-2 text-[13px] leading-snug ${pronto ? 'text-slate-400' : 'text-slate-600'}`}>
    <i className={`fa-solid ${pronto ? 'fa-hourglass-half' : 'fa-check'} mt-0.5 text-xs ${pronto ? 'text-slate-300' : 'text-emerald-500'}`}></i>
    <span>{texto}{pronto && <em className="not-italic text-[11px] ml-1">(próximamente)</em>}</span>
  </li>
);

export const PlanesModal: React.FC<{
  onClose: () => void;
  /** Cuántos días de prueba le quedan; null si no está en prueba (venció o ya paga). */
  diasDePrueba?: number | null;
  /** El plan de pago que tiene ahora, si tiene. */
  planActual?: PlanDePago | null;
}> = ({ onClose, diasDePrueba, planActual }) => {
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

  const titulo = planActual ? 'Tu plan y los demás' : enPrueba ? 'Estás en tu prueba gratis' : 'Elige tu plan';
  const subtitulo = planActual
    ? 'Puedes cambiar de plan cuando quieras.'
    : enPrueba
      ? `Te quedan ${diasDePrueba} ${diasDePrueba === 1 ? 'día' : 'días'} con todo desbloqueado. Después, elige un plan para seguir.`
      : 'Tu prueba gratis terminó. Elige un plan para seguir usando todas las herramientas.';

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
        <div className="relative px-6 pt-7 pb-5 text-center bg-[#F8FAFC] border-b border-slate-200 rounded-t-2xl">
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="absolute top-4 right-4 w-9 h-9 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200/70 transition"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#2563EB] flex items-center justify-center text-white">
            <i className={`fa-solid ${enPrueba ? 'fa-gift' : 'fa-layer-group'} text-lg`}></i>
          </div>
          <h2 className="mt-3 text-lg font-bold text-slate-900">{titulo}</h2>
          <p className="mt-1 text-[13px] text-slate-500">{subtitulo}</p>
        </div>

        <div className="p-5 space-y-4">
          {PLANES.map((plan) => {
            const esActual = plan.id === planActual;
            const esGratis = plan.id === 'gratis';
            return (
              <section
                key={plan.id}
                className={`rounded-2xl p-5 relative ${
                  plan.recomendado ? 'border-2 border-blue-600' : esActual ? 'border-2 border-emerald-500' : 'border border-slate-200'
                } ${esGratis ? 'bg-slate-50' : ''}`}
              >
                {(plan.recomendado || esActual || plan.pronto) && (
                  <span className={`absolute -top-3 left-5 text-white text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full ${
                    esActual ? 'bg-emerald-600' : plan.pronto ? 'bg-slate-400' : 'bg-blue-600'
                  }`}>
                    {esActual ? 'Tu plan' : plan.pronto ? 'Próximamente' : 'Recomendado'}
                  </span>
                )}
                <div className="flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900">{plan.nombre}</h3>
                    <p className="text-[12px] text-slate-500">{plan.espacio} · {plan.detalle}</p>
                  </div>
                  <p className="text-right shrink-0 whitespace-nowrap">
                    <span className="text-2xl font-extrabold text-slate-900">{plan.precio ? enPesos(plan.precio) : '$0'}</span>
                    <span className="text-[12px] text-slate-500"> /mes</span>
                  </p>
                </div>
                <ul className="mt-4 space-y-2">
                  {plan.incluye.map((t) => <Punto key={t} texto={t} />)}
                  {plan.proximamente?.map((t) => <Punto key={t} texto={t} pronto />)}
                </ul>
                {plan.concepto && !esActual && (
                  <div className="mt-5">
                    <BotonPagarWompi
                      concepto={plan.concepto}
                      texto={`Elegir ${plan.nombre} · ${enPesos(plan.precio)}`}
                      className={`w-full text-sm font-bold py-3 px-4 rounded-xl transition disabled:opacity-60 ${
                        plan.recomendado
                          ? 'bg-gradient-to-br from-blue-600 to-blue-700 text-white shadow-md shadow-blue-500/30 hover:shadow-lg'
                          : 'bg-white border border-blue-200 text-blue-700 hover:bg-blue-50'
                      }`}
                    />
                  </div>
                )}
              </section>
            );
          })}

          <p className="text-center text-[11px] text-slate-400 -mt-1 leading-snug">
            Tarjeta, PSE, Nequi o Bancolombia. El plan se activa solo al confirmarse el pago.
            Los límites de espacio y de documentos de cada plan se irán activando poco a poco.
          </p>

          {/* Kit NFC */}
          {(ofreceKit || kitPedido) && (
            <section className="rounded-2xl border border-slate-200 p-5">
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900">Kit NFC + primer mes</h3>
                  <p className="text-[12px] text-slate-500">Etiqueta para tu vitrina + 1.er mes de Pro (5 GB)</p>
                </div>
                <p className="text-right shrink-0 whitespace-nowrap">
                  <span className="text-xl font-extrabold text-slate-900">{enPesos(PRECIO_KIT_PRIMER_MES)}</span>
                  <span className="text-[12px] text-slate-500"> una vez</span>
                </p>
              </div>
              <p className="mt-3 text-[12px] text-slate-500 leading-snug">
                Tus clientes acercan el celular y ven tu catálogo. Por ahora solo entrega en Bogotá. Al segundo mes eliges Pro o Inicial.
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

          {/* Espacio extra */}
          <section className="rounded-2xl border border-dashed border-slate-300 p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-700">Espacio extra</h3>
              <p className="text-[12px] text-slate-500">+5 GB adicionales, acumulables, para cualquier plan de pago</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-bold text-slate-700 whitespace-nowrap">+{enPesos(PRECIO_ESPACIO_EXTRA)}/mes</p>
              <p className="text-[11px] text-slate-400">Próximamente</p>
            </div>
          </section>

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
