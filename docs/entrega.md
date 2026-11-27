# Alcance de la implementación

La solución implementa el flujo de autenticación, cambio USD/PEN e historial del reto Kambista Fullstack!. Este documento relaciona los requisitos con el código y las comprobaciones disponibles.

## Requisitos funcionales

| Requisito | Implementación | Comprobación |
| --- | --- | --- |
| Registro | Hash de contraseña con bcrypt, correo único y rol user asignado en el servidor | Pruebas de autenticación e integración local con MongoDB |
| Login | JWT con expiración y cookie HttpOnly en la web | Pruebas de autenticación y recorrido de interfaz |
| Roles | El usuario consulta su historial e ignora userId. El administrador puede consultar otra cuenta | Pruebas del servicio y del contrato HTTP |
| Cotización | Consulta inicial a SUNAT, sincronización cada 30 segundos, persistencia y caché | Integración local con el proveedor y MongoDB |
| Conversión | Cálculo en el servidor con Decimal.js y persistencia de la tasa aplicada | Pruebas de cálculo, contrato HTTP e integración local |
| Historial | Array de operaciones ordenado por fecha, rango inclusivo de Lima y filtro por permisos | Pruebas del servicio, contrato HTTP y búsqueda en la interfaz |
| Cierre de sesión | Borrado de cookie y estado de sesión | Prueba de navegación de vuelta al login |
| Rutas protegidas | Middleware de Nuxt y guards JWT en Nest | Prueba de redirección sin sesión y comprobaciones de permisos en la API |

Las peticiones y respuestas están descritas en [API](api.md) y en Swagger, disponible en `/docs` al iniciar el backend.

## Arquitectura

| Área | Organización |
| --- | --- |
| Backend | Módulos de autenticación, usuarios, cotizaciones y operaciones. Inyección de dependencias y puertos para los repositorios |
| Dominio | Cálculo de conversión aislado en `transactions/domain` |
| Persistencia | Adaptadores Mongoose y almacenamiento de importes con Decimal128 |
| Frontend | Páginas, componentes reutilizables, composables, Pinia y rutas servidoras de Nuxt |
| Sesión web | JWT en cookie HttpOnly. Nuxt añade el Bearer token al comunicarse con la API |
| Automatización | Instalación, lint, formato, pruebas y build en GitHub Actions. El frontend incluye comprobación de tipos y Chromium |

Las decisiones sobre redondeo, vigencia de cotización, fechas y persistencia se describen en [Arquitectura](arquitectura.md).

## Aspectos adicionales del enunciado

| Aspecto | Estado | Implementación y alcance |
| --- | --- | --- |
| Rate limiting en auth | Implementado | Registro y login limitados a 5 solicitudes por minuto por IP con ThrottlerGuard. El límite cuenta todos los intentos |
| Refresh tokens | Pendiente | El JWT vence a los 15 minutos por defecto. La sesión se recupera iniciando sesión de nuevo |
| Paginación en historial | Pendiente | El endpoint de historial conserva el array solicitado. La consulta administrativa de las últimas 50 operaciones tiene un límite fijo |
| Caché del tipo de cambio | Implementado | ExchangeRatesService mantiene la última cotización en memoria y comprueba su vigencia |
| Logging estructurado | Pendiente | Se registran mensajes de Nest para inicio y sincronización. Queda pendiente incorporar usuario, endpoint y duración a un formato estructurado |
| Manejo de errores | Implementado | Respuestas específicas para validación, credenciales, duplicados, permisos, operación inexistente y cotización ausente o vencida |
| Tests E2E | Parcial | Playwright cubre login, conversión e historial con respuestas simuladas. Las pruebas HTTP validan contratos y permisos. El recorrido automatizado completo con MongoDB real queda pendiente |
| Decisiones documentadas | Implementado | README y documentación de arquitectura explican aritmética decimal, redondeo, tasas guardadas, vigencia, fechas de Lima y permisos |

## Funcionalidades adicionales

- Detalle de operación con importes, tasa aplicada, fecha y número de operación.
- Búsqueda administrativa de personas por nombre o correo.
- Vista administrativa con las últimas 50 operaciones y avisos SSE después de su persistencia.
- Calendario con selección de mes y año, filtros por fechas y restauración del rango inicial.
- Comprobante de confirmación con manejo de foco y presentación adaptada a móvil.
- Dockerfile por aplicación y Compose para la API y MongoDB.

Los avisos SSE funcionan dentro de una instancia de la API. Un despliegue con varias instancias requiere un mecanismo compartido de eventos.

## Verificación

| Nivel | Alcance |
| --- | --- |
| Pruebas unitarias | Autenticación, conversión, permisos, publicación de eventos y cierre del canal al vencer el JWT |
| Pruebas HTTP | Salud, validaciones, campos de respuesta, formato del historial y definición OpenAPI. Utilizan repositorios controlados |
| Pruebas de navegador | Formularios, conversión, comprobante, calendario, historial y administración. Utilizan respuestas simuladas |
| Integración local | Registro, login, conversión e historial con MongoDB. También se comprobó el aviso SSE a través de Nuxt y la consulta administrativa con el usuario de la operación |

La inspección completa de contraste y navegación por teclado está pendiente. La cobertura automatizada de tamaños de pantalla está detallada en la [documentación del frontend](https://github.com/dmatrios/kambista-exchange-web/blob/main/docs/diseno.md).

## Repositorios

- [Backend](https://github.com/dmatrios/kambista-exchange-api)
- [Frontend](https://github.com/dmatrios/kambista-exchange-web)

Cada repositorio incluye instrucciones de instalación, variables de entorno y comandos de pruebas en su README.
