-- Planes de Worky: Inicial, Pro y Empresa (además del Kit NFC).
--
-- Qué cambia sobre supabase_wompi.sql:
--   * user_profiles.plan: en qué plan de pago está la cuenta ('inicial', 'pro' o
--     'empresa'); NULL si no ha pagado ninguno. `is_pro` sigue siendo «tiene un
--     plan de pago vigente» para no romper nada de lo que ya lo lee.
--   * pagos.concepto admite 'inicial_mes' y 'empresa_mes' (y sigue 'pro_mes').
--   * crear_pago pone el precio de cada plan; aplicar_pago activa el plan pagado.
--   * El blindaje de suscripción protege también `plan`: solo un administrador o
--     el rol de servicio (el aviso de Wompi) lo cambian. Sin esto cualquiera se
--     pondría «empresa» desde la app.
--
-- Lo que NO hace todavía: medir el espacio por cuenta ni aplicar los límites de
-- ítems y documentos del plan Gratis, ni la marca de agua. Eso va por etapas.
--
-- Precios (pesos al mes): Inicial 19.900 · Pro 29.900 · Empresa 44.900.

ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS plan text;

ALTER TABLE public.user_profiles DROP CONSTRAINT IF EXISTS user_profiles_plan_valido;
ALTER TABLE public.user_profiles
  ADD CONSTRAINT user_profiles_plan_valido
  CHECK (plan IS NULL OR plan IN ('inicial', 'pro', 'empresa'));

-- Quien ya paga Pro (is_pro) y no tiene plan anotado, es Pro.
UPDATE public.user_profiles SET plan = 'pro' WHERE is_pro AND plan IS NULL;

ALTER TABLE public.pagos DROP CONSTRAINT IF EXISTS pagos_concepto_check;
ALTER TABLE public.pagos
  ADD CONSTRAINT pagos_concepto_check
  CHECK (concepto IN ('pro_mes', 'inicial_mes', 'empresa_mes', 'kit'));

-- ------------------------------------------------------------
-- El blindaje protege también `plan`
-- ------------------------------------------------------------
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
    NEW.plan                 := OLD.plan;
    NEW.trial_ends_at        := OLD.trial_ends_at;
    NEW.subscription_ends_at := OLD.subscription_ends_at;
    NEW.is_admin             := OLD.is_admin;
  ELSE
    NEW.is_pro               := false;
    NEW.plan                 := NULL;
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
-- Empezar un pago: el precio lo pone la base
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.crear_pago(p_concepto text)
RETURNS TABLE (referencia text, monto integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c_precio_inicial constant integer := 19900;
  c_precio_pro     constant integer := 29900;
  c_precio_empresa constant integer := 44900;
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

  IF p_concepto = 'inicial_mes' THEN
    v_monto := c_precio_inicial;
  ELSIF p_concepto = 'pro_mes' THEN
    v_monto := c_precio_pro;
  ELSIF p_concepto = 'empresa_mes' THEN
    v_monto := c_precio_empresa;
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
-- Wompi avisó: aplicar el resultado y activar el plan pagado
-- ------------------------------------------------------------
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
  v_plan    text;
BEGIN
  SELECT * INTO v_pago FROM public.pagos WHERE referencia = p_referencia FOR UPDATE;
  IF NOT FOUND THEN RETURN 'desconocido'; END IF;

  IF v_pago.estado = 'aprobado' THEN RETURN 'ya'; END IF;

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

  -- Aprobado. Qué plan da: el kit trae el primer mes de Pro.
  v_plan := CASE v_pago.concepto
    WHEN 'inicial_mes' THEN 'inicial'
    WHEN 'empresa_mes' THEN 'empresa'
    ELSE 'pro'
  END;

  IF v_pago.concepto = 'kit' THEN
    SELECT * INTO v_pedido FROM public.pedidos_kit WHERE id = v_pago.pedido_id FOR UPDATE;
    IF FOUND AND v_pedido.estado = 'solicitado' THEN
      UPDATE public.pedidos_kit SET estado = 'pagado', pagado_en = now() WHERE id = v_pedido.id;
    ELSE
      v_detalle := 'El pedido del kit ya no estaba por pagar. Revisar y devolver si corresponde';
      v_resultado := 'revisar';
    END IF;
  END IF;

  IF v_resultado = 'aprobado' THEN
    UPDATE public.user_profiles
    SET is_pro = true,
        plan = v_plan,
        subscription_ends_at =
          greatest(now(), coalesce(subscription_ends_at, now())) + interval '1 month'
    WHERE id = v_pago.usuario_id;

    IF NOT coalesce((SELECT is_pro AND plan = v_plan AND subscription_ends_at > now()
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

NOTIFY pgrst, 'reload schema';
