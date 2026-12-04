-- ============================================================
-- WORKY - CÓDIGOS CORTOS DE CATÁLOGO
-- Ejecutar en SQL Editor de Supabase. Idempotente.
-- ============================================================
--
-- Un código corto (`habitat`) apunta al catálogo de una cuenta y se reparte
-- como `https://worky.ferryapp.co/habitat`. El middleware de Vercel lo resuelve
-- con `resolver_codigo_catalogo`, que solo devuelve el identificador de la
-- cuenta. La tabla no tiene permisos por la API.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.codigos_catalogo (
  codigo     text PRIMARY KEY CHECK (codigo ~ '^[a-z0-9-]{3,30}$'),
  usuario_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  creado     timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.codigos_catalogo ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.codigos_catalogo FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.resolver_codigo_catalogo(p_codigo text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.usuario_id FROM public.codigos_catalogo c WHERE c.codigo = lower(p_codigo);
$$;

REVOKE ALL ON FUNCTION public.resolver_codigo_catalogo(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolver_codigo_catalogo(text) TO anon, authenticated;

-- Hábitat Home
INSERT INTO public.codigos_catalogo (codigo, usuario_id)
VALUES ('habitat', '8b354e6b-99c5-4f20-acd0-93066d7948ed')
ON CONFLICT (codigo) DO NOTHING;

NOTIFY pgrst, 'reload schema';
