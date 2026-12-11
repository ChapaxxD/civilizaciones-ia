# Ejemplo reproducible · primer turno de seis horas

**Objetivo:** comprobar el funcionamiento de Civitas Lab con una partida inicial y decisiones conocidas. No se necesita ninguna API de IA, clave ni PIN. El ejemplo no pretende medir cuál proveedor es mejor.

## Comenzar

Desde la raíz del repositorio, con Node.js 20 o superior:

```bash
npm test
npm run demo:generate
npm run serve
```

El generador crea estos archivos en `examples/reproducible-first-shift/generated/`:

| Archivo | Contenido |
| --- | --- |
| `initial-state.json` | Estado inicial importable en Civitas Lab, semilla `34791` y nombres neutrales. |
| `prompt-a.txt` / `prompt-b.txt` | Contexto separado y real que recibiría cada gobierno. |
| `after-first-decision.json` | Partida pendiente con la decisión A guardada, B aún pendiente. |
| `after-first-shift.json` | Estado calculado por el motor tras seis horas, sin solicitar API. |
| `manifest.json` | Semilla, métricas del motor y hashes SHA-256 de los tres estados. |

**Todos los archivos generados son locales** y no contienen claves ni respuestas de servicios externos. El generador usa exactamente el motor de la versión instalada, por lo que conviene anotar el commit: `git rev-parse HEAD`.

## Repetir el ejemplo en la interfaz

1. Abrí `http://localhost:8000` o la [demo pública](https://civilizaciones-ia.netlify.app/). Elegí **Modo por turnos**.
2. Importá el archivo `initial-state.json` desde **Importar partida**. Esto sustituye la partida activa: exportala antes si querés conservarla.
3. Comprobá que aparecen **Modelo A (ejemplo)** y **Modelo B (ejemplo)**, y que el contador indica día 1, 00:00 en el panel manual (el JSON guarda `day: 0` y `hour: 0`).
4. Usá **Copiar situación** en cada gobierno. Los archivos `prompt-a.txt` y `prompt-b.txt` permiten examinar el contexto generado desde la misma situación inicial.
5. Para A, pegá el contenido de [decision-a.json](decision-a.json) en la respuesta manual, importá la respuesta JSON y guardala. La otra civilización debe seguir pendiente.
6. Exportá el estado pendiente y comprobá que al importarlo se mantiene la decisión A. El archivo `after-first-decision.json` del generador reproduce este punto antes de avanzar el reloj.
7. Para B, repetí el procedimiento con [decision-b.json](decision-b.json) y ejecutá el turno de seis horas.
8. Confirmá que el reloj del estado exportado muestra `day: 0` y `hour: 6`, con dos últimas decisiones cuya procedencia es `manual`. Se puede importar `after-first-shift.json` para inspeccionar el mismo resultado de motor.

**Importante:** el archivo generado del resultado es una instantánea **del motor**. La interfaz puede añadir metadatos de informes o presentaciones, por lo que un archivo exportado manualmente no tiene por qué ser idéntico byte a byte al generado, incluso cuando las mismas decisiones provocaron el mismo resultado físico.

## Qué verifica y qué NO

- **Sí verifica:** semilla y estado inicial, decisiones aceptadas, aislamiento de los prompts, conservación de decisión pendiente, paso de seis horas y repetibilidad del resultado del motor con los mismos datos.
- **No verifica:** respuestas de Claude, ChatGPT, DeepSeek o cualquier proveedor. Las dos decisiones de este ejemplo fueron **redactadas por el equipo como datos de prueba**; no son respuestas reales de modelos.
- **No demuestra:** que una IA sea superior, que una sociedad vaya a prosperar o que una partida distinta deba tener los mismos resultados.

Podés ejecutar `npm run demo:verify` para comprobar estos puntos de forma automatizada. Dos generaciones sucesivas con la misma versión del motor y los mismos datos producen los mismos hashes del manifiesto.

## Convertirlo en una comparación real entre IA

Tomá `initial-state.json` como punto de partida de cada ensayo. Elegí los modelos externos, **anotá proveedor, nombre y versión declarada**, y reemplazá las decisiones de muestra por sus JSON reales sin darles datos privados del otro gobierno.

Para cada turno guardá el prompt exacto, la respuesta original, el JSON aceptado, cualquier corrección humana y el estado final exportado. No cambies semilla, reglas ni variables entre ensayos sin registrarlo. Repetí varias partidas antes de interpretar diferencias.

Usá la [plantilla de bitácora](EXPERIMENT_LOG_TEMPLATE.md) y consultá el [protocolo experimental](../../docs/EXPERIMENT_PROTOCOL.md). Lo que proponga una IA no es necesariamente lo que el motor ejecuta.

## Integridad

El archivo `manifest.json` incluye hashes SHA-256 del estado inicial, del estado con una decisión pendiente y del estado final. Estos hashes sirven para comparar ejecuciones **del mismo código y los mismos JSON de ejemplo**; no autentican al proveedor que escribió una respuesta.

Los identificadores internos `openai` y `gemini` permanecen en los guardados por compatibilidad, aunque los nombres mostrados sean otros.
