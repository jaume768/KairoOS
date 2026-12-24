# Kairo OS

Panel privado de Kazairo. Ver [FASES.md](FASES.md) para el estado, la conexión de cuentas y los pasos pendientes, y [docs/](docs/README.md) para las decisiones de negocio de la tienda.

## Estructura

Next.js y TypeScript reúnen interfaz y API en un servicio. PostgreSQL almacena sesiones, ajustes, importaciones y actividad. El proceso de sincronización se inicia en `instrumentation.ts`. Esta primera versión no necesita Redis, NestJS ni un servicio de colas. La aplicación solo consulta Shopify y no modifica productos ni pedidos. Los secretos de proveedores se cifran con AES-256-GCM. La contraseña se verifica con scrypt.

## Meta Ads

En [Ajustes de Meta](https://admin.kazairo.com/#meta), introduce un token de usuario del sistema con acceso a Kazairo ads y permiso `ads_read`. La conexión comprueba el identificador de cuenta antes de guardar el token cifrado. Nunca incluyas tokens en capturas, archivos del repositorio o mensajes.

Las métricas se consultan solas cada 15 minutos y el gasto diario se descuenta del resultado. **Actualizar métricas** fuerza la consulta. El panel conserva el último resumen y la hora de consulta. Si Meta no devuelve filas, el gasto queda sin determinar. La integración no modifica campañas. **Desconectar** borra la conexión local. Para revocar el token, utiliza también Meta Business.

## Desarrollo y despliegue

Con Node 22 y Docker Compose v2.31 o posterior, ejecutar desde el proyecto:

```bash
npm ci
npm test
./deploy.sh
docker compose ps
```

El panel local está en http://localhost:3210. El primer arranque genera `.env` y `private/acceso.txt` si no existen. En un entorno vacío hay que conectar Shopify desde Ajustes. Los datos iniciales de Kazairo pertenecen al volumen PostgreSQL de cada entorno. No se incluyen en el repositorio. Local y producción tienen claves y datos independientes.

Para actualizar el servidor existente, tras validar los cambios en local:

```bash
KAIRO_KEY="$HOME/.ssh/jaumeleveling_servidor" KAIRO_SSH=root@78.47.105.72 ./release.sh
```

Este proceso transfiere el compilado de Linux x86_64, la configuración y el esquema. Reutiliza el archivo de entorno de producción y el volumen. No copia los secretos locales ni los datos del panel local. No usar `docker compose down -v` salvo que se quiera borrar la base.

En producción usar `docker compose -f compose.yaml -f compose.prod.yaml` desde `/srv/kairo-os`. La aplicación no publica puertos en el host. Está unida a la red del proxy existente como `kairo-kazairo`. La base usa la red privada del proyecto y se identifica por el nombre completo del contenedor para no coincidir con otros servicios. La configuración del dominio se añadió en el servidor a `/srv/jaume-leveling/deploy/Caddyfile`. Se conservó una copia de la configuración anterior en el directorio privado del despliegue. Mantener el bloque de `Caddyfile.kazairo` si se sustituye el Caddyfile de JaumeLeveling.

## Operación

- Las sesiones duran ocho horas. Para verificar localmente la interfaz con Playwright para Python, ejecutar `python tests/smoke.py` sobre el entorno inicial. Requiere la carga de Kazairo, la contraseña inicial y no haber activado aún el doble factor.
- En el servidor se ejecuta `backup.sh` a las 03:17 del reloj del servidor mediante `/etc/cron.d/kairo-os`. Guarda unas dos semanas de copias PostgreSQL en `/srv/kairo-os/backups` y comprueba su índice. No sustituye una copia externa. Conservar también una copia protegida y separada de `.env`. Sin MASTER_KEY no se pueden recuperar las credenciales guardadas.
- Para ensayar una restauración, crear una base vacía independiente y usar `pg_restore --no-owner --no-acl` con el archivo elegido. Comprobar los registros de kv y events. No conectar el ensayo a servicios reales.
- Las consultas de Shopify usan la versión 2026-10. Revisar su vigencia periódicamente. [Variantes](https://shopify.dev/docs/api/admin-graphql/latest/queries/productVariants) y [pedidos](https://shopify.dev/docs/api/admin-graphql/latest/queries/orders).
- El informe agrupa por fecha de creación en Madrid y toma el último día de la carga como referencia. Excluye pruebas, cancelados y pagos pendientes del cálculo. Usa los importes actuales de pedidos pagados y parcialmente reembolsados. Resta impuestos, mercancía, transporte, comisiones y publicidad registrada. Las devoluciones posteriores, costes fijos de empresa y comisiones reales pueden diferir. Es una estimación, no una liquidación contable. Los costes actuales se aplican retrospectivamente y se consideran cero los días sin gasto publicitario registrado. Con pedidos de más de 40 líneas o costes incompletos el margen aparece como no disponible.
