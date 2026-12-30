# BancoEstado - Seguimiento de inversiones

Aplicacion web para registrar, comparar y proyectar inversiones de BancoEstado, como fondos mutuos, APV, cuentas Premium/Platino y depositos a plazo.

Incluye autenticacion con Supabase, persistencia de datos por usuario, consulta del valor de la UF y lectura de datos basicos desde folletos PDF.

## Vista general

```text
banco/
|-- app.py                Servidor local y API principal
|-- folletos.py           Lectura y validacion de PDF
|-- index.html            Entrada y estructura compartida de la aplicacion
|-- assets/
|   |-- app.css           Estilos compartidos
|   |-- app.js            Logica de la aplicacion
|   `-- loader.js         Carga las vistas HTML
|-- views/
|   |-- mis-cuentas.html  Vista Mis cuentas
|   |-- estimacion.html   Vista Estimacion
|   |-- apv.html          Vista APV
|   |-- deposito-a-plazo.html Vista Deposito a plazo
|   `-- config.html       Vista Configuracion
|-- datos.json            Datos locales iniciales
|-- supabase.sql          Esquema y politicas de Supabase
|-- vercel.json           Cabeceras de seguridad para el despliegue
|-- SUPABASE.md           Guia detallada de configuracion de Supabase
|-- requirements.txt      Dependencias de Python
|-- .env.example          Variables de entorno de ejemplo
|-- api/
|   |-- config.py         Entrega la configuracion publica de Supabase
|   |-- folleto.py        Funcion de subida y analisis de PDF
|   `-- uf.py             Consulta la UF en mindicador.cl
`-- tests/
    |-- test_folletos.py Pruebas del analisis de folletos
    |-- test_app_static.py Pruebas de rutas estaticas seguras
    `-- test_api_uf.py   Pruebas de la API UF
```

## Que hace cada archivo

### Raiz del proyecto

| Archivo | Funcion |
|---|---|
| `app.py` | Servidor HTTP local en `127.0.0.1:8765`. Sirve `index.html`, carga `datos.json`, entrega configuracion de Supabase y expone los endpoints locales para guardar datos, consultar la UF y analizar PDFs. Solo acepta solicitudes desde `localhost` o `127.0.0.1`. |
| `folletos.py` | Usa `pypdf` para extraer texto de los primeros 6 paginas de un PDF. Reconoce nombre del fondo, serie, nivel de riesgo, rentabilidad anual, volatilidad y horizonte recomendado. Limita el archivo a 3 MB y marca como pendientes los datos que no pueda confirmar. |
| `index.html` | Entrada HTML para iniciar sesion; comparte navegacion, modales y estructura general. |
| `assets/app.css` | Estilos compartidos y reglas adaptables para pantallas pequeñas. |
| `assets/app.js` | Logica de la interfaz, autenticacion, simulaciones, persistencia y graficos. |
| `assets/loader.js` | Carga las vistas HTML y luego inicializa la aplicacion. |
| `views/` | Fragmentos HTML separados para Mis cuentas, Estimacion, APV, Deposito a plazo, Configuracion, Mi cuenta y Ayuda. Se insertan en la aplicacion de una sola pagina. |
| `datos.json` | Contiene el catalogo inicial y los valores predeterminados de la aplicacion. Es utilizado por el servidor local en el endpoint `GET /datos` y `POST /datos`. |
| `supabase.sql` | Crea la tabla `public.user_data`, activa RLS y define las politicas para que cada usuario autenticado pueda leer y modificar solo su propia fila. |
| `SUPABASE.md` | Describe paso a paso la creacion del proyecto Supabase, la configuracion de la base de datos, las variables y el despliegue en Vercel. |
| `requirements.txt` | Declara la dependencia de Python `pypdf>=7,<8`. |
| `.env.example` | Modelo para crear `.env` con `SUPABASE_URL` y `SUPABASE_ANON_KEY`. |
| `.gitignore` | Excluye `.env`, caches de Python y entornos virtuales. |
| `.vercelignore` | Excluye `.env` y `datos.json` del paquete publicado. |

### Carpeta `api/`

| Archivo | Funcion |
|---|---|
| `api/config.py` | Funcion compatible con Vercel que responde con la URL y la clave publica de Supabase. Nunca debe contener la clave `service_role`. |
| `api/folleto.py` | Recibe por POST un PDF codificado en Base64 y su nombre, valida el documento y devuelve los datos extraidos mediante `folletos.py`. |
| `api/uf.py` | Consulta UF y UTM en `mindicador.cl`, valida sus valores y devuelve HTTP 502 si ambas fuentes fallan; no presenta un valor de respaldo obsoleto como actual. |

La carpeta `api/` permite usar las mismas funciones como endpoints de Vercel. Una carga mas liviana tambien puede ejecutarse con `app.py`.

### Carpeta `tests/`

| Archivo | Funcion |
|---|---|
| `tests/test_folletos.py` | Prueba la extraccion de datos, la deteccion de datos faltantes, el rechazo de PDF invalidos o demasiado grandes y la deteccion de PDF escaneados. |
| `tests/test_app_static.py` | Comprueba que el servidor solo sirva archivos estaticos permitidos y rechace intentos de traversal. |
| `tests/test_api_uf.py` | Prueba la lectura de UF/UTM, la fuente alternativa y el rechazo de valores invalidos. |

## Cambios de esta version

- La interfaz conserva una sola sesion y navegacion, pero cada seccion tiene su propio fragmento HTML en `views/`; CSS, JavaScript y carga de vistas estan en `assets/`.
- APV muestra una tabla bajo el grafico con cada fecha proyectada, capital/aportes, saldo, ganancia, bonificacion estimada y ventana de abono. La estimacion del regimen A aplica 15% y un tope de 6 UTM por año al valor vigente; el abono se presenta como una ventana aproximada entre agosto y noviembre del año siguiente, no como una fecha garantizada. La regla oficial de Tesoreria establece el deposito a la institucion dentro de 15 dias desde que recibe la informacion del SII: [procedimiento oficial](https://www.spensiones.cl/portal/institucional/594/w3-article-6339.html).
- El simulador de deposito guarda los cambios al elegir moneda, monto, plazo o modalidad. CLP permite pago unico o renovacion con periodos compuestos; UF queda restringido a pago unico y conserva el resultado denominado en UF.
- En depositos a plazo UF se muestran el capital, el interes y el total tambien en CLP usando el ultimo valor UF recibido de la API. Las tasas del simulador siguen siendo referenciales.
- Mis cuentas solo muestra productos activados. La primera edicion guardada en Configuracion crea el saldo inicial; las siguientes ediciones y registros se guardan por fecha. Desde cada tarjeta se registran aportes, intereses y el saldo reportado por BancoEstado. Los valores se almacenan en CLP y se presentan tambien en UF con el valor de la API; la app no estima intereses ni rentabilidad. El grafico muestra todas las fechas guardadas con aportes e intereses acumulados y usa ejes independientes para ambas series.
- Estimacion excluye productos APV, que se muestran en su propia seccion. El PDF exportado incluye Mis cuentas y, cuando hay resultados, Estimacion; el archivo sugerido usa la fecha y "Cuentas".
- Supabase renueva automaticamente los tokens; la aplicacion tambien solicita una renovacion de sesion cada 25 minutos mientras la sesion esta activa y la pagina visible.
- La consulta de UF lee UF y UTM de mindicador.cl, valida formato, fecha y valores positivos, y usa una segunda fuente para UF. Si no hay una respuesta valida, informa HTTP 502 en vez de mostrar una UF fija desactualizada.
- El servidor local limita el numero de solicitudes simultaneas, el tiempo de cada conexion y el tamano de las solicitudes; solo escucha en `127.0.0.1`, limita el servicio de archivos a `assets/` y `views/`, rechaza traversal de rutas y agrega cabeceras de seguridad. `vercel.json` aplica cabeceras equivalentes al despliegue.
- Las tasas de depositos siguen siendo referenciales y fijas en el codigo; confirma la tasa y condiciones vigentes con BancoEstado antes de contratar.

## Requisitos

- Python 3.10 o superior.
- Conexión a Internet para cargar el cliente de Supabase desde el CDN y consultar la UF.
- Cuenta y proyecto Supabase solo si se requieren autenticacion y persistencia en la nube.

Instalar la dependencia:

```bash
python -m pip install -r requirements.txt
```

## Ejecutar localmente

1. Crear el archivo de entorno:

```bash
Copy-Item .env.example .env
```

2. Completar `.env` con las credenciales publicas del proyecto Supabase:

```text
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_ANON_KEY=tu-clave-publica
```

3. Iniciar la aplicacion:

```bash
python app.py
```

4. Abrir [http://127.0.0.1:8765](http://127.0.0.1:8765).

El servidor crea o abre una pestana del navegador automaticamente.

## Configuracion de Supabase

Ejecutar el contenido de `supabase.sql` en el SQL Editor del proyecto Supabase y agregar las URL permitidas para autenticacion.

Consulta [SUPABASE.md](./SUPABASE.md) para obtener las instrucciones completas. Las variables `SUPABASE_URL` y `SUPABASE_ANON_KEY` son publicas y pueden entregarse al navegador; no publiques nunca `service_role`.

## Endpoints

### Servidor local `app.py`

| Metodo | Ruta | Funcion |
|---|---|---|
| `GET` | `/` | Sirve `index.html`. |
| `GET` | `/assets/*`, `/views/*` | Sirve estilos, JavaScript y fragmentos HTML del proyecto, con validacion de ruta dentro del repositorio. |
| `GET` | `/api/config` | Devuelve la URL y clave publica de Supabase. |
| `GET` | `/datos` | Lee `datos.json`. |
| `POST` | `/datos` | Guarda el objeto recibido en `datos.json`. |
| `GET` | `/uf` o `/api/uf` | Consulta el valor actual de la UF y datos asociados disponibles. |
| `POST` | `/folleto` o `/api/folleto` | Analiza un PDF enviado como JSON con `{ "pdf": "<base64>", "nombre": "<archivo.pdf>" }`. |

Los endpoints locales solo responden a conexiones con host `localhost` o `127.0.0.1`; el servidor se enlaza exclusivamente a `127.0.0.1`.

### Funciones de Vercel

| Ruta | Funcion |
|---|---|
| `/api/config` | Configuracion publica de Supabase. |
| `/api/uf` | Indicador UF actual. |
| `/api/folleto` | Analisis de PDF. |

## Ejecutar las pruebas

Desde la raiz del proyecto:

```bash
python -m unittest discover -s tests -v
```

En Windows, si `python` no esta registrado, usar:

```bash
py -3 -m unittest discover -s tests -v
```

Las pruebas usan archivos PDF generados en memoria y no requieren Supabase ni servicios externos.

## Persistencia de datos

La aplicacion puede conservar datos en tres niveles:

1. `datos.json`: datos iniciales o almacenamiento local del servidor.
2. `localStorage`: cache del navegador.
3. Supabase: fuente principal para usuarios autenticados, usando `public.user_data` y RLS.

La tabla guarda un objeto JSON por usuario y evita que un usuario autenticado acceda a datos de otra cuenta.

## Despliegue en Vercel

Agregar estas variables en Project Settings > Environment Variables:

```text
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_ANON_KEY=tu-clave-publica
```

Despues, volver a desplegar el proyecto y autorizar el dominio final en la configuracion de Supabase.
