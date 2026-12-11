# Agente coordinador de experimentos · Ollama + Gemini

Civitas Lab dispone de un coordinador en Node.js que permite usar **modelos diferentes en cada civilización** mediante dos conectores explícitos:

- **Ollama:** modelos descargados que se ejecutan en tu computadora, usando únicamente `http://127.0.0.1:11434`. No hay facturas de API comercial (sí consumo eléctrico y de hardware).
- **Gemini Developer API:** modelo de Google consultado mediante la **API oficial**, usando `GEMINI_API_KEY`. Google ofrece acceso gratuito a determinados modelos y proyectos, sujeto a límites que cambian. **No se puede garantizar costo cero si el proyecto tiene facturación activada.**

Esta implementación **no automatiza el sitio web ni las sesiones personales de ChatGPT, Claude o Gemini**. Una clave de Gemini obtenida con Google AI Studio no es lo mismo que la suscripción de Gemini para el navegador.

## Cómo trabaja

En cada turno de seis horas:

1. Crea los dos prompts con `buildManualPrompt`. Cada IA ve solamente la información que conoce su civilización.
2. Consulta al proveedor seleccionado para cada gobierno. Son solicitudes secuenciales; las decisiones se basan en el mismo estado anterior al turno.
3. Valida los JSON con `parseManualJSON`, el validador de la aplicación. Los reintentos de formato también se descuentan del límite de solicitudes.
4. Si ambas decisiones son aceptadas, ejecuta `advanceShift` y guarda `state.json`.
5. Registra proveedor, nombre del modelo, prompts, respuestas, decisiones, errores, uso reportado y métricas en archivos locales. Nunca se guarda la clave.

## Paso 1. Preparar el equipo

Instalá [Ollama para Windows](https://ollama.com/download/windows) y descargá un modelo relativamente liviano:

```powershell
ollama pull qwen3:4b
ollama list
```

Node.js 20 o posterior debe estar disponible. Tu proyecto Civitas Lab debe contener el PR del coordinador.

## Paso 2. Preparar Gemini (opcional)

1. Entrá a [Google AI Studio — API keys](https://aistudio.google.com/api-keys) y generá una clave para un proyecto cuyo nivel **Free Tier hayas confirmado**.
2. Verificá en la [página oficial de precios](https://ai.google.dev/gemini-api/docs/pricing) que el modelo elegido admite el nivel gratuito.
3. Revisá los [límites activos de tu proyecto](https://aistudio.google.com/rate-limit). Los límites se aplican al proyecto, no individualmente a cada clave.
4. **No habilites facturación si tu objetivo es garantizar cero cargos.** Este programa no puede inspeccionar ni bloquear automáticamente cargos del lado de Google.
5. Guardá la clave únicamente en tu PowerShell actual. No la pegues en GitHub, en archivos JSON de partidas ni en este chat:

```powershell
$secureKey = Read-Host "GEMINI_API_KEY" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureKey)
try {
  $env:GEMINI_API_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
}
```

## Paso 3. Ejecutar el experimento

Ejemplo: **Qwen3 4B local frente a Gemini 3.5 Flash-Lite oficial**, dos turnos de seis horas:

```powershell
npm run experiment:coordinate -- --provider-a ollama --model-a qwen3:4b --provider-b gemini --model-b gemini-3.5-flash-lite --turns 2 --max-gemini-calls 4 --allow-gemini --out experiments/qwen-gemini-001
```

- `--allow-gemini` autoriza explícitamente el tráfico a la API de Google.
- `--max-gemini-calls 4` reserva un máximo **acumulado** de cuatro llamadas de Gemini en ese experimento, incluso al reanudar; incluye reintentos y solicitudes fallidas.
- **El máximo de solicitudes no equivale a un límite monetario garantizado.** Si Google cobra por el proyecto/modelo, hasta una llamada podría facturarse.
- Al recibir error 429 de cuota o autenticación, se detiene. No busca automáticamente otro modelo ni otra cuenta.
- Si el modelo devuelve JSON inválido, puede intentar corregirlo hasta un total de tres respuestas; al agotar el presupuesto, termina sin avanzar.

### Usar solo modelos locales

```powershell
ollama pull gemma3:4b
npm run experiment:coordinate -- --provider-a ollama --model-a qwen3:4b --provider-b ollama --model-b gemma3:4b --turns 4 --out experiments/dos-locales
```

Aquí **no hay llamadas a Gemini** ni se necesita clave. El agente local anterior (`npm run experiment:local`) también sigue disponible.

### Reanudar

```powershell
npm run experiment:coordinate -- --resume experiments/qwen-gemini-001 --turns 2 --allow-gemini
```

La carpeta queda bloqueada mientras un agente está activo, de modo que dos procesos no pueden superar el tope al ejecutar sobre la misma partida. Tras un cierre abrupto puede quedar un archivo `.civitas-run.lock`: comprobá que ya no exista un proceso activo antes de eliminarlo manualmente.

La configuración de semilla, modelos y número máximo de llamadas permanece fija. Si agotás ese límite, el coordinador no lo reinicia por reanudar. Para iniciar otro experimento, elegí una carpeta nueva. La partida no se ejecuta si faltan decisiones o hay un error.

## Archivos guardados

| Archivo | Información |
| --- | --- |
| `run-config.json` | Proveedores, modelos, semilla, límite de llamadas Gemini y fecha de creación; **no contiene la API key**. |
| `gemini-usage.json` | Número acumulado de solicitudes Gemini **reservadas antes de enviarlas**. Una falla consume presupuesto de seguridad. |
| `turn-00001.json`, etc. | Prompt, modelo, proveedor, respuesta, validación, reintentos y métricas de cada turno. |
| `state.json` | Mundo completo importable en [Civitas Lab](https://civilizaciones-ia.netlify.app/). |
| `summary.json` | Métricas del experimento y contador de solicitudes externas. |

`experiments/` está excluido del Git. Las respuestas pueden contener información proporcionada por el modelo; revisá los archivos antes de publicarlos.

El motor registra `source: "manual"` para identificar su mecanismo de validación y ejecución por turnos. Los transcripts del coordinador indican si la respuesta provino de `ollama` o `gemini` y qué modelo fue consultado.

## Limitaciones y pruebas

- El coordinador funciona **en tu PC**, no desde el servidor público de Netlify. Para ver los resultados en el mapa, importá `state.json`.
- Sin acceso a Ollama local o sin la clave de Gemini, no puede ejecutar consultas reales.
- Los tests de CI **simulan** ambos proveedores. Comprueban autenticación mediante cabecera, errores 429, tope acumulado de solicitudes, aislamiento de prompts, reanudación y ausencia de secretos en resultados. **No prueban la disponibilidad real de Gemini ni que tu proyecto sea Free Tier.**
- El límite local no mide gastos reales, porque desconoce la facturación y cuotas asociadas a otras aplicaciones del mismo proyecto.
- Las APIs y condiciones de disponibilidad cambian. Consultá las páginas oficiales antes de realizar un ensayo grande.
- La simulación conserva el mismo estado de ambos pueblos antes de pedir respuestas, pero los modelos generan respuestas con variabilidad; una comparación es exploratoria y requiere repeticiones.

## Próximas ampliaciones

Podemos agregar una interfaz local que permita seleccionar modelos, iniciar/pausar, mostrar el mapa en tiempo real, exportar informes comparativos y ejecutar series de experimentos sin editar comandos. Un conector nuevo solo se incorporaría a través de un proveedor oficial y respetando sus límites y condiciones.
