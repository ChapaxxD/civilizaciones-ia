# Contribuir a Civitas Lab

¡Gracias por tu interés en contribuir! Civitas Lab es un experimento abierto de simulación social. Buscamos mejoras que puedan explicarse, probarse y revisarse, sin confundir propuestas de un modelo con resultados reales del motor.

## Antes de empezar

1. Revisá el [README](README.md) para conocer el proyecto y sus límites.
2. Consultá [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) para entender los módulos y el flujo de datos.
3. Antes de una mejora grande, abrí una discusión o issue para acordar alcance y evitar trabajo duplicado.
4. No publiques credenciales, claves API, PIN, datos personales ni partidas que contengan información privada.

## Preparar el entorno

Requisitos: Node.js 20 o superior y Python 3 para servir la versión local con el comando incluido.

```bash
git clone https://github.com/ChapaxxD/civilizaciones-ia.git
cd civilizaciones-ia
npm test
npm run serve
```

Luego abrí http://localhost:8000.

La configuración de Netlify ejecuta `npm test` como comando de build y publica la carpeta `public`.

## Proponer un cambio

- Mantené cada pull request enfocado en un problema o mejora concreta.
- Explicá qué problema resuelve, qué comportamiento cambia y qué queda fuera del alcance.
- Para cambios de reglas del simulador, describí las condiciones iniciales, la acción aplicada y el resultado esperado.
- Para cambios visuales, explicá qué dato real del estado representa la interfaz.
- No presentes como implementada una mecánica que solo exista como texto en un prompt, una propuesta estratégica o una animación.
- No agregues dependencias si la mejora puede resolverse con las herramientas existentes sin sacrificar claridad o mantenimiento.

## Pruebas

Antes de abrir un pull request:

1. Ejecutá `npm test` y verificá que termine correctamente.
2. Probá manualmente el flujo afectado cuando corresponda.
3. Si tocaste decisiones manuales, comprobá JSON válido e inválido, tipos incorrectos, límites y decisiones pendientes de ambas civilizaciones.
4. Si tocaste guardados, comprobá partidas nuevas, partidas exportadas/importadas y recuperación ante datos incompatibles.
5. Si tocaste reglas del motor, verificá tanto el caso esperado como condiciones de fallo: falta de recursos, trabajadores, terreno o información.
6. Incluí en el pull request los comandos ejecutados y los resultados observados. No afirmes que una prueba pasó si no la ejecutaste.

## Reglas importantes del proyecto

- El motor es la fuente de verdad para recursos, población, construcción y resultados.
- Los modelos proponen decisiones; no deben poder inventar recursos ni ejecutar capacidades que no existan.
- Respetá la separación de información entre civilizaciones.
- Las dos decisiones de un turno deben basarse en el mismo estado previo.
- Las entradas externas deben validarse antes de modificar el estado.
- No reduzcas la validación para hacer que un ejemplo inválido pase.
- No introduzcas claves API en el cliente. Los secretos pertenecen a variables de entorno del servidor.
- Los cambios al formato de guardado requieren compatibilidad o una estrategia explícita de migración y recuperación.
- Las modificaciones de reglas deben tener pruebas automatizadas cuando sea razonable.

## Pull requests

Un pull request debe incluir:

- Resumen breve del cambio y su motivación.
- Archivos o sistemas afectados.
- Pruebas ejecutadas y resultado.
- Pasos para reproducir el comportamiento, si corresponde.
- Capturas o grabación breve para cambios visuales, si ayudan a revisarlos.
- Limitaciones conocidas o trabajo pendiente.

Mantené el pull request abierto para revisión. No lo fusiones sin aprobación de quienes mantienen el proyecto. El destino de la rama puede variar según el ciclo de pruebas indicado en el issue o por los mantenedores.

## Alcance y revisión

Las contribuciones se revisan por su corrección, claridad, impacto en partidas existentes, seguridad y coherencia con los principios del proyecto. Una propuesta puede necesitar cambios, quedar pendiente o no ser aceptada.

La revisión humana es necesaria antes de incorporar cambios. Una sugerencia enviada por los gobiernos simulados al buzón del desarrollador tampoco se implementa automáticamente.
