# Revisión de entrega

La implementación se basa en los requisitos compartidos en el contexto del proyecto. Falta cotejarla con el archivo original de Kambista antes de cerrar la entrega.

## Requisitos

| Requisito | Implementación | Comprobación |
| --- | --- | --- |
| Registro | AuthService, registro web, bcrypt y correo único | Pruebas de autenticación y recorrido local con MongoDB |
| Login | JWT y cookie HttpOnly en Nuxt | Pruebas de autenticación, Playwright y sesión contra la API |
| Roles | El usuario consulta su historial. El admin puede enviar otro userId | Pruebas de TransactionsService y filtro de administrador en Playwright |
| Cotización | Consulta inicial, sincronización cada 30 segundos y caché | Consulta al proveedor e integración local |
| Conversión | USD/PEN, Decimal.js, validación del monto y persistencia | Pruebas de cálculo y conversión local recuperada en historial |
| Historial | Rango inclusivo de Lima, array ordenado y filtro por permisos | Pruebas del servicio, calendario y búsqueda en Playwright |
| Detalle | Operación por ID con permisos y cotización guardada | Pruebas de acceso del servicio y navegación en Playwright |
| Administración | Búsqueda por nombre/correo, últimas 50 operaciones y avisos SSE | Pruebas de rol, publicación después de persistir, cierre al vencer el JWT e integración local con Nuxt y MongoDB |
| Cierre de sesión | Borrado de cookie y estado de Pinia | Playwright comprueba que la salida vuelve al login |
| Rutas protegidas | Middleware de Nuxt y guards de Nest | Playwright comprueba redirección sin sesión |

Playwright usa respuestas simuladas para repetir escenarios de forma estable. La integración local se comprobó por separado con la API, Nuxt y MongoDB.

## Mejoras incluidas

La aplicación tiene límite de solicitudes en autenticación, caché de cotización, control de vigencia, manejo de errores, Docker y comprobante de la operación. Ambos repositorios incluyen un workflow para instalar, revisar, probar y compilar.

Los refresh tokens, la paginación y el logging estructurado quedan pendientes. El contrato actual de historial devuelve un array.

## Para cerrar la entrega

- Comparar endpoints, roles y criterios de aceptación con el enunciado original.
- Revisar las pantallas con el evaluador y completar la revisión visual de tamaños y contraste.
- Crear los dos repositorios remotos, revisar los archivos de entrega y publicar los commits con autorización.
- Comprobar la primera ejecución de los workflows en GitHub.

Los archivos de entorno y los resultados temporales de pruebas están excluidos de Git. El material personal permanece en una carpeta fuera de los repositorios.
