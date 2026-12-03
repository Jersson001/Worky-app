/**
 * Qué se le pide a una contraseña NUEVA: al menos 6 caracteres, una letra
 * mayúscula y un número. Solo se usa al crear la cuenta y al cambiarla; al
 * iniciar sesión no se revisa, porque hay cuentas con contraseñas anteriores a
 * esta regla y no deben quedar fuera.
 */
export const AYUDA_CONTRASENA = 'Mínimo 6 caracteres, una mayúscula y un número';

/** El motivo por el que no sirve, o null si sirve. */
export const motivoDeContrasenaDebil = (contrasena: string): string | null => {
  if (contrasena.length < 6) return 'La contraseña debe tener al menos 6 caracteres.';
  if (!/\p{Lu}/u.test(contrasena)) return 'La contraseña debe tener al menos una letra mayúscula.';
  if (!/\d/.test(contrasena)) return 'La contraseña debe tener al menos un número.';
  return null;
};
