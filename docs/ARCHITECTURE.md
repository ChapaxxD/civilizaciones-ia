# Civitas Lab — arquitectura del proyecto

> Documento técnico de referencia. Describe la implementación observada en `preview/flujo-pruebas`; no implica que todas las capacidades experimentales estén terminadas ni aprobadas para producción.

## 1. Propósito

Civitas Lab simula dos comunidades humanas que comparten un mundo, pero comienzan sin conocimiento mutuo. Los modelos externos pueden proponer decisiones; el motor local valida las órdenes y determina sus consecuencias físicas. No hay un desenlace predeterminado.

El modo por turnos/manual es independiente del proveedor: el usuario copia el contexto de cada civilización a una conversación externa, obtiene una propuesta JSON y la importa. El simulador no verifica qué modelo produjo el texto pegado. Por eso registra esas decisiones como consultas manuales, no como llamadas verificadas a un proveedor.

## 2. Principios de diseño

- **Separación entre decisión y ejecución:** un modelo propone; el motor valida y aplica únicamente acciones implementadas.
- **Recursos finitos:** las decisiones no crean población, materiales ni resultados por sí mismas.
- **Información por civilización:** cada gobierno recibe un resumen de su comunidad y solo información pública permitida sobre la otra. Antes del contacto, el resumen del vecino es nulo.
- **Decisiones simultáneas:** ambas propuestas se preparan para el mismo estado previo al avance del turno.
- **Validación explícita:** las entradas manuales y partidas importadas se validan antes de aplicarse.
- **Compatibilidad:** el formato de guardado actual se identifica como versión 2.

## 3. Componentes principales

| Componente | Responsabilidad |
| --- | --- |
| `public/main.js` | Interfaz, interacción y coordinación de módulos del navegador. |
| `public/engine.js` | Estado del mundo, reglas de simulación y avance temporal. |
| `public/manual.js` | Contexto para cada gobierno, validación de JSON manual y turnos pendientes. |
| `public/actions.js` | Catálogo, validación y ejecución de acciones físicas. |
| `public/save-validation.js` | Validación defensiva de partidas y recuperación de datos incompatibles. |
| `public/world.js` y módulos visuales | Escena 3D y representación del estado. |
| `public/ecology.js`, `frontier.js`, `fauna.js`, `society.js`, `labor.js`, `contact.js`, `settlement.js` | Sistemas especializados de ecología, expansión, fauna, sociedad, trabajo, contacto y asentamientos. |
| `public/reports.js` y `weekly.js` | Resultados e informes históricos. |
| `netlify/functions/decide.mjs` | Integración opcional de servidor con proveedores de modelos; no participa en el transporte manual. |
| `tests/` | Pruebas automatizadas ejecutadas mediante `npm test`. |

## 4. Flujo de una decisión manual

1. El usuario selecciona el modo por turnos.
2. El simulador prepara un contexto independiente para cada gobierno activo mediante `buildManualPrompt` y `summaryForAI`.
3. El usuario copia cada situación a una conversación externa separada.
4. El modelo devuelve una propuesta JSON. También se pueden preparar decisiones con controles de la interfaz.
5. `parseManualJSON` y `validateManualDecision` comprueban estructura, opciones, tipos y límites.
6. Las decisiones se guardan por separado en el turno pendiente. Una puede quedar guardada mientras se espera la otra.
7. Cuando todos los gobiernos que necesitan responder tienen una decisión válida, el usuario ejecuta el turno.
8. El motor valida y ejecuta las acciones posibles, actualiza el estado y registra resultados.

Los consejos ciudadanos y las comunidades extintas no necesitan una respuesta externa.

### Validación de la respuesta

La validación manual exige, entre otras reglas:

- Un objeto JSON, no texto libre.
- Valores permitidos para `priority`, `build` y `stance`.
- Un campo `reason` de texto no vacío.
- Cantidades enteras entre 0 y 25 para campos de recursos.
- Un booleano real para `acceptAid`, cuando se incluye.
- Un texto de hasta 480 caracteres para `objective`.
- Un mensaje de hasta 1200 caracteres.
- Un máximo de cuatro acciones físicas por turno, cada una validada.

Los campos opcionales omitidos pueden recibir valores predeterminados; los tipos incorrectos o límites excedidos se rechazan.

## 5. Motor y acciones físicas

El motor conserva el estado de ambas civilizaciones y aplica reglas de supervivencia, trabajo, recursos, construcción, ecología, fauna, sociedad y contacto. La interfaz visual representa ese estado, pero no es una fuente independiente de resultados.

Las primitivas validadas en `public/actions.js` incluyen:

- `construct`: iniciar una construcción permitida si hay materiales y un sitio válido.
- `work_on`: priorizar una construcción incompleta existente.
- `survey`: asignar exploración hacia una dirección admitida.
- `harvest`: recolectar un recurso de una zona conocida y con existencias.
- `ration`: modificar las proporciones de consumo dentro de límites.
- `animal`: solicitar una interacción con un animal identificado.
- `bridge`: iniciar la construcción del puente, sujeta a materiales y trabajo.

Una acción válida puede no producir el resultado solicitado si faltan trabajadores, materiales, recursos, terreno o condiciones. La crónica debe distinguir entre una orden, una operación ejecutada y un resultado efectivo.

El campo `objective` permite expresar metas estratégicas, pero no convierte automáticamente una idea en una capacidad del motor. Las propuestas sin una acción implementada permanecen como intención textual.

## 6. Tiempo, estado y persistencia

El modo manual utiliza turnos de seis horas. El estado incluye día, hora, semilla y estado del generador pseudoaleatorio, clima, eventos y las dos civilizaciones.

El formato actual se identifica como `version: 2`; la interfaz utiliza almacenamiento local del navegador. Las partidas exportadas pueden trasladarse mediante archivos JSON. Este flujo no utiliza una base de datos central para sincronizar partidas entre navegadores.

`isValidSaveState` comprueba la estructura central y las decisiones manuales pendientes sin mutar la partida recibida. Si una carga local no puede validarse, `loadInitialSave` crea un mundo nuevo y conserva el contenido incompatible como copia de recuperación.

El usuario debe exportar una copia si quiere conservar o trasladar una partida fuera de ese navegador. No se debe asumir que la simulación continúa avanzando cuando la página está cerrada.

## 7. Integraciones y seguridad

El flujo manual no necesita API keys, PIN ni llamadas de servidor para obtener decisiones: el usuario transporta el texto entre el simulador y el proveedor que elija.

El repositorio también contiene `netlify/functions/decide.mjs`, una integración opcional con OpenAI y Gemini. En ese camino, las credenciales se leen desde variables de entorno del servidor; no deben incluirse en archivos públicos ni en el navegador. La existencia de esa función no significa que el modo manual la utilice.

La función comprueba método HTTP, configuración, PIN, tamaño de solicitud y proveedor. Netlify configura encabezados de seguridad básicos y un límite de solicitudes para la función. Estos controles no equivalen a autenticación completa de usuarios ni sustituyen una revisión de seguridad antes de abrir el servicio al público.

## 8. Pruebas y desarrollo local

Requisitos declarados en `package.json`: Node.js 20 o superior.

- Pruebas: `npm test`.
- Servidor local: `npm run serve`.
- Netlify ejecuta `npm test` como comando de build y publica `public`.

Las pruebas actuales cubren, entre otros aspectos, aislamiento de información, reglas del motor, validación de decisiones manuales, turnos pendientes y validación/recuperación de partidas. La cobertura debe ampliarse con los sistemas nuevos; las pruebas no demuestran por sí solas que todas las trayectorias posibles estén verificadas.

## 9. Límites conocidos

- La procedencia de una respuesta pegada manualmente no puede autenticarse.
- Una propuesta estratégica no implementada no se ejecuta.
- El guardado local no sincroniza partidas entre usuarios o dispositivos.
- La integración API opcional tiene requisitos y riesgos operativos distintos del modo manual.
- Las pruebas cubren casos concretos, no todas las trayectorias posibles de una simulación emergente.
- Las mecánicas experimentales deben revisarse junto con su implementación y pruebas antes de presentarse como capacidades estables.

## 10. Criterio para futuras contribuciones

Las mejoras del motor deben incluir validaciones y pruebas que demuestren sus efectos. La interfaz debe reflejar hechos del estado, no narraciones no verificadas. Los cambios de formato de guardado deben incluir compatibilidad o una estrategia explícita de migración y recuperación. Las integraciones externas deben mantener credenciales fuera del cliente y documentar costos, límites y requisitos.

Para el proceso de contribución, consultar [CONTRIBUTING.md](../CONTRIBUTING.md) cuando esté disponible.
