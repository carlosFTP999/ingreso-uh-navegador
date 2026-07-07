# Ingreso UH — Navegador de Solicitudes

Userscript para Tampermonkey que agrega una barra de navegación con Anterior/Siguiente, contador de registros y campo "Ir a" en el sistema de solicitudes de ingreso.uh.cu. Detecta automáticamente el ID máximo disponible usando sonda exponencial + búsqueda binaria, con caché local de 5 minutos.

## ✅ Requisitos Previos

- Navegador moderno (Chrome, Firefox, Edge, Opera)
- Extensión [Tampermonkey](https://www.tampermonkey.net/) o [Violentmonkey](https://violentmonkey.github.io/)

## 📦 Instalación

1. Abrí el [enlace directo al script](https://github.com/carlosFTP999/ingreso-uh-navegador/raw/main/ingreso_navegador.user.js)
2. Tampermonkey abre automáticamente la pantalla de instalación
3. Hacé clic en **Instalar**
4. Navegá a cualquier solicitud de `/personas/<id>/` en ingreso.uh.cu para ver la barra

## 🧭 Cómo Usar

Una vez instalado, al entrar a cualquier página `/personas/<id>/` en ingreso.uh.cu aparece una barra fija en la parte superior con:

| Elemento | Descripción |
|----------|-------------|
| ◀ Anterior | Link a la solicitud anterior (deshabilitado si estás en la ID 1) |
| Solicitud #N de M | Contador central. Muestra **?** mientras se detecta el máximo |
| Siguiente ▶ | Link a la siguiente solicitud (se deshabilita al llegar a la última) |
| Campo **Ir a #** | Ingresá un número y presioná Enter o el botón **Ir** para saltar directamente |
| Botón **Ir** | Navega al ID ingresado en el campo |

El contador arranca mostrando `Solicitud #N de ?` mientras el script determina cuál es la última solicitud. Al detectarla, se actualiza automáticamente a `Solicitud #N de M`.

## ⚙️ Funcionamiento Interno

### Detección Automática del ID Máximo

El script usa un algoritmo de dos fases con caché para encontrar el ID más alto sin conocer el total de antemano:

1. **Sonda lineal** — desde el ID actual hacia arriba, busca el primer ID que exista (por si se está en un rango vacío)
2. **Sonda exponencial** — duplica el probe (`probe *= 2`) hasta encontrar un ID que devuelva 404
3. **Búsqueda binaria** — entre el último ID bueno y el fallido, encuentra el máximo exacto con `O(log n)`
4. **Caché localStorage** — guarda el resultado con un TTL de 5 minutos. Si navegás dentro del mismo rango, no se relanza la detección

### Optimizaciones

- Usa `fetch HEAD` para verificar existencia (más rápido, sin descargar el body)
- Si HEAD no está soportado (algunos proxies), cae automáticamente a GET con abort temprano
- Timeout de 5 segundos por request para no quedarse colgado
- Si el caché está fresco (`currentId < maxId - 10`), no redetecta

### Conexión con el Código

| Concepto | Función en el script | Líneas |
|----------|---------------------|--------|
| Verificación de existencia | `checkExists()` — HEAD con fallback GET | 36-59 |
| Sonda lineal inicial | `findMaxId()` — loop `probe++` hasta primer ID válido | 68-79 |
| Sonda exponencial | `findMaxId()` — loop `probe *= 2` | 82-92 |
| Búsqueda binaria | `findMaxId()` — while `lower < upper` | 95-107 |
| Caché localStorage | `getCachedMax()` / `setCachedMax()` | 113-128 |
| Barra de navegación | Construcción de elementos DOM | 134-262 |
| Refresco en segundo plano | `refreshMax()` — async IIFE | 268-292 |

## ⚠️ Problemas Conocidos

- **HEAD no soportado**: algunos proxies corporativos no responden a HEAD. El script ya maneja el fallback a GET automáticamente.
- **Fuera de contexto**: el script solo se activa en URLs que matchean `https://ingreso.uh.cu/personas/*/`. No funciona en otras secciones del sitio.
- **Caché desactualizada**: si alguien crea una solicitud mientras navegás, la caché puede quedar desactualizada hasta el próximo TTL (5 minutos) o hasta que navegués cerca del borde superior.
- **Progressive enhancement**: la barra se inserta via JavaScript, por lo que puede tardar ~1-2 segundos en aparecer en páginas lentas. La navegación mediante links nativos funciona igual aunque la barra no haya cargado.

## 📄 Licencia

MIT — ver el archivo [LICENSE](LICENSE) para más detalles.
