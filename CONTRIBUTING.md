# Contribuir

Instala las dependencias con pnpm y trabaja dentro del módulo que corresponda al cambio. Las reglas de conversión están en `transactions/domain` y los repositorios de MongoDB en `infrastructure`.

Los importes se calculan con Decimal.js. Cuando cambies una fórmula, un límite o un permiso, cubre ese comportamiento con una prueba. El registro siempre crea usuarios normales y el historial aplica el usuario del JWT.

Antes de entregar un cambio ejecuta lint, formato, pruebas y build. Los comandos están en el README. Mantén las credenciales en `.env` y actualiza `docs/api.md` si cambia una petición o una respuesta.
