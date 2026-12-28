# Configurar cuentas privadas con Supabase

La autenticación y el guardado de datos requieren un proyecto Supabase gratuito. La clave `anon`/publishable se entrega al navegador; **no** configures ni publiques la clave `service_role`.

## 1. Crear la base de datos

1. Crea un proyecto en [Supabase](https://supabase.com/).
2. Abre **SQL Editor**, ejecuta el contenido de [`supabase.sql`](./supabase.sql).
3. En **Authentication → URL Configuration**, agrega la dirección de la app local y la URL de Vercel como sitios permitidos para confirmación de correo.
4. Copia **Project URL** y la clave pública `anon`/publishable desde **Project Settings → API Keys**.

La política de seguridad (RLS) limita cada fila a su usuario de autenticación. No desactives RLS ni uses la clave `service_role` en el navegador.

## 2. Ejecutar localmente

Copia `.env.example` como `.env` y completa:

```text
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_ANON_KEY=<publishable-or-anon-key>
```

El servidor `app.py` carga esas dos variables desde `.env`. Inicia la app con `python app.py`.

## 3. Configurar Vercel

En **Project Settings → Environment Variables**, agrega `SUPABASE_URL` y `SUPABASE_ANON_KEY` para los entornos que uses y vuelve a desplegar. La función `/api/config` entrega solo estas variables públicas.

El registro valida en la interfaz contraseñas de 6 a 8 caracteres con al menos una mayúscula o número. Si Supabase tiene activada la confirmación de correo, cada usuario deberá confirmar su dirección antes de iniciar sesión.
