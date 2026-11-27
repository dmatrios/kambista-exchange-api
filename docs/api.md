# API

Base local: `http://localhost:3001/v1`. Swagger UI: `http://localhost:3001/docs`.

Los ejemplos usan la base anterior. Las respuestas de negocio requieren un JWT válido.

## Registro

`POST /auth/register` — público; máximo 5 solicitudes por minuto.

```json
{"nombre":"Juan Pérez","email":"juan@example.com","password":"contraseña123"}
```

Normaliza el correo, rechaza duplicados, guarda la contraseña con bcrypt y asigna `rol: "user"`. El rol no se toma del cuerpo de la petición.

## Inicio de sesión

`POST /auth/login` — público; máximo 5 solicitudes por minuto.

```json
{"email":"juan@example.com","password":"contraseña123"}
```

Respuesta `200`:

```json
{
  "access_token":"<jwt>",
  "refresh_token":"<token_rotativo>",
  "refresh_expires_at":"2026-12-04T15:00:00.000Z",
  "usuario":{"id":"<id>","nombre":"Juan Pérez","email":"juan@example.com","rol":"user"}
}
```

El token expira en 15 minutos por defecto; se configura con `JWT_ACCESS_TTL_SECONDS`. Credenciales inválidas responden con el mismo mensaje.

## Renovación y cierre de sesión

`POST /auth/refresh` recibe `{"refresh_token":"<token_rotativo>"}` y devuelve `200` con el mismo formato que el login y un nuevo refresh token. Admite 30 solicitudes por minuto por IP.

`POST /auth/logout` recibe el mismo cuerpo y revoca la sesión; responde `204`. Las peticiones con JWT de esa sesión pasan a responder `401`, aunque el JWT no haya vencido. Estos dos endpoints se autentican mediante el refresh token, sin exigir un JWT vigente.

La duración absoluta de sesión se configura con `JWT_REFRESH_TTL_SECONDS` y es de 7 días por defecto. Consulta [Sesiones](sesiones.md) para la rotación, detección de reutilización y concurrencia.

## Sesión actual

`GET /auth/session` — requiere JWT. Devuelve el rol del usuario autenticado (`role`) para restaurar la interfaz al recargar. La API comprueba por separado los permisos de cada consulta de historial.

## Cotización vigente

`GET /exchange-rates/latest` — requiere `Authorization: Bearer <jwt>`.

Devuelve la cotización más reciente y vigente, incluyendo compra, venta, origen, moneda, fecha de la fuente y fecha de obtención. Si no existe una tasa válida o supera la antigüedad configurada, responde `503`.

## Crear conversión

`POST /transactions` — requiere JWT.

```json
{"monedaOrigen":"USD","monedaDestino":"PEN","monto":100}
```

Las monedas deben ser USD y PEN, y deben ser distintas. El monto debe ser positivo, tener como máximo dos decimales y no superar `9,999,999.99`.

```text
USD → PEN: monto × venta
PEN → USD: monto ÷ compra
```

El importe final se calcula en el servidor usando aritmética decimal y se redondea a dos decimales (`ROUND_HALF_UP`). Respuesta `201`:

```json
{
  "id":"<id>",
  "monedaOrigen":"USD",
  "monedaDestino":"PEN",
  "monto":100,
  "montoCambiado":373.9,
  "tipoCambio":3.739,
  "fecha":"2026-11-26T15:00:00.000Z"
}
```

## Historial

`GET /transactions/history?startDate=2026-11-01&endDate=2026-11-26` — requiere JWT.

Las dos fechas son obligatorias y usan formato `YYYY-MM-DD`. Se interpretan como días calendario de Lima, con inicio y fin inclusivos. Se devuelve un array ordenado de más reciente a más antiguo.

Un usuario normal consulta su historial. Si envía `userId`, se ignora su contenido, incluso cuando la cadena tiene un formato distinto al de MongoDB. Un admin puede proporcionar el ID válido de otra cuenta. Si lo omite, consulta su propio historial.

### Paginación

Añadir `page` o `limit` activa la respuesta paginada. `page` empieza en 1; `limit` admite de 1 a 100 y su valor predeterminado es 20. Se ordena por fecha descendente y, en caso de empate, por ID descendente. Un rango sin resultados devuelve `items: []`, `total: 0` y `pages: 0`. Una página posterior a la última devuelve una lista vacía sin cambiar el total.

```text
GET /transactions/history?startDate=2026-11-01&endDate=2026-11-27&page=1&limit=20
```

```json
{"items":[],"total":0,"page":1,"limit":20,"pages":0}
```

Sin ambos parámetros se mantiene el array del contrato inicial. Los clientes nuevos deben usar paginación para limitar el tamaño de la respuesta. La web la usa en todas las consultas de historial.

## Detalle de operación

`GET /transactions/:id` requiere JWT y un ID de MongoDB válido. Devuelve los mismos datos del historial junto con `compra`, `venta`, `origenTipoCambio` y `fechaTipoCambio`. Estas tasas corresponden al momento de confirmar el cambio.

El usuario puede consultar sus operaciones y el administrador puede consultar cualquiera. Un ID inexistente o perteneciente a otra cuenta sin permiso responde `404`. Un ID mal formado responde `400`.

## Actividad administrativa

Estas rutas requieren JWT con rol `admin`. Una cuenta normal recibe `403`.

- `GET /admin/users?search=María` busca por nombre o correo. Acepta entre 2 y 80 caracteres y devuelve hasta 10 coincidencias con ID, nombre y correo.
- `GET /admin/transactions` devuelve las últimas 50 operaciones confirmadas de todas las cuentas, con los datos de su usuario. El filtro opcional `userId` limita la consulta a una persona.
- `GET /admin/transactions/events` abre un canal SSE. Envía `ready` al conectar, `transaction` tras guardar una operación y `heartbeat` cada 15 segundos. La conexión termina al vencer el JWT.

El historial `/transactions/history` conserva sus permisos y su comportamiento anterior. Para un admin sin `userId`, devuelve su propio historial.

## Salud HTTP

`GET /health` — público. Responde `200` cuando el proceso HTTP atiende solicitudes.

## Errores

La validación de DTOs responde `400`, credenciales no válidas `401`, correo duplicado `409`, exceso de solicitudes `429` y falta de cotización vigente `503`. Los clientes deben usar el código HTTP para decidir cómo manejar el error.
