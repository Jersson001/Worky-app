/**
 * El aviso amarillo «Verifica tu correo electrónico».
 *
 * No bloquea nada: la persona entra y usa la app, y el aviso se queda arriba
 * hasta que confirma. Se puede cerrar; vuelve en la próxima visita.
 *
 * También recibe a quien vuelve del enlace del correo (`?correo=ok|error`).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../services/supabaseConfig';
import { correoVerificado, enviarCorreoDeVerificacion } from '../services/correoService';

const CERRADO = 'worky:aviso-correo-cerrado';
const ENVIADO = (id: string) => `worky:correo-enviado:${id}`;
/** Una cuenta recién creada recibe el correo sola; las viejas lo piden con el botón. */
const CUENTA_NUEVA_MS = 10 * 60 * 1000;

type Resultado = 'ok' | 'error' | null;

const resultadoDeLaUrl = (): Resultado => {
  try {
    const r = new URLSearchParams(window.location.search).get('correo');
    return r === 'ok' || r === 'error' ? r : null;
  } catch {
    return null;
  }
};

export const AvisoVerificarCorreo: React.FC = () => {
  const [usuario, setUsuario] = useState<User | null>(null);
  const [verificado, setVerificado] = useState(true);
  const [cerrado, setCerrado] = useState(() => {
    try { return sessionStorage.getItem(CERRADO) === '1'; } catch { return false; }
  });
  const [enviado, setEnviado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [resultado, setResultado] = useState<Resultado>(resultadoDeLaUrl);
  const yaIntentado = useRef<string | null>(null);

  // Se quita ?correo= de la dirección: recargar no debe repetir el aviso.
  useEffect(() => {
    if (!resultadoDeLaUrl()) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('correo');
      window.history.replaceState({}, '', url.pathname + (url.search ? url.search : '') + url.hash);
    } catch { /* no es grave */ }
  }, []);

  const revisar = useCallback(async (u: User | null) => {
    setUsuario(u);
    if (!u || u.is_anonymous || !u.email) { setVerificado(true); return; }
    setVerificado(await correoVerificado(u));
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => revisar(data.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_evento, sesion) => {
      // Fuera del callback: supabase-js no admite esperar otras llamadas dentro.
      setTimeout(() => revisar(sesion?.user ?? null), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [revisar]);

  // Al volver del correo, se vuelve a mirar si ya quedó verificado.
  useEffect(() => {
    if (resultado === 'ok' && usuario) revisar(usuario);
  }, [resultado, usuario, revisar]);

  const enviar = useCallback(async () => {
    if (enviando) return;
    setEnviando(true);
    setMensaje('');
    const r = await enviarCorreoDeVerificacion();
    setEnviando(false);
    if ('error' in r) {
      setMensaje(r.error);
    } else {
      if (r.ya) { setVerificado(true); return; }
      setEnviado(true);
    }
  }, [enviando]);

  // Cuenta recién creada: el correo sale solo, una vez.
  useEffect(() => {
    if (!usuario || verificado || yaIntentado.current === usuario.id) return;
    yaIntentado.current = usuario.id;
    try {
      if (localStorage.getItem(ENVIADO(usuario.id))) { return; }
      const creada = new Date(usuario.created_at).getTime();
      if (Date.now() - creada > CUENTA_NUEVA_MS) return;
      localStorage.setItem(ENVIADO(usuario.id), '1');
    } catch { return; }
    enviar();
  }, [usuario, verificado, enviar]);

  if (resultado) {
    const bien = resultado === 'ok';
    return (
      <div
        role="status"
        className={`fixed top-0 inset-x-0 z-[9999] mx-auto max-w-md m-3 rounded-xl border p-4 shadow-lg flex items-start gap-3 ${
          bien ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'
        }`}
        style={{ marginTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <i className={`fa-solid ${bien ? 'fa-circle-check' : 'fa-circle-exclamation'} mt-0.5`}></i>
        <p className="text-sm flex-1">
          {bien
            ? '¡Listo! Tu correo quedó verificado.'
            : 'Ese enlace ya no sirve (venció o ya se usó). Pide otro desde el aviso de tu cuenta.'}
        </p>
        <button onClick={() => setResultado(null)} aria-label="Cerrar" className="opacity-60 hover:opacity-100">
          <i className="fa-solid fa-xmark"></i>
        </button>
      </div>
    );
  }

  if (!usuario || usuario.is_anonymous || !usuario.email || verificado || cerrado) return null;

  return (
    <div
      role="status"
      className="fixed top-0 inset-x-0 z-[9998] mx-auto max-w-md m-3 rounded-xl border border-amber-200 bg-amber-50 p-3 shadow-lg flex items-start gap-3 text-amber-900"
      style={{ marginTop: 'max(0.75rem, env(safe-area-inset-top))' }}
    >
      <div className="w-9 h-9 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
        <i className="fa-regular fa-envelope"></i>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold">Verifica tu correo electrónico</p>
        <p className="text-xs text-amber-800 break-words">
          {enviado
            ? <>Te enviamos un enlace de verificación a <b>{usuario.email}</b>. Revisa también el spam.</>
            : <>Confirma que <b>{usuario.email}</b> es tuyo para que podamos avisarte de lo importante.</>}
        </p>
        {mensaje && <p className="text-xs text-rose-700 mt-1">{mensaje}</p>}
        <button
          onClick={enviar}
          disabled={enviando}
          className="mt-1.5 text-xs font-bold underline underline-offset-2 disabled:opacity-60"
        >
          <i className={`fa-solid fa-rotate mr-1 ${enviando ? 'fa-spin' : ''}`}></i>
          {enviando ? 'Enviando…' : enviado ? 'Reenviar correo de verificación' : 'Enviarme el enlace'}
        </button>
      </div>
      <button
        onClick={() => { setCerrado(true); try { sessionStorage.setItem(CERRADO, '1'); } catch { /* da igual */ } }}
        aria-label="Cerrar aviso"
        className="text-amber-600 hover:text-amber-800"
      >
        <i className="fa-solid fa-xmark"></i>
      </button>
    </div>
  );
};
