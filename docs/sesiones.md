# Sesiones

El login devuelve `access_token`, `refresh_token`, `refresh_expires_at` y `usuario`. El JWT dura 15 minutos por defecto; la sesión tiene un vencimiento absoluto de 7 días. Ambos plazos se configuran mediante variables de entorno.

## Renovación y cierre

`POST /v1/auth/refresh` recibe `{ "refresh_token": "..." }` y devuelve el mismo formato del login. Cada renovación entrega un nuevo refresh token. `POST /v1/auth/logout` recibe ese mismo cuerpo y revoca la sesión; responde `204`.

Los JWT incluyen el identificador de sesión. Cada petición protegida comprueba que la sesión siga activa y consulta el rol actual de la cuenta. Cerrar sesión invalida también los JWT que aún no han vencido. Eliminar una cuenta o quitarle el rol de administrador se refleja en la siguiente petición.

## Rotación y concurrencia

MongoDB conserva un identificador aleatorio de sesión, el usuario, un contador de generación, las fechas de rotación y vencimiento y la fecha de revocación. No almacena tokens utilizables. El refresh token combina el identificador, la generación y una firma HMAC-SHA256; la firma usa un prefijo distinto al de los JWT y se compara en tiempo constante.

La rotación incrementa el contador mediante una actualización atómica condicionada a la generación anterior. Para admitir solicitudes simultáneas desde distintas pestañas, el token inmediatamente anterior puede recuperar el mismo sucesor durante 5 segundos. No produce una segunda rotación. Fuera de esa ventana, reutilizar un token firmado de una generación anterior revoca la sesión. Un token con firma inválida se rechaza sin modificar sesiones ajenas.

Esta ventana admite deliberadamente una reutilización breve del token anterior. Evita que dos solicitudes legítimas se invaliden entre sí, a cambio de retrasar hasta 5 segundos la detección de esa reutilización concreta.

Un índice TTL elimina sesiones vencidas. La autorización comprueba la fecha explícitamente, porque la limpieza de MongoDB no ocurre de forma inmediata. La renovación no amplía el vencimiento absoluto.

## Cliente web

Nuxt guarda ambos tokens en cookies `HttpOnly`, `SameSite=Lax` y `Secure` en producción. El navegador recibe únicamente los datos públicos del usuario. Ante un `401`, Nuxt intenta renovar y repite una sola vez la petición rechazada. Cuando ya no existe cookie de acceso, intenta renovar antes de consultar la API.

Durante el renderizado del servidor, las cookies renovadas se propagan a la respuesta del navegador. El canal SSE comprueba la sesión al abrirse; al vencer el JWT, se cierra y el navegador reconecta con la sesión renovada. Una conexión SSE ya abierta conserva su plazo original; las peticiones posteriores comprueban la revocación.

## Límites de despliegue

La persistencia de sesiones permite compartirlas entre instancias. Todas deben usar el mismo secreto y reloj sincronizado. Cambiar `JWT_ACCESS_SECRET` invalida las sesiones existentes. El limitador de autenticación y los avisos SSE usan memoria del proceso; varias instancias requieren almacenamiento y mensajería compartidos para esas dos funciones.
