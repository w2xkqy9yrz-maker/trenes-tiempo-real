[← Volver al README](../README.md)

# Guía técnica de Vía · Trenes en tiempo real

Web publicada en [GitHub Pages](https://w2xkqy9yrz-maker.github.io/trenes-tiempo-real/). Mapa de España peninsular, listado con buscador, detalle con GPS, estaciones, horario, previsiones publicadas, andén e incidencias. Diseño adaptable al móvil. Consulta automática cada minuto con conexión directa y pestaña visible, o cada cinco minutos en segundo plano o respaldo y botón manual.

## Publicarla en tu repositorio

1. Conserva el repositorio **trenes-tiempo-real**. No es necesario borrar el repositorio ni su historial. Puedes sustituir sus archivos por el contenido de esta carpeta.
2. Sube **el contenido completo**, incluidas las carpetas `.github`, `scripts`, `worker` y `web`, a la rama `main`. No metas la carpeta contenedora dentro de otra carpeta del repositorio. Si usas la interfaz de GitHub, verifica que `.github/workflows/pages.yml` también se haya subido; las carpetas que empiezan por punto pueden quedar ocultas en Finder.
3. En GitHub, entra en **Settings → Pages → Build and deployment → Source → GitHub Actions**.
4. En **Actions**, abre **Actualizar datos y publicar web** y pulsa **Run workflow** si no se ha iniciado al subir los archivos. Espera a que los trabajos `build` y `deploy` terminen correctamente.
5. La web se publica en la dirección anterior, con el nombre del repositorio intacto.

El repositorio original ya está publicado mediante GitHub Actions. Estas instrucciones también sirven para desplegar una copia propia; adapta las direcciones al propietario y repositorio de tu copia.

## Activar consultas directas a Renfe (recomendado)

GitHub Pages sirve archivos estáticos y las respuestas de Renfe probadas no incluían el permiso CORS necesario para leerlas directamente desde otro dominio. El pequeño servicio `worker/index.js` consulta únicamente cinco URL fijas de Renfe y devuelve JSON al navegador.

1. Consulta primero el plan de tu cuenta Cloudflare y el Worker `trenes-tiempo-real-api`, si ya existe. Desde el proyecto: `cd worker && npx wrangler@4 deploy --dry-run` compila sin publicar.
2. **Solo tras aprobar el despliegue:** autentica Wrangler (`npx wrangler@4 login`), confirma la cuenta con `npx wrangler@4 whoami`, revisa que el Worker no tenga otros usos y ejecuta `npx wrangler@4 deploy` desde la carpeta `worker`. Copia la URL real HTTPS workers.dev (sin /api/state).
3. Desde el directorio raíz del proyecto comprueba el Worker: `python3 scripts/check_worker.py "https://trenes-tiempo-real-api.TU-SUBDOMINIO.workers.dev"`. Usa tu URL real. Si alguna fuente falla o la hora no es reciente, investiga antes de activar. La validación de este despliegue tolera únicamente que el GPS MD/LD/AV llegue con una marca de origen antigua, siempre que las cinco fuentes sean accesibles y las otras cuatro estén actualizadas. Las horas antiguas se muestran sin modificar.
4. La publicación usa por defecto la URL HTTPS del Worker desplegado en esta cuenta: https://trenes-tiempo-real-api.rodriguezcortes.workers.dev. Si cambia, en GitHub Settings → Secrets and variables → Actions → Variables puedes crear la variable de repositorio **RENFE_API_BASE** con una nueva URL validada. También puedes usar `gh variable set RENFE_API_BASE --body "$WORKER_URL" --repo w2xkqy9yrz-maker/trenes-tiempo-real`. El workflow genera el config público al construir Pages. No es un secreto ni una clave.
5. Tras integrar la propuesta en main, comprueba el workflow y la web. Debe indicar **Conexión directa a Renfe** cuando funcionan las cinco fuentes; si falta alguna, muestra las fuentes directas, de instantánea o de memoria. Configura la variable RENFE_API_BASE con el valor `off` y vuelve a lanzar Pages para desactivar la conexión directa. Eliminarla restaura el valor público por defecto.

`ALLOWED_ORIGIN` permite el origen de GitHub Pages; no es autenticación. No se necesitan credenciales de Renfe. El Worker solo consulta cinco URL fijas, por GET, con espera máxima de 15 segundos por fuente. La caché conjunta dura 20 segundos por centro de datos, solo para respuestas completas; las respuestas parciales no se almacenan en la caché agregada. Si fallan las cinco fuentes devuelve 502.

La consulta directa es cada minuto con la pestaña visible; si todo falla, o en segundo plano, cada cinco minutos. La caché no evita que cada consulta del visitante cuente para el límite de Cloudflare. El botón permite consulta manual; no acelera la publicación de Renfe. En caso de fallo por fuente, se recupera la instantánea o los datos anteriores si son más nuevos, mostrando errores y horas reales.

GitHub Actions sigue preparando los horarios y `web/data/realtime.json` cada 15 minutos solicitados (minutos 07, 22, 37, 52 UTC), además de cada push a main o ejecución manual. No es una garantía: GitHub puede retrasar, omitir o desactivar las ejecuciones en repositorios públicos tras 60 días sin actividad. Revisa Actions y la hora de la instantánea al menos semanalmente; no dependas de ejecuciones programadas como actividad suficiente. Si se desactiva, rehabilita el workflow desde Actions y lánzalo manualmente. El Worker no necesita cron ni depende de que el repositorio tenga actividad. El catálogo de horarios sí depende de Pages.

Fuentes: [límites de Workers](https://developers.cloudflare.com/workers/platform/limits/), [cron de GitHub](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule), [facturación Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

## Verla en tu ordenador

Desde esta carpeta, con Python 3.10 o posterior:

```sh
python3 scripts/serve.py
```

Abre `http://127.0.0.1:8080`. La configuración incluida detecta localhost y utiliza la API local que descarga datos reales de Renfe. Necesita acceso a Internet. Si ejecutas un servidor estático sencillo en lugar de `serve.py`, la API local no estará disponible y se usará la instantánea de respaldo.

Para reconstruir horarios y posiciones:

```sh
python3 scripts/collect.py --catalog
```

Para actualizar solo posiciones, previsiones e incidencias:

```sh
python3 scripts/collect.py
```

Los ZIP oficiales de horarios se guardan temporalmente en `.cache/` y se renuevan tras doce horas. No se sube esa caché. El catálogo conserva viajes con servicio ayer, hoy y mañana según `calendar.txt` y `calendar_dates.txt`, para incluir servicios nocturnos. Los horarios se distribuyen en 64 archivos por versión y se descargan cuando se selecciona un tren. Las horas GTFS superiores a 24 se muestran como el día siguiente.

## Cobertura y precisión

- **Integrado:** fuentes abiertas de Renfe para Cercanías y Rodalies, AV, media y larga distancia, horarios y avisos del canal abierto de Cercanías. Solo se muestran vehículos presentes en esas fuentes.
- **Sin integración:** Portugal, FGC, Euskotren, Iryo, Ouigo y otros operadores. No se ofrece cobertura total de todos los trenes o comunidades.
- **Frecuencia oficial:** GPS de Cercanías cada 20 segundos; GPS AV/LD/MD cada 15 segundos según la ficha actualizada el 31/12/2026; previsiones AV/LD/MD cada 30 segundos; avisos cada 20 segundos. Consultar más a menudo no acelera la publicación de Renfe. Los umbrales de antigüedad existentes se mantienen hasta medir el comportamiento real.
- **Antigüedad:** se considera antiguo un GPS de Cercanías con más de 3 minutos o AV/LD/MD con más de 20. Son umbrales de esta aplicación. Las posiciones antiguas se distinguen en gris y no se cuentan como GPS reciente. Un fallo de fuente también marca sus vehículos como no confirmados.
- Si falta la hora individual del GPS, se usa la hora del conjunto **indicándolo**. No es una garantía de la antigüedad de cada posición individual.
- No se simulan posiciones ni movimiento. Se muestra el estado que publica el operador. Estar en el listado no asegura que el tren esté en marcha en ese instante. Existe un filtro de estado en movimiento y otro de GPS reciente.
- Las entidades de un mismo vehículo se agrupan para evitar duplicados. Si el viaje no coincide exactamente con el catálogo vigente, se informa sin inventar recorrido ni horarios. No se empareja por mera similitud del número.
- La ruta dibujada es una unión **esquemática** de estaciones, no la geometría de la vía. Cada parada diferencia horario programado y previsión en tiempo real cuando existe.
- Las incidencias se filtran por sus periodos de vigencia. La ausencia de avisos no implica normalidad del servicio; no hay un canal nacional completo de todos los operadores integrado.
- Si fallan fuentes individuales, se conservan los últimos datos disponibles en la sesión o en el colector y se avisa. Si todas fallan en la recogida de GitHub Actions, se detiene la publicación para conservar la web anterior.

## Fuentes y atribución

Origen de los datos: **Renfe Operadora**, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es). Proyecto independiente, sin afiliación con Renfe.

- [Ubicación de Cercanías](https://data.renfe.com/dataset/ubicacion-vehiculos)
- [GPS AV, LD y MD](https://data.renfe.com/dataset/posicion-vehiculos-av-ld-md)
- [Horarios de Cercanías y Rodalies](https://data.renfe.com/dataset/horarios-cercanias)
- [Horarios AV, LD y MD](https://data.renfe.com/dataset/horarios-de-alta-velocidad-larga-distancia-y-media-distancia)
- [Incidencias y avisos](https://data.renfe.com/dataset/incidencias-avisos)
- [Cloudflare Wrangler: despliegue](https://developers.cloudflare.com/workers/wrangler/commands/#deploy)

Mapa: [OpenStreetMap](https://www.openstreetmap.org/copyright). Leaflet 1.9.4 incluido localmente con su licencia en `web/vendor/LEAFLET-LICENSE.txt`. Tipografías DM Sans y Manrope desde Google Fonts, con fuentes del sistema como alternativa. Los mapas requieren conexión a los servidores de teselas; los errores de carga no impiden utilizar el listado.

## Comprobaciones realizadas

`npm test` ejecuta pruebas de deduplicación, posiciones ausentes, antigüedad, vigencia de alertas y fallos parciales del intermediario. `node --test` requiere Node.js 20 o posterior. También se comprueba que las entradas del catálogo resuelvan al archivo de horarios correcto y que sus estaciones existan. Algunos viajes del GTFS no contienen paradas; se muestran sin inventarlas. La lógica del Worker se comprueba localmente; no se ha desplegado en Cloudflare.

En la prueba del 6 de noviembre de 2026 se recibieron las cinco fuentes sin error y se asociaron horarios a 591 de 592 vehículos únicos; 113 estaban en líneas Rodalies. Son cifras de esa instantánea, no una promesa de cobertura. Se verificaron en navegador mapa, búsqueda de un R1, descarga de todas sus paradas, previsión publicada, incidencias, botón de actualización y disposición móvil de 390 px sin desbordamiento horizontal.

La publicación remota y el workflow se verificaron correctamente el 6 de noviembre de 2026, incluida la pestaña Notificaciones.

## Notificaciones personales

La pestaña **Notificaciones** permite no recibir ningún aviso (estado inicial) o activar los tipos elegidos: incidencias oficiales nuevas o modificadas, cancelaciones, retrasos a partir de 5/10/15/30 minutos, detenciones observadas en datos nuevos y pérdida de datos recientes. Hay filtros propios por servicio, línea exacta y número exacto de tren, conservando ceros iniciales. Los filtros de esta pestaña son independientes del buscador del mapa.

Las preferencias se guardan en `localStorage` de este navegador y origen. No requieren cuenta ni se envían a un servidor; otros dispositivos no las comparten. Si el almacenamiento está bloqueado, se aplican a la sesión y se informa. El interruptor principal desactiva todos los envíos y sonidos, aunque se conserven las selecciones para una próxima activación. Se puede vaciar el historial de la sesión.

Los avisos aparecen dentro de la web y en el historial, con fecha de origen y detección. Se agrupan las ráfagas para evitar múltiples sonidos. El sonido es opcional y puede necesitar el botón **Probar aviso** tras recargar. Las notificaciones del sistema se solicitan únicamente al pulsar el botón específico y necesitan permiso del navegador. Se usa un service worker limitado a mostrar notificaciones y gestionar sus clics; no almacena ni intercepta los datos de la web.

**La web debe permanecer abierta** para detectar cambios. No se implementa un servidor de Web Push ni avisos con la web cerrada. El navegador, las preferencias del sistema, la suspensión de pestañas y los retrasos de los datos pueden impedir o demorar el aviso. Documentación técnica: [permiso de notificaciones](https://developer.mozilla.org/en-US/docs/Web/API/Notification/requestPermission_static) y [notificaciones con service worker](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/showNotification).

El motor toma una referencia inicial al activar o modificar preferencias y no reproduce incidencias anteriores. Solo compara cancelaciones y retrasos cuando hay datos recientes y marcas de origen que avanzan. Deduplica los avisos oficiales por identificador y contenido; no interpreta la desaparición de un aviso como uno nuevo. Los avisos filtrados por tren pueden corresponder a su línea o estación publicada, y no siempre a ese tren exclusivamente. No se envían avisos oficiales sin relación comprobable con un filtro.

Una **detención observada** requiere el estado `STOPPED_AT`, coordenadas próximas, la misma parada y viaje, y horas GPS individuales nuevas y recientes. El umbral mide la separación entre observaciones de ese estado, no prueba que estuviera parado continuamente entre ellas. Una posición congelada, la mera hora del conjunto o la pérdida de datos no generan una detención. Se restablece el seguimiento de parada ante movimiento, cambio de estación, viaje o posición, o una separación excesiva entre observaciones. La aplicación no evalúa peligros ni sustituye los sistemas de seguridad ferroviaria.

Se añadieron pruebas de desactivación total, primera carga sin avalancha, filtros, guardado inválido, cancelaciones, retrasos, avisos oficiales modificados, falta de datos, detenciones con nuevas marcas de GPS y exclusión de GPS congelado. Total: **19 pruebas automatizadas**, además de la revisión de interfaz en ordenador y móvil. La entrega real al sistema operativo queda sujeta al permiso y compatibilidad del navegador del visitante.
