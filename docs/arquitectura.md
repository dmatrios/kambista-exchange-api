# Arquitectura

## Alcance

API REST para registro e inicio de sesión, consulta de cotización USD/PEN, conversión e historial de operaciones. Está implementada como un monolito modular NestJS. MongoDB almacena usuarios, cotizaciones y operaciones.

## Módulos

- `auth`: registro, inicio de sesión, emisión de JWT y estrategia de autenticación.
- `users`: acceso a usuarios mediante un puerto de aplicación y un adaptador Mongoose.
- `exchange-rates`: lectura de cotizaciones, sincronización programada y adaptador HTTP de SUNAT.
- `transactions`: validación y cálculo de conversiones, almacenamiento e historial.
- `health`: comprobación HTTP de disponibilidad de la API.

Los módulos de aplicación usan puertos para los repositorios. Los adaptadores Mongoose viven en `infrastructure`; el cálculo monetario puro está en `transactions/domain`.

## Cotización y conversión

La API solicita una cotización a `SUNAT_URL` durante el inicio y luego cada 30 segundos. Las consultas concurrentes de sincronización se agrupan, se valida la respuesta antes de guardarla y los errores de sincronización no detienen el proceso. La tasa solo puede usarse durante `EXCHANGE_RATE_MAX_AGE_MS` desde su obtención; el valor predeterminado es 90 segundos.

- USD → PEN: `monto × venta`.
- PEN → USD: `monto ÷ compra`.
- Se usa `decimal.js` para el cálculo y `Decimal128` en MongoDB.
- El resultado se redondea a dos decimales con `ROUND_HALF_UP`.
- Cada operación guarda la tasa aplicada, compra, venta, fuente, fecha de la cotización y fecha de operación para conservar el resultado aunque cambie la cotización.

Las fórmulas corresponden al enunciado. El redondeo ROUND_HALF_UP mantiene el mismo criterio en el cálculo del servidor y en la estimación de la web.

## Fechas e historial

Las operaciones se guardan en UTC. Los parámetros de historial son días calendario de Lima (UTC−05:00), ambos inclusivos. La consulta se convierte a un rango UTC semiabierto y devuelve las operaciones ordenadas de más recientes a más antiguas. Hay un índice compuesto por usuario y fecha.

## Seguridad y configuración

- `ValidationPipe` rechaza campos desconocidos y valida los datos antes de llamar al servicio.
- Las contraseñas se almacenan con bcrypt (coste 12); el hash se excluye de consultas y respuestas públicas.
- El registro siempre asigna el rol `user`; las credenciales inválidas producen el mismo mensaje.
- JWT HS256 tiene emisor y audiencia definidos, con duración configurable (15 minutos por defecto).
- El login crea una sesión persistida. La renovación rota el token con una actualización atómica y el logout revoca la sesión. El rol y la vigencia se comprueban en cada petición. La decisión y la ventana de concurrencia se explican en [Sesiones](sesiones.md).
- Registro e inicio de sesión tienen límite de 5 solicitudes por minuto.
- Helmet, CORS configurable, validación de variables de entorno y guards JWT protegen la API.
- El historial restringe usuarios a sus operaciones; un admin puede indicar otro `userId`.
- Las credenciales de desarrollo se proporcionan como ejemplo. No usar esos valores en otros entornos.

## Recorrido de una operación

```mermaid
flowchart LR
  Navegador --> Nuxt[Nuxt /api]
  Nuxt --> Nest[API NestJS]
  Nest --> Mongo[(MongoDB)]
  Proveedor[Proveedor SUNAT] --> Nest
```

El navegador envía el monto y las monedas. Nuxt añade el JWT desde la cookie. Nest valida la sesión, calcula el resultado y guarda una operación con la tasa utilizada. La web recibe ese registro y lo presenta en el comprobante.

## Actividad en vivo

El administrador dispone de una vista con las últimas 50 operaciones y un buscador de personas por nombre o correo. La consulta enlaza cada operación con su cuenta y proyecta únicamente ID, nombre y correo.

Al confirmar una conversión, el servicio avisa a los clientes SSE después de persistirla. El evento lleva el ID de la operación y el cliente vuelve a consultar la lista. Al reconectar, la vista recupera una lista actualizada. Los avisos usan memoria del proceso. Para desplegar varias instancias de la API se necesita compartir los eventos mediante un servicio de mensajería.

La API comprueba JWT y rol antes de abrir el canal y cierra la conexión cuando vence el token.

## Colecciones

| Colección | Contenido e índices |
| --- | --- |
| users | Nombre, correo único, hash de contraseña y rol |
| sessions | Usuario, generación de renovación, vencimiento y revocación. Índice TTL por vencimiento; sin tokens utilizables |
| exchangerates | Compra, venta, fuente, fecha y momento de obtención |
| transactions | Usuario, cotización, importes, tasa y fecha. Índice por usuario y fecha |

Las relaciones usan ObjectId. Los importes se guardan como Decimal128. Cada operación incluye una copia de los datos de la cotización para que el historial pueda mostrar el cálculo original.

## Paginación y observabilidad

La web solicita páginas de 20 operaciones. La API acepta de 1 a 100 por página y usa una agregación con `$facet` para devolver los registros y el total en la misma lectura. El orden combina fecha e ID para resolver empates. La paginación por desplazamiento permite ir a una página concreta; con nuevas operaciones concurrentes, las posiciones pueden cambiar entre consultas. Para volúmenes grandes o navegación estable durante escrituras continuas, conviene sustituirla por cursores. Sin parámetros de paginación se conserva el array del contrato inicial.

El proceso emite JSON. Un middleware HTTP registra `requestId`, método, ruta, usuario, código de respuesta y duración, también en rechazos de guards y validación. `X-Request-Id` permite relacionar una respuesta con su log. No se registran cuerpos, cookies, cabeceras de autorización ni valores de consulta. Las rutas se registran con sus parámetros normalizados para evitar incluir datos enviados en la URL. Los canales SSE registran su duración al cerrarse.
