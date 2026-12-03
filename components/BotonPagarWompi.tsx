/**
 * «Pagar con Wompi»: tarjeta, PSE, Nequi o Bancolombia, y el plan se activa solo.
 *
 * Si el cobro todavía no está configurado o falla, se dice con claridad y queda el
 * pago por Nequi de siempre como alternativa.
 */
import React, { useState } from 'react';
import { irAPagar, type ConceptoDePago } from '../services/pagosService';

interface Props {
  concepto: ConceptoDePago;
  /** Lo que dice el botón, p. ej. «Pagar $29.900 con Wompi». */
  texto: string;
  className?: string;
}

export const BotonPagarWompi: React.FC<Props> = ({ concepto, texto, className }) => {
  const [yendo, setYendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pagar = async () => {
    setYendo(true);
    setError(null);
    try {
      await irAPagar(concepto);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setYendo(false);
    }
  };

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={pagar}
        disabled={yendo}
        className={className ?? 'w-full bg-gradient-to-br from-blue-600 to-blue-700 text-white text-xs font-bold py-2 px-3 rounded-lg shadow-md shadow-blue-500/30 hover:shadow-lg transition disabled:opacity-60'}
      >
        <i className={`fa-solid ${yendo ? 'fa-spinner fa-spin' : 'fa-credit-card'} mr-2`}></i>
        {yendo ? 'Abriendo el pago…' : texto}
      </button>
      {error && <p className="text-[11px] text-rose-600 mt-1.5 leading-snug text-left">{error}</p>}
    </div>
  );
};
