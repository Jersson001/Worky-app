-- Verificación de correo propia.
--
-- Por qué existe: en producción "Confirm email" está apagado, así que Supabase da
-- por confirmado cualquier correo al registrarse, sea real o no (28 de las
-- últimas cuentas quedaron «confirmadas» al segundo). Encenderlo bloquearía la
-- entrada hasta confirmar; aquí se entra de una vez y se avisa hasta confirmar.
--
-- Dos tablas, ninguna escribible desde la app:
--   correo_verificaciones  el enlace pendiente (solo guarda el hash del token)
--   correos_verificados    quién ya demostró que lee ese correo
-- Las escriben las funciones `correo-verificar` y `correo-confirmar` con la
-- llave de servicio. La persona solo puede LEER su propia fila.

create table if not exists public.correo_verificaciones (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  correo      text not null,
  token_hash  text not null,
  expira_en   timestamptz not null,
  enviado_en  timestamptz not null default now()
);

create unique index if not exists correo_verificaciones_token_idx
  on public.correo_verificaciones (token_hash);

alter table public.correo_verificaciones enable row level security;
-- Sin políticas: ni la app ni nadie con la llave pública toca esta tabla.
revoke all on public.correo_verificaciones from anon, authenticated;

create table if not exists public.correos_verificados (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  correo        text not null,
  verificado_en timestamptz not null default now()
);

alter table public.correos_verificados enable row level security;

drop policy if exists "ver_mi_correo_verificado" on public.correos_verificados;
create policy "ver_mi_correo_verificado" on public.correos_verificados
  for select to authenticated
  using (user_id = auth.uid());

revoke all on public.correos_verificados from anon, authenticated;
grant select on public.correos_verificados to authenticated;

notify pgrst, 'reload schema';
