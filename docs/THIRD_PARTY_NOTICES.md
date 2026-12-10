# Civitas Lab — dependencias y revisión de recursos de terceros

Fecha de revisión preliminar: 10 de diciembre de 2026. Rama examinada: `test/manual-browser-release-gate`.

> Este inventario describe **dependencias visibles en archivos revisados** y pendientes de licencia. No certifica el historial completo de Git, la originalidad de todos los recursos visuales ni que no existan otros componentes de terceros.

## Dependencias identificadas

| Componente | Procedencia y versión observadas | Uso | Licencia / acción |
| --- | --- | --- | --- |
| Three.js | `https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js` | Gráficos del mundo 3D | MIT. Conservar aviso y atribución de autores de Three.js. |
| OrbitControls de Three.js | `https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js` | Movimiento de la cámara | Parte del proyecto Three.js, bajo licencia MIT. Conservar aviso. |
| jsDelivr | Servicio CDN para los módulos Three.js | Distribución de código en tiempo de ejecución | Servicio externo; comprobar disponibilidad, condiciones y estrategia alternativa para trabajo sin conexión. |
| Node.js | Requisito del proyecto: 20 o superior (workflows emplean 22) | Pruebas automatizadas | Herramienta de desarrollo, no vendorizada en el sitio. |
| Python 3 | Servidor estático de desarrollo opcional | `npm run serve` | Herramienta del entorno local, no distribuida con el simulador. |

**Licencia oficial de Three.js:** https://threejs.org/license/

**Atribución de Three.js:** copyright © 2010–2026 three.js authors. La licencia MIT de terceros no transfiere su autoría a Civitas Lab. Consultar el texto completo enlazado arriba.

## Recursos visuales revisados

- `public/world.js` construye la escena mediante geometría y objetos de Three.js; la lectura realizada no identificó URLs de texturas o modelos comerciales externos.
- En `public/index.html` se observan los módulos del CDN y enlaces de navegación a ChatGPT y Gemini; **estos enlaces no significan que sus marcas ni el contenido de esos servicios estén licenciados bajo MIT**.
- En `public/style.css` no se identificaron URLs de imágenes o fuentes externas.
- Esta comprobación **no es** una inspección exhaustiva de cada archivo, commit o posible recurso generado fuera del repositorio.

## Pendientes obligatorios antes de la primera release

- [ ] Confirmar autoría y derechos de todos los archivos de código, recursos gráficos y textos incluidos en el árbol de la release y, si se reutilizaron materiales, sus permisos de redistribución.
- [ ] Revisar el **historial completo** para descartar credenciales, secretos o archivos sensibles, además de examinar el árbol de publicación actual.
- [ ] Verificar las dependencias transitivas que se cargan desde el CDN, sus avisos de licencia y la política de versiones.
- [ ] Confirmar si se necesita distribuir un archivo dedicado de avisos MIT de terceros en la versión etiquetada.
- [ ] Confirmar que la demostración pública no atribuya decisiones al proveedor equivocado en el modo manual: los nombres de los dos bandos son etiquetas, no una certificación de identidad.
- [ ] Documentar las limitaciones del modo sin conexión cuando el CDN no está disponible.

Este documento no concede derechos nuevos sobre material ajeno. La licencia `LICENSE` del repositorio aplica al código de Civitas Lab sujeto a que su titular tenga los derechos correspondientes.
