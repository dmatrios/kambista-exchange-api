# Kambista Exchange API

API para cambiar dólares y soles, guardar las operaciones y consultar su historial. Está construida con NestJS, TypeScript y MongoDB.

Este repositorio contiene el backend. La interfaz está en [kambista-exchange-web](https://github.com/dmatrios/kambista-exchange-web). Para probar la aplicación completa, primero inicia este backend y después la web.

## Qué necesitas

- Node.js 24.
- pnpm 11.5.1.
- Docker Desktop instalado y abierto, con el motor de contenedores Linux activo.
- Conexión a internet para instalar dependencias y consultar la cotización.

Puedes comprobar las herramientas desde una terminal.

```powershell
node --version
pnpm --version
docker compose version
```

Si tienes Corepack y necesitas activar la versión de pnpm del proyecto, ejecuta lo siguiente una vez.

```powershell
corepack enable
corepack prepare pnpm@11.5.1 --activate
```

## Descargar el código

```powershell
git clone https://github.com/dmatrios/kambista-exchange-api.git
cd kambista-exchange-api
```

Si ya tienes el repositorio descargado, abre una terminal en su carpeta. Los comandos siguientes se ejecutan **dentro de `kambista-exchange-api`**. Los ejemplos funcionan en PowerShell.

## Primera instalación

### 1. Crea el archivo de configuración

Copia el archivo de ejemplo. Si ya tienes un `.env` configurado, continúa en el paso 2.

```powershell
cp .env.example .env
```

Abre `.env` y cambia estos valores.

| Variable | Qué debes poner |
| --- | --- |
| `MONGO_ROOT_PASSWORD` | Una contraseña para el MongoDB de tu equipo |
| `MONGODB_URI` | La misma contraseña dentro de la dirección de conexión |
| `JWT_ACCESS_SECRET` | Un valor aleatorio de al menos 32 caracteres |

Para generar un valor aleatorio puedes ejecutar este comando. Úsalo una vez para la contraseña de MongoDB y otra para el secreto JWT.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Estas son las líneas que debes editar. Sustituye los textos entre `< >` por los valores que generaste, sin conservar esos signos.

```dotenv
MONGO_ROOT_PASSWORD=<clave_mongo>
MONGODB_URI=mongodb://devroot:<clave_mongo>@127.0.0.1:27017/kambista?authSource=admin
JWT_ACCESS_SECRET=<secreto_jwt>
```

Puedes conservar el resto de los valores de `.env.example` para la ejecución local. El archivo `.env` está excluido de Git.

### 2. Instala las dependencias

```powershell
pnpm install --frozen-lockfile
```

### 3. Inicia MongoDB y la API

Con Docker Desktop abierto, ejecuta lo siguiente en esa misma terminal.

```powershell
docker compose up -d --wait mongodb
pnpm start:dev
```

Espera a que MongoDB aparezca como `Healthy` y Nest termine de iniciar. **Deja esta terminal abierta** mientras uses la aplicación.

### 4. Comprueba que responde

Abre [http://localhost:3001/v1/health](http://localhost:3001/v1/health). Debes recibir esta respuesta.

```json
{"status":"ok"}
```

También puedes abrir [Swagger](http://localhost:3001/docs) para consultar los endpoints.

Con la API funcionando, abre otra terminal y sigue el README de `kambista-exchange-web` para iniciar la interfaz.

## Las siguientes veces

Con el `.env` y las dependencias ya preparados, basta con abrir Docker Desktop y ejecutar estos dos comandos dentro de este repositorio.

```powershell
docker compose up -d --wait mongodb
pnpm start:dev
```

## Crear una cuenta administradora local

El registro de la web crea cuentas con rol `user`. Para probar la administración, prepara una cuenta desde este repositorio.

1. Abre `.env` y completa `LOCAL_ADMIN_EMAIL` y `LOCAL_ADMIN_PASSWORD`. Puedes usar `admin@kambista.local` como correo. La contraseña debe tener al menos 12 caracteres.
2. Con MongoDB activo, abre otra terminal dentro de `kambista-exchange-api`.
3. Ejecuta el siguiente comando.

```powershell
pnpm admin:local
```

Cuando termine, inicia sesión en la web con **el correo y la contraseña que pusiste en tu `.env`**.

El comando crea la cuenta una sola vez. Si vuelves a ejecutarlo, conserva su contraseña original. Si ese correo pertenece a un usuario normal, te pedirá usar otro correo. Está destinado al entorno local y rechaza `NODE_ENV=production`.

| Rol | Qué puede hacer |
| --- | --- |
| `user` | Confirmar cambios y consultar sus propias operaciones |
| `admin` | Además, buscar personas por nombre o correo, consultar sus operaciones y ver la actividad en vivo |

La API comprueba los permisos de cada consulta. La vista de actividad reúne las últimas 50 operaciones confirmadas de todas las cuentas.

## Detener el backend

1. En la terminal de Nest pulsa **Ctrl+C**.
2. Después detén MongoDB.

```powershell
docker compose stop mongodb
```

Los datos se conservan en el volumen local para el siguiente arranque.

## Alternativa — API y MongoDB dentro de Docker

Con el `.env` preparado, puedes ejecutar ambos servicios en contenedores.

```powershell
docker compose up -d --build --wait
docker compose ps
```

La API sigue disponible en el puerto 3001. La primera compilación puede tardar mientras descarga las imágenes y las dependencias. Espera a que los servicios estén saludables antes de abrir la web.

Este modo y `pnpm start:dev` usan el mismo puerto. Si estabas ejecutando Nest en la terminal, detén ese proceso antes de iniciar el contenedor de la API.

Para detener los contenedores ejecuta lo siguiente.

```powershell
docker compose stop
```

Para volver del modo Docker al desarrollo con Node, ejecuta `docker compose stop api` y después `pnpm start:dev`.

## Configuración de referencia

| Variable | Valor de ejemplo o función |
| --- | --- |
| `MONGO_ROOT_USERNAME` | `devroot` |
| `MONGO_ROOT_PASSWORD` | Contraseña que elegiste para MongoDB |
| `MONGO_DATABASE` | `kambista` |
| `MONGODB_URI` | Conexión a MongoDB desde el proceso de Node |
| `PORT` | `3001` |
| `CORS_ORIGIN` | `http://localhost:3000` |
| `JWT_ACCESS_SECRET` | Secreto de firma del entorno |
| `JWT_ACCESS_TTL_SECONDS` | `900` segundos |
| `JWT_REFRESH_TTL_SECONDS` | `604800` segundos; duración absoluta de la sesión |
| `SUNAT_URL` | Endpoint definido en `.env.example` |
| `EXCHANGE_RATE_MAX_AGE_MS` | `90000` milisegundos |
| `LOCAL_ADMIN_EMAIL` | Correo de la cuenta de prueba administradora |
| `LOCAL_ADMIN_PASSWORD` | Contraseña usada al crear esa cuenta |

## Si algo falla al iniciar

| Lo que ves | Qué revisar |
| --- | --- |
| Docker no responde | Abre Docker Desktop y espera a que el motor esté listo |
| MongoDB rechaza la conexión | Revisa que esté activo y que la contraseña coincida en `MONGO_ROOT_PASSWORD` y `MONGODB_URI` |
| Cambiaste la contraseña y MongoDB sigue rechazándola | El volumen conserva las credenciales con las que se creó. Usa esas credenciales o actualízalas en MongoDB |
| La API pide `MONGODB_URI` o `JWT_ACCESS_SECRET` | Comprueba que `.env` esté en la raíz de este repositorio y tenga valores completos |
| El puerto 3001 está ocupado | Comprueba si ya tienes la API abierta en otra terminal o en Docker |
| La web muestra cotización no disponible | Revisa el acceso al proveedor y los logs de Nest. La API consulta al iniciar y cada 30 segundos |

Para ver los mensajes de los servicios en Docker usa `docker compose logs --tail=100 api mongodb`.

## Pruebas y compilación

```powershell
pnpm run lint
pnpm run format:check
pnpm test --runInBand
pnpm run test:e2e --runInBand
pnpm run build
```

Las pruebas unitarias cubren autenticación, cálculos, permisos y eventos. Las pruebas HTTP comprueban salud, validaciones, permisos del historial y los contratos de respuesta. Usan repositorios controlados y no necesitan MongoDB.

### Integración con MongoDB

Con MongoDB activo, ejecuta este comando desde PowerShell. Carga la conexión de tu `.env` sin mostrarla en pantalla.

```powershell
pnpm run test:integration:local
```

En CI o con otra instancia de pruebas, configura `MONGODB_TEST_URI` y ejecuta `pnpm run test:integration`. La suite crea una base `kambista_test_<id>` y la elimina al terminar. Comprueba registro → login → conversión → historial, permisos, paginación, renovación concurrente, reutilización de tokens, cierre de sesión y logs. Usa MongoDB y los adaptadores reales; solo sustituye el proveedor SUNAT por una cotización fija para que el resultado sea reproducible y no dependa de internet.

GitHub Actions ejecuta estas pruebas con un servicio MongoDB, además de lint, formato y compilación. El recorrido de navegador con ambos repositorios se explica en el [README del frontend](https://github.com/dmatrios/kambista-exchange-web#pruebas-y-compilación).

## Alcance y documentación

Se admiten USD y PEN. USD a PEN multiplica por venta y PEN a USD divide entre compra. El cálculo usa Decimal.js, se redondea a dos decimales y se guarda con Decimal128. Cada operación conserva la tasa que se usó para calcularla.

El acceso dura 15 minutos y se renueva mediante tokens rotativos durante una sesión de hasta 7 días. El cierre de sesión revoca el acceso. El historial admite `page` y `limit`; la web consulta páginas de 20 operaciones. Sin esos parámetros, la API conserva el array del contrato inicial. Los logs HTTP son JSON e incluyen identificador de petición, usuario, endpoint, estado y duración; excluyen credenciales, cuerpos y valores de consulta.

Los avisos en vivo funcionan en una instancia de la API; un despliegue con varias instancias requiere compartir esos eventos y el almacenamiento del limitador de autenticación.

- [Rutas y respuestas](docs/api.md)
- [Arquitectura y modelo de datos](docs/arquitectura.md)
- [Renovación y revocación de sesiones](docs/sesiones.md)
- [Guía de contribución](CONTRIBUTING.md)
- [Alcance, requisitos y limitaciones](docs/entrega.md)
