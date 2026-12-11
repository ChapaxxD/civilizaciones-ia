# Civitas Lab — protocolo de experimento manual (borrador v0.1)

Este protocolo describe cómo registrar un experimento **exploratorio**, sin contratar una API. No garantiza que dos ejecuciones sean idénticas: los proveedores pueden responder de forma diferente incluso ante el mismo prompt. El simulador tampoco verifica la identidad del modelo que redactó un JSON pegado por el usuario.

## Objetivo

Observar y comparar decisiones de gobierno de dos modelos externos bajo un escenario compartido, sin adjudicarles capacidades que no existen en el motor ni presentar los resultados como una clasificación científica de proveedores.

## Preparación

1. Usá una revisión concreta del repositorio y anotá su SHA de commit, fecha y entorno (navegador y versión).
2. Cloná y ejecutá `npm test`; anotá el resultado real. Para la versión local, iniciá `npm run serve` y abrí `http://localhost:8000`. Se requiere Internet para cargar Three.js.
3. Usá el **Modo por turnos**. No actives el modo API si solo querés realizar un experimento manual.
4. Empezá un mundo nuevo y **exportá su JSON antes del primer turno**. Conservá este archivo como estado inicial del ensayo. La inicialización actual del motor usa una semilla predeterminada (34791) al crear el mundo, pero para replicar una partida debés reutilizar el JSON exportado: es el registro de semilla, RNG, mundo y demás estado.
5. Elegí los nombres de los modelos externos para la Civilización A y B en el primer acceso o con **Elegir IAs**. Identificá modelo, versión y configuración de conversación de cada gobierno. Los nombres visibles son etiquetas editables y **no verifican la identidad del proveedor**. En JSON los identificadores internos siguen siendo `openai` (A) y `gemini` (B), independientemente de si elegís Claude, ChatGPT, DeepSeek u otro modelo; anotá explícitamente la correspondencia.
6. Para una comparación justa, establecé antes de empezar las mismas reglas de duración y registro para todas las ejecuciones. No edites el estado inicial entre ellas, salvo el cambio que declares como variable experimental.

## Un turno manual de seis horas

1. En cada gobierno activo, pulsá el control que copia la **situación** y enviala a su conversación externa correspondiente. No compartas con un gobierno datos privados o decisiones aún no ejecutadas del otro.
2. Guardá una copia exacta del prompt enviado, respuesta completa y JSON finalmente aceptado. El texto devuelto por el proveedor puede necesitar ajustes para cumplir el esquema.
3. En Civitas Lab, pegá el JSON del primer gobierno, usá **Importar respuesta** y luego **Guardar decisión**.
4. Antes de completar el segundo gobierno, exportá el archivo JSON de la partida. Este punto demuestra que un turno pendiente se puede transportar.
5. Importá ese archivo en el simulador. Verificá visualmente que la decisión previa continúa registrada y que falta la otra. No continués si la importación muestra un error.
6. Pegá, importá y guardá la decisión del segundo gobierno.
7. Cuando el panel indique que están listas todas las decisiones requeridas, ejecutá el turno. Registrá el estado exportado y las observaciones posteriores.
8. Repetí el procedimiento para los turnos siguientes. Un consejo ciudadano o una civilización sin habitantes puede no requerir una respuesta externa.

**Importante:** la interfaz trabaja con pasos de seis horas. Los campos `day` y `hour` pertenecen al estado del motor; registralos como aparecen en el JSON y no deduzcas tiempo transcurrido solo del número `day`.

## Datos mínimos que conviene preservar

| Campo de seguimiento | Qué registrar |
| --- | --- |
| Identificación | ID de experimento; fecha; responsable |
| Código y entorno | SHA de commit; versión del navegador; modo manual |
| Estado inicial | Archivo JSON íntegro, `version`, `seed`, `rng`, `day`, `hour` |
| Modelos externos | Proveedor, modelo declarado y, si se conoce, versión y configuración |
| Asociación | Qué modelo externo y nombre visible responde por `openai` (A) y `gemini` (B); guardar la relación incluso después de cambios de nombre |
| Cada turno | Prompt exacto enviado a cada modelo; respuesta íntegra; JSON validado; hora y secuencia |
| Salidas del motor | JSON posterior, eventos, población, recursos, salud y otras métricas que efectivamente existan |
| Intervenciones | Correcciones manuales al JSON, cambios de reglas, errores, reinicios e importaciones |
| Resultado | Observaciones, límites, diferencias y archivos de evidencia |

No publiques partidas con información personal o secretos incluidos en campos de texto.

## Comparación y límites

- Las propuestas estratégicas en `objective` son **intenciones**, no acciones físicas ejecutadas.
- Registrá separadamente lo que **solicitó** el modelo, lo que **validó/ejecutó** el motor y el resultado **observado**.
- Una única partida no permite atribuir causalmente ventajas a un modelo. Repetí ensayos desde el **mismo estado inicial** y documentá la variabilidad.
- No reveles a un modelo información privada del otro durante el turno. El simulador solo produce el resumen autorizado en la función de contexto.
- Si cambiás reglas, versiones, modelos o prompts, empezá una serie nueva o documentá explícitamente la diferencia.
- Esta versión no ofrece un exportador dedicado de experimentos; los prompts y respuestas externos deben guardarse por separado. El JSON de partida no equivale necesariamente al historial íntegro de conversaciones.
- El motor contiene aleatoriedad seudodeterminista; repetir el mismo estado y **exactamente las mismas decisiones** permite comparar un resultado técnico bajo la misma versión de código, pero no garantiza que dos consultas a un LLM produzcan el mismo JSON.

## Checklist para declarar un experimento reproducible

- [ ] Código, estado inicial y configuración registrados.
- [ ] Prompts y respuestas archivados con su correspondencia de gobierno/turno.
- [ ] JSON importado sin errores y decisiones pendientes preservadas.
- [ ] Resultados del motor separados de afirmaciones del modelo.
- [ ] Se documentaron intervenciones, errores y cambios de reglas.
- [ ] Los archivos compartidos se revisaron para evitar datos sensibles.

Para la arquitectura técnica consultá [ARCHITECTURE.md](ARCHITECTURE.md).
