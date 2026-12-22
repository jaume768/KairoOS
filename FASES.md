# Kairo OS · Hoja de ruta de Kazairo

Actualizado el 22 de diciembre de 2026.

**22/12/2026 · Imágenes con IA en Marketing**

- Generador IA crea fotos de estilo Kazairo a partir de las fotos del producto en Shopify y las indicaciones. Ocho escenas, modelo, parte delantera o trasera, 4:5 o 9:16. El estilo está en lib/scenes.ts y sale del análisis de las seis publicaciones de @kazairo_store.
- Rápida usa gpt-image-2.6-flare en calidad media y Máxima usa gpt-image-2.6-sunburst en alta. Unos 0,07 $ por imagen en las pruebas. Límite de 40 al día, 2 a la vez y 200 guardadas.
- Las imágenes se guardan en la tabla images de PostgreSQL, entran en la copia diaria y solo se ven con sesión. Se pueden vincular a un borrador, descargar o eliminar. Sin publicación automática.
- 26 pruebas correctas. Pantalla comprobada a 390 y 1400 px con base de datos temporal. Desplegado como FqSCQPNTl4oc_gioK7D8v con una imagen real generada en producción. Copia previa en /srv/kairo-os/releases/kairo-20261222-imagenes e imagen anterior kairo-os-app:before-kairo-20261222-imagenes.

**22/12/2026 · Meta automático, campañas y costes**

- Meta Ads y perfiles se consultan solos cada 15 minutos. Ante un error se conserva el último informe y se avisa en Ajustes. El gasto diario de los últimos 32 días entra en el resultado. Un importe anotado a mano sustituye al de Meta ese día.
- Marketing → Campañas publicitarias muestra estado, presupuesto diario, estado de los anuncios, gasto, clics en el enlace, compras y coste por compra. Los periodos incluyen hoy. Solo lectura.
- Simulador con las tarifas de la tienda, 9,99 € y gratis desde 110 €. Son constantes en lib/model.ts. Actualizarlas si cambian en Shopify.
- Costes de las camisetas a 13 € por unidad con el envío incluido, por lo que el transporte por pedido queda en 0. Comisión de 3,5 % y 0,30 € como estimación pendiente de confirmar. Falta el coste de Air Max Plus x One Piece.
- La aplicación de Meta sigue en modo de desarrollo. Meta rechaza crear anuncios desde ella (1885183). Los dos anuncios se crearon en el Administrador de anuncios.
- Pendiente. Pedido real de prueba, evento Purchase en el píxel y sustituir el token de Meta, que tiene permisos de escritura, por uno limitado a lectura.

**20/12/2026 · Actualización de conexiones en producción**

- Versión pjCPYnaUG41iaVia9RX2K. 21 pruebas correctas. Copia previa en /srv/kairo-os/releases/kairo-social20. Conexión y actualización de Facebook Kazairo e Instagram @kazairo_store verificadas en producción, con vista a 390 y 1400 px. La sesión temporal de prueba se eliminó.
- Marketing comparte la credencial cifrada de Meta Ads. Desconectar Meta Ads elimina esa conexión compartida. Actualizar perfiles tras renovar el token con permisos de lectura de páginas, Instagram y business_management para consultar el portfolio. La página no devuelve el vínculo directo, Instagram se consulta desde el portfolio.
- Mail.Send confirmado en el buzón. Falta prueba de envío controlado. Catálogo de Meta con 15 grupos y 165 variantes publicadas, sin diagnósticos devueltos. TXT de Facebook presente en kazairo.com. Estado final del dominio en Meta sin confirmar.

**20/12/2026 · Fases 2 y 3 desplegadas en admin.kazairo.com**

- Fase 2. Historial de Outlook de hasta 50 mensajes por conversación, textos de hasta 20.000 caracteres, plantillas y respuesta al remitente o a su dirección de respuesta. Los correos de entrada se limitan a los 15 más recientes. Se mantiene la lectura por defecto.
- En Ajustes → Correo, elegir Responder con aprobación y volver a conectar Microsoft 365 para consentir Mail.Send delegado. Comprobar que la aplicación de Entra lo admite. Guardar el borrador, revisar el destinatario y el contenido, verificar la identidad del cliente, marcar la casilla y aprobar. Solo se permite una respuesta aceptada por mensaje entrante en KairoOS. Un resultado incierto bloquea el reintento. Consultar Enviados en Outlook. La aceptación de Microsoft no acredita entrega.
- Shopify. Actualizar pedidos en Correo. Se puede seleccionar un pedido sincronizado de los últimos 32 días o detectar la referencia en el mensaje. La ficha incluye pago, total, artículos y variantes, hasta 10 envíos y 10 referencias por envío. Las políticas enlazan a las páginas de Kazairo. La consulta real aceptada no encontró pedidos desde el 18/11/2026.
- Marketing (#marketing). Calendario mensual, borradores de Instagram y Facebook en PostgreSQL, imágenes principales del catálogo y generador manual con OpenAI. Sin publicación automática. En Resumen → Conectar perfiles se puede reutilizar la conexión de Meta Ads. Los permisos de lectura son pages_show_list, pages_read_engagement e instagram_basic. Campañas y rendimiento usan la conexión existente de Meta Ads. No se modifica gasto.
- Compilación en Ubuntu WSL con Node 22.24 y 20 pruebas correctas. Versión ht2lA26hEhDYK_RXe2ub3. En /srv/kairo-os/releases/kairo-20261220 se conservan previous y before.dump. Imagen anterior kairo-os-app:before-kairo-20261220. Se restauró la copia en PostgreSQL 16 aislado. No se modificó el esquema.
- Pruebas en producción a 390 y 1400 px con sesión temporal eliminada al acabar. Ocho pestañas, 15 imágenes, alta, lectura y eliminación de un borrador editorial. Shopify sincronizó 15 productos, 165 variantes y 0 pedidos recientes. Microsoft devolvió 5 mensajes y se abrió uno con su historial. OpenAI generó borradores de correo y marketing con datos ficticios. Meta Ads respondió sin filas de campaña en 7 días. API protegida con 401 y 403.
- PostgreSQL 16 aislado con Microsoft simulado. Verificados modo lectura, cambio de borrador, caducidad, aprobación simultánea y bloqueo tras resultado incierto. Sin envíos reales.
- Pendiente. Cambiar contraseña inicial, activar 2FA, rotar secretos y configurar copias externas. Probar con buzón controlado. Validar seguimiento y costes con pedido real. Revisar preguntas frecuentes y políticas. La biblioteca solo incluye imágenes. Quedan vídeos, alcance, interacciones, programación y gestión de mensajes y comentarios.

**Estado anterior al despliegue del 20/12**

**Fase 1 desplegada con Shopify y OpenAI conectados en producción.** El 18/12/2026 a las 09:41 de Madrid se verificaron la conexión inicial y una segunda sincronización manual con las credenciales cifradas. La API devolvió 15 productos activos, 165 variantes, 13.000 unidades y ningún pedido en la ventana consultada. El asistente confirmó el stock actualizado. Fase 2 en curso. Microsoft 365 conectado y bandeja desplegada.

- Panel privado en [admin.kazairo.com](https://admin.kazairo.com).
- Código en `/home/corsoft/proyectos/kairo-os`. Despliegue en `/srv/kairo-os` del mismo servidor que JaumeLeveling y Sinia Digital.
- La contraseña inicial del servidor está en el archivo local `private/acceso-servidor.txt`. Cambiarla en Ajustes y activar el doble factor. La contraseña local es diferente.
- Cada entrega debe actualizar este documento con la fecha, los cambios, las pruebas realizadas y el siguiente paso. No anotar claves ni credenciales.

## Fase 1 · Administración y datos

- [x] Acceso privado con contraseña, caducidad de sesión, límites de intentos y doble factor opcional mediante aplicación de autenticación.
- [x] Panel adaptado a escritorio y móvil. Ventas, pedidos, resultado estimado e inventario con periodos de 7, 14 y 30 días.
- [x] Catálogo, variantes, búsqueda por producto o talla y enlaces al administrador de Shopify.
- [x] Primera lectura real de Kazairo mediante el conector de Shopify el 18/12/2026 a las 08:57 de Madrid. 15 productos activos, 165 variantes, 13.000 unidades registradas y ningún pedido en la ventana consultada. El stock registrado no confirma existencias físicas.
- [x] Conector de lectura de Shopify con paginación, bloqueo de sincronizaciones simultáneas y conservación de la última carga ante errores. Frecuencia de 15 minutos al activarlo.
- [x] Rentabilidad estimada, coste por producto, transporte, comisión fija y porcentual, publicidad diaria y simulador del umbral de envío.
- [x] Asistente local basado en reglas. Conector opcional de OpenAI limitado a consultas. No dispone de herramientas de escritura.
- [x] Registro de actividad, Docker, PostgreSQL, HTTPS con Caddy y copia diaria en el servidor.
- [x] Pruebas en navegador de producción con vistas de escritorio y móvil, entrada, catálogo, asistente local, navegación y salida. Acceso anónimo rechazado con 401 y origen ajeno con 403. Guardado y restauración de costes probados en local. Pruebas automatizadas de margen, envío, cifrado y paginación simulada.
- [ ] Cambiar la contraseña inicial y activar y probar 2FA con el dispositivo del administrador.
- [ ] Introducir costes reales. Comprobar el primer pedido cobrado con gastos, tasas y descuentos reales.
- [x] Conectar la aplicación propia de Shopify con acceso de lectura y verificar la sincronización manual desde el servidor.
- [x] Verificados dos ciclos de Shopify con 15 minutos de diferencia.
- [ ] Rotar el secreto compartido en la captura y renovarlo en Ajustes.
- [x] OpenAI conectado en producción con GPT-6.3 Astra (`gpt-6.3-astra`) y razonamiento bajo. Verificados el acceso, la lectura de la clave cifrada y dos respuestas con datos ficticios. El modo local sigue disponible al desconectar la clave.
- [ ] Rotar la clave inicial desde el panel y revisar el presupuesto de uso del proyecto.
- [ ] Definir copia cifrada fuera del servidor y realizar una prueba de recuperación completa.

### Cómo activar Shopify

1. En el [Dev Dashboard de Shopify](https://dev.shopify.com/dashboard) crear una aplicación de la organización propietaria de Kazairo. Usar una aplicación de servidor sin interfaz incrustada. Limitar el acceso a lectura de productos, inventario y pedidos con `read_products`, `read_inventory` y `read_orders`. Revisar el acceso a campos protegidos si Shopify lo solicita. No se piden datos de contacto de compradores.
2. Publicar la versión de la aplicación e instalarla en la tienda `pmr62y-88.myshopify.com`. La aplicación y la tienda deben pertenecer a la misma organización para usar el [flujo de credenciales de cliente](https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens/client-credentials-grant).
3. En el panel de producción entrar en Ajustes → Shopify, introducir Client ID y Client secret y pulsar «Verificar y conectar». No enviarlos por chat. La aplicación comprueba tienda, moneda y consultas antes de guardar el secreto cifrado.
4. Revisar la fecha de la nueva carga y el registro en Actividad. Volver a abrir el panel pasados unos 16 minutos para verificar la próxima ejecución. El botón Sincronizar solicita una carga inmediata.

### Cómo renovar la clave de OpenAI

En Ajustes → OpenAI desconectar la clave anterior e introducir una clave de proyecto con acceso al modelo configurado y a Responses. Se comprueba el modelo al guardar. Las preguntas y un resumen agregado con títulos, stock y costes de productos se envían a la API al consultar el asistente. Evitar datos personales en las preguntas. El historial de conversación solo se mantiene en la pestaña. Cada pregunta es independiente. Configurar presupuesto y alertas en el proveedor. [Guía de la API](https://developers.openai.com/api/docs/quickstart).

## Fase 2 · Atención al cliente

- [x] El 18/12/2026 se comprobó que el MX de kazairo.com apunta a kazairo-com.mail.protection.outlook.com (Microsoft 365). Falta confirmar el buzón y su tipo en GoDaddy.
- [x] Microsoft Graph delegado autorizado para el buzón de la cuenta que ha iniciado sesión. SMTP sin cambios.
- [x] 18/12/2026. Aplicación Kairo OS Mail registrada. Desplegado OAuth delegado con PKCE y credencial cifrada. Retorno web en `https://admin.kazairo.com/api/microsoft/callback`. Seis pruebas pasaron. Producción verificada con inicio de sesión, estado de credencial, inicio de autorización, cierre de sesión, rechazo anónimo y retorno sin código.
- [x] 18/12/2026. [Bandeja](https://admin.kazairo.com/#bandeja) desplegada y lectura real verificada con 0 mensajes. Últimos 15 correos al abrir o actualizar. Clasificación local por asunto, refinada al abrir. Coincidencia por referencia única entre pedidos sincronizados, sin verificar la identidad del remitente.
- [x] Borradores internos cifrados. Generación manual con OpenAI únicamente sobre el fragmento revisado. El filtro básico no elimina todos los datos personales. Sin envíos. Ocho pruebas superadas y verificación en navegador a 390 y 1400 px con mensaje simulado, generación real, guardado y eliminación.
- [ ] Lectura real verificada. Falta comprobar la coincidencia con un pedido real. Confirmar rotación del secreto expuesto desde [Ajustes](https://admin.kazairo.com/#correo) y retirada en Entra. Los borradores guardados se conservan al desconectar el buzón.
- [ ] Validar seguimiento y políticas enlazadas. Probar envío con aprobación en un buzón controlado.

## Fase 3 · Redes sociales

- [x] 19/12/2026. Página Kazairo, Instagram @kazairo_store y cuenta Kazairo ads en el portfolio Kazairo. Lectura individual de página y perfil comprobada por API.
- [ ] Confirmar la vinculación directa entre Facebook e Instagram. La consulta de la página no devolvió el perfil asociado. Verificar el acceso desde el móvil.
- [ ] Verificar seguidores y ampliar métricas. Calendario y borradores desplegados. Falta publicación con aprobación. Evaluar TikTok después.

## Fase 4 · Meta Ads

- [x] 19/12/2026. Shopify publica 15 productos en el canal de Meta y Commerce Manager muestra 15. El píxel recibió desde navegador visitas, vistas de producto, carrito e inicio del pago.
- [x] [Ajustes de Meta Ads](https://admin.kazairo.com/#meta) desplegados. Consulta manual de gasto, impresiones y clics de los últimos 7 días. Token cifrado, actualización y desconexión local. Lectura real de Kazairo ads en EUR verificada tras recuperar el token cifrado. Sin métricas en el periodo consultado.
- [x] Compilación de producción, nueve pruebas automatizadas y comprobación HTTP de la protección de sesión. El test de Meta simula métricas y rechaza otra cuenta.
- [ ] Restablecer el secreto de la aplicación y revocar el token compartido. Generar un sustituto limitado a ads_read y verificarlo en Ajustes. Comprobar los permisos de nuevo antes de habilitar otras funciones.
- [ ] Confirmar dominio en Meta, revisar la acción del catálogo y comprobar Purchase, valor, moneda y deduplicación de navegador y servidor con la API de conversiones.
- [ ] Importar gasto por campaña y atribución. Comparar anuncios con márgenes y devoluciones.
- [ ] Añadir campañas y reglas con límites de gasto en el servidor, aprobaciones e historial de cambios.

## Fase 5 · Automatización

- [ ] Tareas y reintentos, alertas, informes, permisos por acción, parada de emergencia y soporte para otras tiendas.
