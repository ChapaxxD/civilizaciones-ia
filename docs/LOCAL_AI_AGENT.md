# Agente local para experimentar sin pagar API comercial

Civitas Lab ahora puede ejecutar automáticamente experimentos de gobierno usando **dos modelos locales instalados con Ollama**. No automatiza el sitio web de ChatGPT, Claude o Gemini, ni elude límites o términos de esos servicios. Los nombres de los modelos en esta modalidad son los modelos de verdad ejecutados por Ollama.

## Cómo funciona

```mermaid
flowchart TD
  A[Estado actual de Civitas Lab] --> B[Prompt privado del gobierno A]
  A --> C[Prompt privado del gobierno B]
  B --> D[Modelo Ollama A]
  C --> E[Modelo Ollama B]
  D --> F[Validación JSON]
  E --> F
  F -->|Ambas válidas| G[Motor de simulación: turno de 6 horas]
  F -->|Falló validación| H[Detener y guardar registro]
  G --> I[Guardar estado, métricas y transcript]
  I --> A
```

El agente llama solo a `127.0.0.1:11434` desde tu computadora. **No envía los datos a Netlify ni a un servidor comercial**. Usa las funciones `buildManualPrompt`, `parseManualJSON` y `advanceShift` del proyecto, no reproduce el motor ni inventa resultados.

### Qué necesitás en Windows

1. Instalá [Ollama para Windows](https://ollama.com/download/windows). Abrí la aplicación y confirmá que se ejecuta.
2. Abrí PowerShell y descargá dos modelos de familias diferentes. Para comenzar con una RTX 4070 y 32 GB RAM, elegimos opciones relativamente ligeras:

   ```powershell
   ollama pull qwen3:4b
   ollama pull gemma3:4b
   ollama list
   ```

   Los tamaños de descarga publicados son aproximadamente **2,5 GB** para Qwen3 4B y **3,4 GB** para Gemma3 4B; durante la ejecución se necesita memoria adicional para el contexto. Si no entran o van lentos, probá otros modelos pequeños como `llama3.2:3b`.

3. En la carpeta clonada de Civitas Lab, ejecutá:

   ```powershell
   npm run experiment:local -- --model-a qwen3:4b --model-b gemma3:4b --turns 4 --out experiments/ensayo-001
   ```

   **4 turnos = 24 horas simuladas.** Podés seleccionar entre 1 y 100 turnos adicionales por ejecución. Las consultas se hacen secuencialmente para limitar el uso simultáneo de VRAM, pero ambas decisiones se aplican sobre el mismo estado del turno, sin compartir las propuestas privadas entre las IA.

4. Revisá `experiments/ensayo-001/state.json`. En [Civitas Lab público](https://civilizaciones-ia.netlify.app/) usá **Importar partida** para visualizar los habitantes, edificios y acontecimientos de la ejecución automatizada. Si importás sobre una partida propia, exportá antes la anterior.

### Reanudar sin repetir el experimento desde cero

```powershell
npm run experiment:local -- --resume experiments/ensayo-001 --turns 8
```

El agente guarda el estado después de validar cada decisión. Si un modelo no devuelve un JSON compatible en tres intentos, el proceso **se detiene antes de avanzar el motor**, guarda los errores y permite reanudar más tarde. No reemplaza silenciosamente una decisión real por una inventada o por la estrategia predeterminada.

No cambies el modelo utilizado en mitad de una ejecución; iniciá otro experimento para una comparación justa.

## Archivos

| Archivo | Para qué sirve |
| --- | --- |
| `run-config.json` | Semilla, identidad exacta de ambos modelos y configuración del experimento. |
| `state.json` | Partida completa, importable en el sitio web. |
| `turn-00001.json`, etc. | Prompt original de cada gobierno, respuesta textual del modelo, errores de validación, decisión aceptada y métricas antes/después. |
| `summary.json` | Totales y métricas al último turno completado. |

La carpeta `experiments/` está excluida de Git para evitar publicar accidentalmente conversaciones o detalles de experimentos. Podés compartir archivos tras revisar privacidad y derechos de uso.

**Métrica importante:** `lastDecision.source` seguirá siendo `manual` en el motor, porque se usa el mismo mecanismo de decisiones validadas que en la interfaz. El registro del agente identifica al proveedor real como `ollama-local` y conserva el nombre del modelo que respondió. No se atribuye una respuesta a otro proveedor por cambiar un título.

## Limitaciones reales

- No son los modelos en línea de ChatGPT, Claude, Gemini ni sus respectivas versiones comerciales. Por ejemplo `gemma3:4b` no es `Gemini`.
- La inferencia **no tiene factura de API**, pero consume electricidad, recursos de tu PC, almacenamiento y tiempo. La descarga inicial de los modelos sí requiere Internet.
- Por ahora el agente **ejecuta el motor de Civitas Lab localmente**. No modifica la partida de los visitantes del sitio público ni mantiene el navegador sincronizado en vivo; se visualiza importando el archivo `state.json`.
- Para garantizar consistencia de una comparación, mantené la semilla, los modelos, el código, el prompt y la configuración. Los modelos generativos pueden devolver respuestas diferentes aun así; registrá varias ejecuciones.
- El prompt es largo. El agente solicita contexto de 16.384 tokens; modelos pequeños pueden responder con errores o ejecutarse lentamente.
- El agente usa Ollama instalado en la misma PC y **no ofrece URL remota configurable**, para evitar enviar datos privados a un destino no previsto.
- No existe evaluación científica automática ni garantía de que un resultado sea consecuencia exclusiva del modelo.

## Posibles ampliaciones

Podemos añadir después un **panel visual local**, seguimiento en tiempo real, pausa/reanudación desde navegador, experimentos por lotes, y conectores **oficiales** a cuotas gratuitas de otros proveedores cuando sus condiciones lo permitan. No recomendamos automatizar cuentas personales a través de clics/scraping de ChatGPT, Claude o Gemini; además de ser frágil, eso puede contravenir sus términos de uso.

## Comprobación del agente sin instalar Ollama

```powershell
npm test
```

Las pruebas usan un servidor **simulado** de Ollama. Comprueban turno de seis horas, dos gobiernos, aislamiento de prompts, conservación de estado, reanudación y rechazo seguro de respuestas inválidas. Para verificar rendimiento y calidad real es necesario ejecutar los modelos descargados en tu equipo.
