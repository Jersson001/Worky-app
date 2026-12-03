# Plantillas de correo de Supabase Auth, en español

Se pegan a mano en https://supabase.com/dashboard/project/vdkjfogtumzoiprsvyub/auth/templates
(Supabase no las lee de este repositorio; aquí quedan guardadas).

| Plantilla en Supabase | Archivo | Asunto |
|---|---|---|
| Confirm sign up | confirmar-registro.html | Confirma tu correo en Worky |
| Invite user | invitacion.html | Te invitaron a Worky |
| Magic Link | enlace-de-acceso.html | Tu enlace para entrar a Worky |
| Change Email Address | cambio-de-correo.html | Confirma tu nuevo correo en Worky |
| Reset Password | recuperar-contrasena.html | Restablece tu contraseña de Worky |
| Reauthentication | reautenticacion.html | Tu código de Worky |

No se cambian las variables `{{ .ConfirmationURL }}`, `{{ .Token }}`, `{{ .Email }}` ni `{{ .NewEmail }}`.
