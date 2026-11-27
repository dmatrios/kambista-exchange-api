# Revisión de entrega

El 27 de noviembre de 2026 se comparó la implementación con el documento original «Kambista Fullstack!», entregado como `prueba -tecnica (1).md`. Las rutas, las fórmulas, los roles y los campos de respuesta coinciden con ese enunciado.

La prueba pide operar entre USD y PEN. Refresh tokens, paginación y logging estructurado aparecen como puntos extra opcionales.

## Requisitos

| Requisito | Implementación | Comprobación |
| --- | --- | --- |
| Registro | AuthService, registro web, bcrypt y correo único | Pruebas de autenticación y recorrido local con MongoDB |
| Login | JWT y cookie HttpOnly en Nuxt | Pruebas de autenticación, Playwright y sesión contra la API |
| Roles | El usuario consulta su historial e ignora userId. El admin puede consultar otra cuenta | Pruebas del servicio y HTTP, incluido userId con formato inválido para una cuenta normal |
| Cotización | Consulta inicial, sincronización cada 30 segundos y caché | Consulta al proveedor e integración local |
| Conversión | USD/PEN, Decimal.js, validación del monto y persistencia | Pruebas de cálculo, contrato HTTP y conversión local recuperada en historial |
| Historial | Rango inclusivo de Lima, array ordenado y filtro por permisos | Pruebas del servicio, contrato HTTP, calendario y búsqueda en Playwright |
| Detalle | Operación por ID con permisos y cotización guardada | Pruebas de acceso del servicio y navegación en Playwright |
| Administración | Búsqueda por nombre/correo, últimas 50 operaciones y avisos SSE | Pruebas de rol, publicación después de persistir, cierre al vencer el JWT e integración local con Nuxt y MongoDB |
| Cierre de sesión | Borrado de cookie y estado de Pinia | Playwright comprueba que la salida vuelve al login |
| Rutas protegidas | Middleware de Nuxt y guards de Nest | Playwright comprueba redirección sin sesión |

Playwright usa respuestas simuladas para repetir escenarios de forma estable. La integración local se comprobó por separado con la API, Nuxt y MongoDB.

## Stack y documentación

| Punto del enunciado | Entrega |
| --- | --- |
| Node.js, TypeScript y MongoDB | API NestJS con adaptadores Mongoose |
| Clean Architecture y DDD | Módulos de autenticación, usuarios, cotizaciones y operaciones. Puertos de repositorio, adaptadores de persistencia y cálculo de conversión aislado en dominio |
| Vue 3 o Nuxt | Aplicación Nuxt en su propio repositorio |
| Pruebas | Unitarias, contratos HTTP y recorridos de interfaz |
| Swagger | Entradas, parámetros y respuestas de autenticación y operaciones |
| Dos repositorios públicos | API y web publicadas con historial de commits descriptivos |
| Instrucciones de ejecución | README y .env.example en cada repositorio |

## Puntos extra senior

Estado de los ocho aspectos del enunciado original.

| Aspecto | Estado | Qué hay en el proyecto |
| --- | --- | --- |
| Rate limiting en auth | Implementado | Registro y login limitados a 5 solicitudes por minuto por IP con ThrottlerGuard. El límite cuenta todos los intentos |
| Refresh tokens | Pendiente | El JWT vence a los 15 minutos por defecto y se vuelve a iniciar sesión |
| Paginación en historial | Pendiente | El historial conserva el array original. El límite de 50 resultados de Actividad corresponde a otra consulta y no es paginación |
| Caché del tipo de cambio | Implementado | ExchangeRatesService conserva la última cotización en memoria y comprueba su vigencia antes de usarla |
| Logging estructurado | Pendiente | Hay mensajes de Nest para inicio y sincronización. Falta el registro estructurado de usuario, endpoint y duración |
| Manejo de errores robusto | Implementado | Errores de validación, credenciales, duplicados, permisos, operación inexistente y cotización ausente o vencida. La web muestra errores y permite reintentar |
| Tests E2E | Parcial | Playwright cubre login, conversión e historial con respuestas simuladas. Las pruebas HTTP cubren contratos. Falta automatizar el recorrido completo desde registro con MongoDB real |
| Decisiones documentadas | Implementado | README y arquitectura explican Decimal.js, redondeo, persistencia de tasas, vigencia de cotización, fechas de Lima y permisos |

El balance es de cuatro aspectos implementados, uno parcial y tres pendientes.

## Otros criterios con puntuación adicional

| Criterio | Evidencia para la revisión técnica |
| --- | --- |
| Arquitectura backend | Módulos por responsabilidad, inyección de dependencias, puertos de repositorio, adaptadores Mongoose y cálculo puro en dominio |
| Arquitectura frontend | Páginas, componentes, composables, Pinia y rutas servidoras de Nuxt con responsabilidades propias |
| Código limpio | Componentes compartidos para campos, calendario y comprobantes. Utilidades de cálculo y presentación. Lint, formato, tipos y pruebas en CI |
| Detalles de UI/UX | Estados de carga, error y vacío, validación de montos, calendario, foco del modal y vistas adaptadas a móvil. La revisión completa de teclado y contraste sigue pendiente |

La actividad administrativa en vivo, el detalle de operación y Docker son mejoras adicionales. Los avisos SSE se comprobaron también con Nuxt, la API y MongoDB reales.

## Mejoras incluidas

La aplicación tiene límite de solicitudes en autenticación, caché de cotización, control de vigencia, manejo de errores, Docker y comprobante de la operación. Ambos repositorios incluyen un workflow para instalar, revisar, probar y compilar.

Los refresh tokens, la paginación y el logging estructurado quedan como extras pendientes. El contrato actual de historial conserva el array solicitado.

Las pruebas de interfaz cubren login, conversión, comprobante e historial. Registro se comprobó en la integración local. Una prueba automatizada que recorra registro → login → conversión → historial con MongoDB real sigue siendo una mejora posible para el punto extra de E2E.

## Publicación

Los dos repositorios están publicados en la rama `main`.

- [API](https://github.com/dmatrios/kambista-exchange-api)
- [Web](https://github.com/dmatrios/kambista-exchange-web)

El 27 de noviembre de 2026 pasaron las comprobaciones de GitHub Actions desde una copia limpia de cada repositorio. La API completó instalación, lint, formato, pruebas y build. La web completó además tipos y las pruebas de Chromium.

## Para cerrar la entrega

- Completar la revisión final de las pantallas en móvil y escritorio, incluyendo teclado y contraste.
- Compartir los dos enlaces con la persona que solicitó la prueba, tras la revisión del candidato.

Los archivos de entorno y los resultados temporales de pruebas están excluidos de Git. El material personal permanece en una carpeta fuera de los repositorios.
