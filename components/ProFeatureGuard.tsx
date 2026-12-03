import React, { useState } from 'react';
import { PlanesModal } from './PlanesModal';

interface ProFeatureGuardProps {
  isPro?: boolean;
  trialEndsAt?: string | null;
  subscriptionEndsAt?: string | null;
  /** El administrador de la plataforma nunca se bloquea por fechas. */
  esAdmin?: boolean;
  /**
   * Cómo se ve cuando está bloqueado:
   *  - 'bloque' (por defecto): un aviso en lugar del contenido; para formularios.
   *  - 'ficha': la misma ficha de la herramienta, con un candado, que al tocarla
   *    abre los planes. No se esconde el nombre ni el icono de la herramienta.
   */
  variante?: 'bloque' | 'ficha';
  children: React.ReactNode;
}

// El cobro es mensual: Pro vale hasta subscription_ends_at. Sin fecha, Pro no vence.
export const tieneAcceso = (
  isPro?: boolean,
  trialEndsAt?: string | null,
  subscriptionEndsAt?: string | null,
  esAdmin?: boolean,
): boolean => {
  // Quien administra la plataforma no puede quedar bloqueado por una prueba que
  // venció: se quedó sin contratos ni cotización por capítulos el 5/11/2026,
  // porque los reinicios de la prueba no lo contaban.
  if (esAdmin) return true;
  const trialActive = trialEndsAt ? new Date(trialEndsAt).getTime() > Date.now() : true;
  const proActive = !!isPro && (subscriptionEndsAt ? new Date(subscriptionEndsAt).getTime() > Date.now() : true);
  return trialActive || proActive;
};

export default function ProFeatureGuard({ isPro, trialEndsAt, subscriptionEndsAt, esAdmin, variante = 'bloque', children }: ProFeatureGuardProps) {
  const [verPlanes, setVerPlanes] = useState(false);
  const conAcceso = tieneAcceso(isPro, trialEndsAt, subscriptionEndsAt, esAdmin);

  if (conAcceso) {
    return <>{children}</>;
  }

  const planes = verPlanes && <PlanesModal onClose={() => setVerPlanes(false)} />;

  if (variante === 'ficha') {
    return (
      <div className="relative w-full h-full">
        {/* La ficha se ve, pero no se puede usar: lo que se toca es el candado. */}
        <div className="opacity-60 pointer-events-none select-none h-full" aria-hidden="true" inert>
          {children}
        </div>
        <button
          type="button"
          onClick={() => setVerPlanes(true)}
          aria-label="Herramienta de Pro: ver planes"
          className="absolute inset-0 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-slate-900/80 text-white flex items-center justify-center shadow">
            <i className="fa-solid fa-lock text-[10px]"></i>
          </span>
        </button>
        {planes}
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-blue-50 via-white to-violet-50 p-4 rounded-xl border border-slate-100">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center text-white shadow-md shadow-blue-500/30">
          <i className="fa-solid fa-lock text-lg"></i>
        </div>
        <div>
          <p className="text-slate-900 text-sm font-bold">Esta herramienta es de Pro</p>
          <p className="text-slate-500 text-xs mt-1">Tu periodo de uso finalizó. Mira los planes para seguir.</p>
        </div>
        <button
          type="button"
          onClick={() => setVerPlanes(true)}
          className="w-full bg-gradient-to-br from-blue-600 to-blue-700 text-white text-sm font-bold py-2.5 px-4 rounded-xl shadow-md shadow-blue-500/30 hover:shadow-lg transition"
        >
          Ver planes
        </button>
      </div>
      {planes}
    </div>
  );
}
