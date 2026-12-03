-- ============================================================
-- WORKY - COBRO CON WOMPI
-- Ejecutar en SQL Editor de Supabase. Idempotente.
-- ============================================================
--
-- El flujo:
--   1. La app pide un cobro (función de borde `wompi-cobro`), que llama a
--      `crear_pago`. El PRECIO lo pone esta base, no el teléfono: el cliente solo
--      dice «quiero pagar el mes» o «quiero pagar mi kit».
--   2. La persona paga en el checkout de Wompi.
--   3. Wompi avisa a `wompi-webhook`, que valida la firma del evento y llama a
--      `aplicar_pago`: si el pago salió aprobado y el monto es el esperado,
--      activa el mes de Pro (y deja pagado el pedido del kit).
--
-- Pagos que se repiten (Wompi reintenta los avisos) no activan dos veces: un pago
-- aprobado no se vuelve a aplicar.
--
-- La tabla no tiene permisos por la API. `aplicar_pago` solo la puede llamar el
-- rol de servicio: quien llega con el aviso ya pasó la validación de firma.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.pagos (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referencia  text        NOT NULL UNIQUE,
  usuario_id  uuid        NOT NULL,
  concepto    text        NOT NULL CHECK (concepto IN ('pro_mes', 'kit')),
  pedido_id   uuid,
  monto       integer     NOT NULL CHECK (monto > 0),          -- en pesos
  estado      text        NOT NULL DEFAULT 'pendiente'
              CHECK (estado IN ('pendiente', 'aprobado', 'rechazado', 'anulado', 'error')),
  wompi_id    text,
  detalle     text,
  creado      timestamptz NOT NULL DEFAULT now(),
  resuelto_en timestamptz
);

CREATE INDEX IF NOT EXISTS pagos_por_usuario ON public.pagos (usuario_id, creado DESC);

ALTER TABLE public.pagos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pagos FROM anon, authenticated;

-- ------------------------------------------------------------
-- El rol de servicio sí puede tocar la suscripción
-- ------------------------------------------------------------
-- `protect_subscription_fields` devuelve is_pro y subscription_ends_at a como
-- estaban salvo que lo haga un admin. El aviso de Wompi llega SIN sesión de
-- usuario (con la llave de servicio), así que sin esta excepción activar el plan
-- no tendría efecto y fallaría en silencio. Quien tiene la llave de servicio ya
-- puede hacer cualquier cosa con la base; no se abre nada nuevo.
CREATE OR REPLACE FUNCTION public.protect_subscription_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rol text := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'
  );
BEGIN
  IF public.is_current_user_admin() OR v_rol = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    NEW.is_pro               := OLD.is_pro;
    NEW.trial_ends_at        := OLD.trial_ends_at;
    NEW.subscription_ends_at := OLD.subscription_ends_at;
    NEW.is_admin             := OLD.is_admin;
  ELSE
    NEW.is_pro               := false;
    NEW.is_admin             := false;
    NEW.trial_ends_at        := now() + interval '15 days';
    NEW.subscription_ends_at := NULL;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_protect_subscription_fields ON public.user_profiles;
CREATE TRIGGER trg_protect_subscription_fields
  BEFORE INSERT OR UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_subscription_fields();

-- ------------------------------------------------------------
-- La tienda empieza un pago
-- ------------------------------------------------------------
-- El precio del mes está aquí (y en utils/datosDeCobro.ts, solo para mostrarlo).
CREATE OR REPLACE FUNCTION public.crear_pago(p_concepto text)
RETURNS TABLE (referencia text, monto integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c_precio_mes constant integer := 29900;
  v_monto  integer;
  v_pedido uuid;
  v_ref    text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Entra a tu cuenta para pagar';
  END IF;
  IF coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) THEN
    RAISE EXCEPTION 'Guarda tu cuenta con correo o Google antes de pagar';
  END IF;

  IF p_concepto = 'pro_mes' THEN
    v_monto := c_precio_mes;
  ELSIF p_concepto = 'kit' THEN
    SELECT p.id, p.monto INTO v_pedido, v_monto
    FROM public.pedidos_kit p
    WHERE p.usuario_id = auth.uid() AND p.estado = 'solicitado';
    IF v_pedido IS NULL THEN
      RAISE EXCEPTION 'No tienes un kit por pagar';
    END IF;
  ELSE
    RAISE EXCEPTION 'No sé qué quieres pagar';
  END IF;

  -- Que nadie llene la tabla dándole una y otra vez a «pagar».
  IF (SELECT count(*) FROM public.pagos g
      WHERE g.usuario_id = auth.uid() AND g.estado = 'pendiente'
        AND g.creado > now() - interval '1 hour') >= 6 THEN
    RAISE EXCEPTION 'Tienes varios pagos sin terminar. Espera un rato o escríbenos';
  END IF;

  v_ref := 'wk-' || replace(gen_random_uuid()::text, '-', '');
  INSERT INTO public.pagos (referencia, usuario_id, concepto, pedido_id, monto)
  VALUES (v_ref, auth.uid(), p_concepto, v_pedido, v_monto);

  RETURN QUERY SELECT v_ref, v_monto;
END;
$$;

REVOKE ALL ON FUNCTION public.crear_pago(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crear_pago(text) TO authenticated;

-- ------------------------------------------------------------
-- Wompi avisó: aplicar el resultado
-- ------------------------------------------------------------
-- p_estado es el de Wompi: APPROVED, DECLINED, VOIDED, ERROR, PENDING.
-- Devuelve qué pasó: 'aprobado', 'ya' (ya estaba aprobado), 'pendiente',
-- 'rechazado', 'anulado', 'error', 'monto' (no cuadra), 'desconocido' (no existe
-- esa referencia) o 'revisar' (se cobró pero el pedido ya no estaba por pagar).
CREATE OR REPLACE FUNCTION public.aplicar_pago(
  p_referencia text,
  p_wompi_id   text,
  p_estado     text,
  p_centavos   bigint
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pago    public.pagos%ROWTYPE;
  v_estado  text;
  v_pedido  public.pedidos_kit%ROWTYPE;
  v_detalle text := NULL;
  v_resultado text := 'aprobado';
BEGIN
  SELECT * INTO v_pago FROM public.pagos WHERE referencia = p_referencia FOR UPDATE;
  IF NOT FOUND THEN RETURN 'desconocido'; END IF;

  -- Un pago ya aprobado no se toca: ni se activa dos veces ni un aviso viejo lo baja.
  IF v_pago.estado = 'aprobado' THEN RETURN 'ya'; END IF;

  -- El monto que Wompi cobró tiene que ser el que pedimos.
  IF p_centavos IS DISTINCT FROM (v_pago.monto::bigint * 100) THEN
    UPDATE public.pagos
    SET estado = 'error', wompi_id = p_wompi_id, resuelto_en = now(),
        detalle = 'El monto cobrado (' || coalesce(p_centavos::text, 'null') || ' centavos) no es el esperado'
    WHERE id = v_pago.id;
    RETURN 'monto';
  END IF;

  v_estado := CASE upper(coalesce(p_estado, ''))
    WHEN 'APPROVED' THEN 'aprobado'
    WHEN 'DECLINED' THEN 'rechazado'
    WHEN 'VOIDED'   THEN 'anulado'
    WHEN 'ERROR'    THEN 'error'
    ELSE 'pendiente'
  END;

  IF v_estado = 'pendiente' THEN
    UPDATE public.pagos SET wompi_id = p_wompi_id WHERE id = v_pago.id;
    RETURN 'pendiente';
  END IF;

  IF v_estado <> 'aprobado' THEN
    UPDATE public.pagos
    SET estado = v_estado, wompi_id = p_wompi_id, resuelto_en = now()
    WHERE id = v_pago.id;
    RETURN v_estado;
  END IF;

  -- Aprobado.
  IF v_pago.concepto = 'kit' THEN
    SELECT * INTO v_pedido FROM public.pedidos_kit WHERE id = v_pago.pedido_id FOR UPDATE;
    IF FOUND AND v_pedido.estado = 'solicitado' THEN
      UPDATE public.pedidos_kit SET estado = 'pagado', pagado_en = now() WHERE id = v_pedido.id;
    ELSE
      -- Cobramos pero el pedido ya no estaba por pagar (lo cancelaron o ya lo
      -- habían marcado pagado a mano): no se regala otro mes; que lo mire una persona.
      v_detalle := 'El pedido del kit ya no estaba por pagar. Revisar y devolver si corresponde';
      v_resultado := 'revisar';
    END IF;
  END IF;

  IF v_resultado = 'aprobado' THEN
    UPDATE public.user_profiles
    SET is_pro = true,
        subscription_ends_at =
          greatest(now(), coalesce(subscription_ends_at, now())) + interval '1 month'
    WHERE id = v_pago.usuario_id;

    -- Si la suscripción no cambió (no existe el perfil, o el blindaje la devolvió),
    -- se falla a gritos: así se deshace todo y Wompi reintenta el aviso, en vez de
    -- dejar un pago «aprobado» que no dio nada.
    IF NOT coalesce((SELECT is_pro AND subscription_ends_at > now()
                     FROM public.user_profiles WHERE id = v_pago.usuario_id), false) THEN
      RAISE EXCEPTION 'No se pudo activar el plan del pago %', p_referencia;
    END IF;
  END IF;

  UPDATE public.pagos
  SET estado = 'aprobado', wompi_id = p_wompi_id, resuelto_en = now(), detalle = v_detalle
  WHERE id = v_pago.id;

  RETURN v_resultado;
END;
$$;

REVOKE ALL ON FUNCTION public.aplicar_pago(text, text, text, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aplicar_pago(text, text, text, bigint) TO service_role;

-- ------------------------------------------------------------
-- La tienda mira cómo va SU pago
-- ------------------------------------------------------------
-- Al volver del checkout la app pregunta cada pocos segundos hasta que Wompi avisa.
-- Solo ve los suyos: de otra cuenta, o inexistente, responde igual (null).
CREATE OR REPLACE FUNCTION public.estado_de_mi_pago(p_referencia text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT g.estado FROM public.pagos g
  WHERE g.referencia = p_referencia AND g.usuario_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.estado_de_mi_pago(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.estado_de_mi_pago(text) TO authenticated;

SELECT c.relname, c.relrowsecurity AS rls
FROM pg_class c
WHERE c.relname = 'pagos';
