# Civitas Lab — laboratorio de simulación de civilizaciones e IA

Entorno experimental de simulación emergente de **dos civilizaciones humanas**. Sus territorios comienzan aislados. El contacto requiere construir físicamente un puente con recursos y trabajadores; no se activa automáticamente por llegar a un día específico. El motor aplica reglas de supervivencia; no existe un desenlace predeterminado. Los modelos proponen decisiones de gobierno, pero el motor decide qué efectos físicos son posibles. Los habitantes **no son agentes LLM individuales**.

El proyecto permite comparar estrategias bajo condiciones observables; por sí solo no demuestra superioridad de un proveedor. Eventos aleatorios, condiciones iniciales y decisiones externas pueden influir en los resultados.

## Funcionalidades de Civitas Lab v0.1

- Escenario isométrico **3D** interactivo con Three.js (cámara con órbita y zoom), dos territorios, río, puente, vegetación, viviendas, cultivos y personas animadas.
- Habitantes con sed, hambre, salud, felicidad, envejecimiento, trabajos, nacimientos, mortalidad y construcción gradual.
- Recursos por civilización: alimentos, agua, madera y piedra; 6 edificios y distintos puestos de trabajo.
- **Seis biomas por territorio**, con descubrimiento real por exploradores, reservas naturales limitadas, regeneración lenta de bosques y fuentes de agua, piedra no renovable, pérdida de fertilidad y búsqueda de alimentos.
- Sequías persistentes, tormentas y encuentros aleatorios con fauna peligrosa; decisiones de exploración y vigilancia afectan el riesgo.
- El mapa 3D inicial se amplió: los exploradores se internan en bosques, cordilleras, lagunas y tierras salvajes. Las zonas aparecen cuando se descubren, y la reserva conocida se muestra por civilización.
- Decisiones registradas y validadas, evolución día por día, velocidad ajustable, pausa, exportación e importación en JSON.
- Persistencia local en el navegador y gráfico histórico de población.
- Tres modos disponibles:
  1. **Demostración**: decisiones por reglas, sin API ni atribución a modelos reales.
  2. **Por turnos/manual**: elegís los nombres de los dos modelos (por ejemplo Claude y DeepSeek, o cualquier otra combinación), copiás el contexto de cada civilización al chat externo correspondiente, pegás las decisiones JSON y ejecutás el turno sin conectar una API. Los nombres se pueden cambiar con «Elegir IAs» y se conservan al exportar/importar partidas. El simulador no puede verificar qué modelo generó cada JSON.
  3. **IA mediante API (opcional)**: integración del servidor con OpenAI y Gemini a través de Netlify Functions. Requiere credenciales y controles de costos. Las decisiones son simultáneas y se basan en el mismo estado anterior al turno.

## Inicio rápido (sin API)

Requisitos: Node.js 20 o superior y Python 3 para iniciar el servidor local. La visualización necesita acceso a Internet para cargar Three.js desde jsDelivr.

```bash
git clone https://github.com/ChapaxxD/civilizaciones-ia.git
cd civilizaciones-ia
npm test
npm run serve
```

Abrí http://localhost:8000, elegí cómo llamar a los dos gobiernos (el primer acceso muestra la configuración, sin imponer modelos concretos), activá **Modo por turnos** y generá la situación para cada gobierno. Pegá cada situación en una conversación externa, copiá la respuesta JSON al simulador y ejecutá el turno cuando estén listas las decisiones requeridas. Podés exportar e importar una partida JSON para continuar en otra sesión; el almacenamiento local no sincroniza navegadores.

**No hace falta contratar ni configurar una API para usar el modo manual.** Los nombres son etiquetas de gobierno: el modo automático por API, cuando se habilita expresamente, sigue limitado a OpenAI y Gemini y no se conecta a otros proveedores por cambiar el nombre.

## Experimento reproducible de referencia

Para comprobar el motor sin inventar resultados de IA, incluimos un ejemplo del **primer turno de seis horas** con la semilla `34791`, dos decisiones humanas de prueba, estados exportables y hashes verificables:

```bash
npm run demo:generate
npm run demo:verify
```

Seguí la [guía paso a paso del ejemplo](examples/reproducible-first-shift/README.md) para importar la partida, guardar una decisión pendiente y observar el primer turno. La [plantilla de bitácora](examples/reproducible-first-shift/EXPERIMENT_LOG_TEMPLATE.md) permite después realizar una **comparación real** entre modelos externos, conservando sus prompts y respuestas.

**Los archivos de decisiones incluidas en el ejemplo son pruebas redactadas por humanos, no salidas de Claude, ChatGPT ni Gemini.**

## Experimentos automáticos sin API comercial

Además de la modalidad manual, existe un **agente local** que consulta a dos modelos de Ollama (por ejemplo Qwen3 4B contra Gemma3 4B), valida las respuestas con las reglas de Civitas Lab, ejecuta automáticamente turnos de seis horas y guarda partidas e informes para importar al simulador. No automatiza servicios web de ChatGPT, Claude o Gemini.

```bash
ollama pull qwen3:4b
ollama pull gemma3:4b
npm run experiment:local -- --model-a qwen3:4b --model-b gemma3:4b --turns 4 --out experiments/ensayo-001
```

Consultá la [guía del agente local para Windows](docs/LOCAL_AI_AGENT.md) para instalación, reanudación, limitaciones y cómo ver la partida resultante. Requiere descargar los modelos y usar recursos de la PC, pero no incurre en consumo de APIs comerciales.

## Coordinador de modelos · Ollama + Gemini (experimental)

El agente puede asignar **un proveedor distinto a cada civilización**, por ejemplo un modelo local de Ollama frente a la **API oficial de Gemini**. El sistema guarda decisiones, prompts, métricas y el archivo `state.json` que se puede importar en el sitio público. No navega automáticamente las cuentas personales de ChatGPT/Gemini.

```powershell
npm run experiment:coordinate -- --provider-a ollama --model-a qwen3:4b --provider-b gemini --model-b gemini-3.5-flash-lite --turns 2 --max-gemini-calls 4 --allow-gemini --out experiments/qwen-gemini-001
```

Gemini requiere `GEMINI_API_KEY` local y confirmación previa del **Free Tier y su facturación en Google AI Studio**. Limitar las llamadas evita exceso de solicitudes, pero **no garantiza ausencia de cargos** en proyectos de pago. También pueden utilizarse dos modelos locales sin clave.

Ver [guía del coordinador multilateral](docs/EXPERIMENT_COORDINATOR.md) y [agente exclusivamente local](docs/LOCAL_AI_AGENT.md).

## Documentación para desarrolladores

- [Arquitectura y límites de la simulación](docs/ARCHITECTURE.md)
- [Guía de contribuciones](CONTRIBUTING.md)
- [Política de seguridad](SECURITY.md)
- [Licencia MIT](LICENSE)
- [Protocolo experimental manual](docs/EXPERIMENT_PROTOCOL.md)
- [Revisión preliminar de seguridad y controles pendientes](docs/RELEASE_SECURITY_REVIEW.md)
- [Verificaciones y límites de la primera release](docs/RELEASE_CHECKLIST.md)
- [Notas de Civitas Lab v0.1.0](docs/RELEASE_NOTES_v0.1.0.md)
- [Informe de preparación y bloqueos pendientes](docs/RELEASE_READINESS_REPORT.md)
- [Historial de cambios](CHANGELOG.md)
- [Dependencias y atribuciones de terceros](docs/THIRD_PARTY_NOTICES.md)
- [Candidatura Anthropic — criterios oficiales y evidencias](docs/ANTHROPIC_APPLICATION_READINESS.md)

## Publicación con Netlify

1. Importar `ChapaxxD/civilizaciones-ia` como proyecto Netlify desde GitHub.
2. Configuración del sitio: `netlify.toml` ejecuta `npm test` como comando de build y publica la carpeta `public`.
3. La vista 3D funciona sin claves API, pero requiere Internet para cargar Three.js desde jsDelivr.
4. El modo API está **deshabilitado por defecto en el servidor**. Solo si un administrador decide activarlo, debe configurar `SIM_ENABLE_API=true` y estas variables de entorno **en el panel de Netlify** con alcance Functions:
   - `OPENAI_API_KEY` (secreto)
   - `GEMINI_API_KEY` (secreto)
   - `SIM_ACCESS_PIN` (PIN privado, largo y no reutilizado)
   - `OPENAI_MODEL` (opcional; predeterminado `gpt-6-luna`)
   - `GEMINI_MODEL` (opcional; predeterminado `gemini-2.5-flash`)
5. Redeploy tras configurar las variables y la activación explícita. En la web pulsar **Conectar IA** y escribir el PIN, nunca las API keys. Sin `SIM_ENABLE_API=true`, el servidor rechaza todas las solicitudes POST con 503 y no llama a los proveedores. No habilitarlo en un sitio público sin autenticación individual y límites globales de gasto.

⚠️ Las API pueden generar costos. El PIN ofrece una barrera básica, no autenticación de alto nivel; usá un PIN largo y límites de consumo en los proveedores. El sitio guarda partidas en **localStorage de cada navegador**, no en una base central ni continúa simulando cuando está cerrado. El modo IA no sustituye el control de costos ni la autenticación robusta para usuarios públicos.

## Diseño de la simulación

- Decisiones del gobierno: asignación efectiva del trabajo, tipo de construcción, posición ante el otro pueblo, ofertas y mensajes diplomáticos tras el contacto. Ambas IA eligen sobre el **mismo estado preturno**, nunca una después de observar la decisión del otro.
- Las personas se desplazan visualmente y realizan tareas asignadas. El motor calcula necesidades y productividad; no son agentes LLM individuales en esta fase.
- La interacción se habilita cuando la construcción del puente termina. Comercio requiere consentimiento y recursos; incursiones pueden fallar y deterioran relaciones.
- No se programan alianzas, tratados ni resultados particulares. Las mecánicas de esta fase son limitadas: para que surjan tecnologías, instituciones o comportamientos más complejos necesitaremos ampliar las acciones físicas posibles del mundo. No afirmar lo contrario.
- El modo demostración es **idéntico en lógica** para ambas civilizaciones; diferencias pueden surgir de eventos aleatorios, no de una personalidad simulada de ChatGPT o Gemini.

## Pruebas de desarrollo

Tests del motor: `npm test` (11 pruebas de aislamiento, supervivencia, exploración, agotamiento de recursos, sequías, fauna y diplomacia). Se ejecutan también como comprobación del despliegue en Netlify.

Servidor local (sin API): desde la raíz ejecutar `python -m http.server 8000 --directory public` y entrar en `http://localhost:8000`.

Archivos principales: `public/engine.js` (mundo y reglas), `public/world.js` (escena Three.js), `public/main.js` (interfaz y partida), `netlify/functions/decide.mjs` (puente seguro a API).

## Próximos pasos

- Reproducción determinista, mapas variables, simulación de estaciones, agua sobre terreno real, sistema de necesidades y transporte más profundo.
- Motor composicional de acciones, memoria intersocietaria, diálogo/diplomacia y políticas emergentes; terreno editable, caminos, canales, tecnología e instituciones.
- Persistencia multiusuario en servidor y reproducción de decisiones por token para comparar ejecuciones de modelos.

## Flujo de cambios sin gastar despliegues de producción

**Importante:** los despliegues de producción de esta cuenta tienen un costo indicado por el propietario de **15 créditos**. No enviar commits de desarrollo a `main` ni fusionar un pull request sin autorización expresa.

1. Partir de `main` creando una rama `preview/<nombre-de-la-mejora>`.
2. Implementar y probar allí todos los cambios necesarios.
3. Abrir un **pull request en borrador** de esa rama hacia `main`. Netlify debería generar un **Deploy Preview** del PR (si esta función está habilitada en el sitio).
4. Abrir la URL `https://deploy-preview-<numero-pr>--civilizaciones-ia.netlify.app` una vez que Netlify indique que está publicada; la URL es solo un patrón y hay que confirmar el enlace real del PR.
5. Repetir pruebas y correcciones en la **misma rama y mismo PR**. Nunca fusionar automáticamente.
6. Fusionar en `main` **solo después de que el propietario haya aprobado** los cambios y el gasto del despliegue de producción.

La página distingue un Deploy Preview con una franja amarilla `VISTA PREVIA`. No se muestra en producción. Si Netlify no genera un Deploy Preview, comprobar que GitHub está conectado y los Deploy Previews están habilitados. **La facturación efectiva depende del plan y configuración de Netlify**; verificarla en el panel y no asumir que todos los tipos de preview son gratuitos.

## Autonomía ciudadana (Deploy Preview, pendiente de aprobar)

- Cada habitante tiene personalidad, confianza individual en el gobierno y memoria breve.
- Puede negarse a trabajar, protestar y, si se habilita el puente, emigrar por mejores condiciones.
- La pérdida sostenida de legitimidad puede causar una sustitución del gobierno IA por un consejo ciudadano.
- Las IA pueden seleccionar enfoques cívicos (diálogo, apoyo material, coerción o neutralidad); tienen consecuencias y no garantizan el apoyo.
- La administración ciudadana usa agentes **basados en reglas y estado**, no una llamada a un LLM por habitante. El cambio de autoridad es una posibilidad mecánica, no un evento programado.
- El experimento puede dejar de ser gobernado por la IA si pierde el mandato ciudadano: en ese caso el consejo toma decisiones mediante reglas y ya no se factura una llamada para esa sociedad.

## Asistencia mutua (Deploy Preview, pendiente de aprobación)

- Tras habilitarse el puente, cualquiera de las comunidades puede pedir alimentos y agua; el otro gobierno conoce la petición al siguiente turno, no antes.
- Se permiten donaciones unilaterales, sin intercambio de mercancías. El donante decide voluntariamente y sólo puede ceder existencias reales; el destinatario puede aceptar o rechazar.
- Las acciones humanitarias y su resultado quedan en la crónica, sin crear recursos mágicamente ni impedir extinciones.
- Ajuste de realismo demográfico: los recién nacidos no trabajan y envejecen correctamente, las viviendas incompletas no cuentan como alojamiento y la natalidad diaria es mucho más moderada.
- Mayor recarga fluvial para permitir crecimiento sostenible bajo buenas decisiones, con agotamiento y sequías todavía posibles.
- La distribución de bienes requiere que ambas sociedades mantengan habitantes vivos. Una población extinta no revive por recibir ayuda.

## Modo por turnos, sin API (Deploy Preview)

- En el simulador seleccioná `⌨ Modo por turnos`; el tiempo se detiene y se muestra un panel con ChatGPT y Gemini.
- Para cada sociedad pulsá `Copiar situación`, pegá el texto en **una conversación separada** con ChatGPT o Gemini y pedile una única decisión en JSON.
- Pegá el JSON en el panel y pulsá `Interpretar respuesta JSON`; también podés seleccionar las decisiones con controles clickeables, sin copiar JSON.
- Pulsá `Guardar decisión` en cada civilización y `Ejecutar 1 día` cuando estén completas. La misma situación preturno se usa para las dos consultas.
- Los gobiernos reemplazados por un consejo ciudadano no requieren respuesta externa. Si una comunidad desaparece tampoco requiere decisión.
- No hay claves, PIN ni consumo de API. Los chats de cada proveedor pueden estar sujetos a sus propios límites de uso.
- **Transparencia:** el simulador no verifica la identidad ni la procedencia de los textos pegados; las decisiones figuran como `CONSULTA MANUAL`, no como llamada API verificada.
- Cada turno avanza **un día**, no automáticamente. Las decisiones y la partida se guardan en este navegador y se pueden exportar.

## Turnos de seis horas (Deploy Preview experimental)

- El modo `⌨ Modo por turnos` avanza 00:00→06:00→12:00→18:00→00:00. Cuatro decisiones por gobernante y día cuando ambas IA gobiernan.
- La producción, el consumo, los riesgos, el progreso de obras y la evolución individual se calculan proporcionalmente: cuatro turnos NO equivalen a cuatro días.
- El clima se decide al comenzar cada día y dura las cuatro fases. Natalidad e historial demográfico se consolidan una vez por día.
- Cada turno puede cambiar prioridades, política social, construcción y postura exterior; o usar `↺ Mantener estrategia anterior`, que no repite automáticamente donaciones ni mensajes antiguos.
- El campo `Objetivo estratégico libre` registra las ideas complejas del gobernante y las transmite en el contexto del siguiente turno. **No ejecuta ideas sin acciones físicas implementadas**.
- Hasta habilitar el puente, el resumen de una IA no revela información privada del otro pueblo. Las órdenes de ambas se deciden sobre el mismo estado previo a cada turno.
- Se conservan los modos demostración (día completo) y API (día completo) como implementaciones anteriores. En futuras iteraciones las API podrán utilizar también `advanceShift` para igualar condiciones.

## Motor composicional de acciones (primer bloque experimental, Deploy Preview)

Por cada turno de seis horas, las IA pueden proponer hasta cuatro acciones físicas en el campo `actions`:

- `{ "type":"construct", "kind":"farm" }`: inicia una edificación si existe madera/piedra suficiente; la construcción se completa con trabajo real y lleva varios turnos.
- `{ "type":"survey" }`: prioriza la exploración y consume tiempo de los exploradores reales.
- `{ "type":"harvest", "resource":"water", "zone":"river" }`: redirige un trabajador existente para recolectar de una zona descubierta con existencias finitas; no inventa recursos.
- `{ "type":"ration", "food":0.8, "water":0.9 }`: reduce las raciones, con consecuencias físicas de hambre y sed.

Una acción puede fallar por falta de materiales, trabajadores, recursos o conocimiento del territorio, y queda registrada en la crónica. Las acciones puntuales no se repiten automáticamente al mantener estrategia. `objective` conserva metas abiertas, pero el motor nunca afirma haber construido infraestructuras no implementadas.

**Límite actual:** este conjunto no modela todavía tecnología, ganadería, medicina, transporte, cultivos por parcela o leyes complejas. Es una base para ir agregando primitivas verificables sin guionizar acontecimientos.

### Editor de órdenes compuestas del panel de turnos
El panel de ChatGPT y el de Gemini incluyen un editor de acciones con botones **+ Construir**, **+ Explorar**, **+ Recolectar** y **+ Racionar**. Cada botón añade un objeto JSON modificable. También se puede pegar directamente una respuesta completa del modelo; el campo `actions` se traslada al editor. Antes de guardar se validan tipo, materiales, zona y cifras (máximo cuatro acciones por turno).

### Automatización de decisiones — separación de transportes y modelos

El motor físico no depende del medio que entregue una decisión. En modo manual el usuario traslada JSON desde ChatGPT/Gemini. En modo API la función Netlify consulta a los proveedores. Telegram puede actuar como coordinador (enviar la situación y recibir decisiones), pero no habilita por sí solo el uso automatizado de una cuenta personal de ChatGPT como si fuera una API. Para completar el circuito sin API comercial hay opciones de modelos locales u ofertas gratuitas de desarrolladores, sometidas a sus cuotas y condiciones. Ningún bot intentará extraer automáticamente respuestas de la interfaz web de ChatGPT.

## Panel de proyectos y resultados — compatibilidad con partidas guardadas

- Cada sociedad muestra **Obras y proyectos** con el progreso físico que ya tiene cada edificio en `buildings[].progress`; no depende de las explicaciones de la IA. Los edificios antiguos se muestran automáticamente, aunque no tengan fecha de inicio.
- **Resultados reales del último turno** distingue operaciones ejecutadas, terminaciones y hechos del motor, además del saldo neto de comida, agua, madera y piedra. Los saldos incluyen producción, consumo y materiales gastados: no deben interpretarse como producción bruta.
- Los reportes nuevos se incorporan a `lastTurnReport` y se guardan hasta 32 turnos en `turnReports` para el futuro historial. Una partida guardada antes de esta mejora simplemente tendrá el panel de resultados vacío hasta avanzar un turno.
- **No se cambia el formato versión 2 ni la clave `civitas-save-v2`.** No hay reinicio ni pérdida de progreso al actualizar el Deploy Preview dentro del mismo navegador y origen. Exportar JSON antes de actualizar sigue siendo recomendable.

## Nueva visualización 3D (Preview visual)

- Módulos de arte `public/visuals.js` y `public/visual-state.js`. Humanos con variaciones visuales, herramientas por oficio y animaciones de trabajo; árboles, rocas, arbustos y fauna ambiental modelados con volúmenes suaves.
- La escena lleva los constructores a edificios **realmente incompletos**, mineros hacia la cantera, agricultores a granjas completadas y exploradores a biomas descubiertos o pendientes. Los que protestan no aparecen realizando trabajo. Se muestran obras por fases: cimientos, estructura, muros y terminaciones. El marcador de obra usa `buildings[].progress` real.
- La escena refleja clima (nubes y lluvia), horas (iluminación matutina, vespertina y nocturna), regeneración/agotamiento de arbolado y contacto mediante el puente.
- Botones de enfoque en ChatGPT, Gemini o ambos, además de un panel de actividad por rol. El estado original de la partida no se modifica al renderizar.
- **Limitación explícita:** los animales son ambientación gráfica en zonas donde existe fauna. Todavía no son entidades individuales persistentes, domesticables, con crianza ni salud propia. Las agresiones físicas existentes se calculan mediante el motor ecológico, no por la animación de un lobo concreto.
- No se reemplaza el esquema del guardado: `version:2` y `civitas-save-v2` siguen iguales. Se puede continuar con la misma partida y navegador.

### Legibilidad y observación (Preview)
- Se ajustaron la iluminación y la niebla, reduciendo el aspecto lavado del escenario lluvioso.
- Cámara focalizada por sociedad con zoom real, controles `＋ / －` y botón para mostrar u ocultar **Obras y tareas**.
- Las etiquetas en el mapa se generan a partir de construcciones reales en curso y trabajos activos, no a partir del texto de las IA. Se actualizan al avanzar turno y permiten inspeccionar obras.
- Los controles gráficos no alteran ninguna variable de recursos, habitantes, decisiones o guardados.

## Fauna individual persistente en el Deploy Preview
- Animales con identificador, especie, edad, sexo, salud, hambre, sed, miedo, confianza, ubicación, estado (salvaje, cautivo, habituado) y recuerdos breves.
- Los individuos se crean determinísticamente en cada territorio y se conservan en la misma partida, también para guardados antiguos sin campo `fauna`; la migración no modifica edificios ni recursos históricos.
- Las órdenes `{type:"animal",animalId:"...",verb:"help"}` usan exploradores, tiempo y recursos reales. Verbos: `observe,feed,help,tend,hunt,capture,release,scare`. Las capturas, ayudas y cacerías no están garantizadas.
- Cautiverio no significa domesticación: la confianza y el miedo deben evolucionar para que un individuo llegue a habituarse. No existe todavía cría selectiva ni domesticación genética.
- Animales tienen ciclo de vida, mortalidad y reproducción probabilística condicionada; los lobos individuales representan el riesgo para exploradores, sin dobles ataques imaginarios del bioma.
- La escena 3D muestra **únicamente** fauna viva y conocida, actualizada desde el estado persistente; se puede hacer clic en un animal y ver sus características y su ID para decisiones.
- El panel muestra fauna de cada pueblo y el modo manual incluye controles para preparar interacciones. El resumen enviado a cada IA no revela especies ocultas ni información del vecino antes del puente.

- Animales heridos se ven más bajos y se mueven más despacio; la postura depende del estado físico persistente.

## Informes semanales para ChatGPT y Gemini

- Un informe por civilización para cada semana simulada: días 1–7, 8–14, 15–21, etc. Acceso desde **Informes semanales de gobierno**.
- Botones separados **Copiar informe**, **Descargar .md** y **Descargar JSON** para enviar el resumen a la conversación dedicada a cada IA.
- Incluyen tendencias diarias, recursos, salud, bienestar, situación de habitantes, proyectos, fauna *conocida*, zonas exploradas, decisiones y resultados del motor cuando están disponibles.
- Al finalizar los días 7, 14, 21... se guarda una **fotografía histórica inmutable** de cada aldea en `state.weeklyArchives` y por tanto dentro del JSON exportado de la partida. Si el usuario ya había superado una semana antes de actualizar, el sistema solo describe registros realmente retenidos; no introduce recursos actuales dentro de un informe viejo.
- El motor conserva 32 informes detallados de turno, 180 fotografías diarias y 240 eventos. Si falta un registro de una semana antigua, el informe lo declara sin inventar hechos ni atribuir producción bruta a saldos netos.
- Los informes **NO incluyen datos privados del pueblo rival**, y no sustituirán al JSON de consulta de cada turno. No cambian el `version:2` ni la clave de guardado, ni requieren reiniciar la partida.

## Coherencia visual de la simulación — capa estrictamente de lectura
- `visual-state.js` determina **lugares realmente accesibles** y trabajadores aptos a partir de recursos y oficios de `state.civilizations`, no a partir de narraciones de las IA. Si se agota la piedra o la madera, ya no aparece el ciudadano extrayendo ese recurso como si hubiera existencias; un constructor no trabaja en una obra inexistente.
- Las tareas son **asignaciones**, no pruebas de producción final; el informe real del turno registra recursos netos y hechos. La distinción se explica en la interfaz. Los ciudadanos que protestan o rechazan trabajo no cuentan como activos.
- El bosque y las canteras visibles corresponden a regiones conocidas y el número representativo de árboles/rocas disminuye con `zone.stock / zone.max`. Se retiran árboles/rocas estáticos que mostraban recursos fuera de zonas descubiertas. **Una roca visible es una representación aproximada de una reserva, no una unidad exacta.**
- El depósito de cada aldea usa la cantidad real de alimento, agua, madera y piedra. Los objetos son bandas, mientras que el HUD da cantidades exactas. Si el recurso es 0, el depósito correspondiente queda vacío.
- Los cultivos aparecen cuando hay agricultores asignados, no porque se haya inventado una granja. Su densidad visual responde al número de agricultores y al suelo; las construcciones solo se muestran si `buildings[]` contiene el edificio y su progreso real.
- Las protestas se muestran con pancartas solo en ciudadanos realmente manifestándose. El usuario puede activar rutas indicativas de asignación sin presentar esas rutas como entregas de materiales confirmadas.
- Cambios **únicamente visuales**, sin cambios en la economía, fauna, decisiones, formato del guardado ni clave `civitas-save-v2`. Continúa la partida existente en el mismo Preview/origen.

## Expansión territorial procedimental · Preview
- Las aldeas conservan un territorio inicial simétrico, pero ahora los exploradores pueden descubrir nuevos sectores sin límite global prefijado. Rumbos: interior, norte o sur.
- Cada sector nuevo se genera determinísticamente desde la semilla del mundo y sus coordenadas: bosques, humedales, llanuras, cordilleras, tierras áridas o estériles. No se garantizan madera, piedra o agua. La piedra no se regenera.
- Descubrir zonas necesita exploradores activos, esfuerzo, tiempo y condiciones ambientales. No se revelan recursos ocultos al gobierno.
- Las construcciones usan suelo realmente conocido; eliminado el límite arbitrario de 24 edificios. Los materiales se consumen como antes y cada región tiene capacidad física local.
- El visor 3D añade nuevos terrenos al descubrirse, con botones Frontera ChatGPT / Frontera Gemini. Los trabajadores ya no están limitados al rectángulo original.
- La fauna de nuevos sectores se integra como individuos persistentes si el entorno permite vida silvestre. Guardado version 2 compatible.
- Los gobiernos pueden incluir acciones de survey con direction north/south/inland. Las acciones harvest y construct aceptan IDs de zonas nuevas (por ejemplo exp-1-p0).
- Limitaciones todavía existentes: las primeras seis zonas iniciales son fijas por compatibilidad y no existe logística real a distancia. El contacto exige construir el puente; ningún crecimiento está garantizado.

## Puente físico y primeras conversaciones (Preview)

- El contacto no se activa automáticamente al llegar al día 21. Cualquiera de las IA puede ordenar una obra física con `{type:"bridge"}`, iniciándola con 8 de madera, 3 de piedra y tiempo de constructores.
- La obra es intencionalmente breve: con al menos un constructor disponible, normalmente necesita 2 turnos manuales de 6 horas. Si hay rechazos de trabajo o faltan recursos no empieza o no progresa.
- Las civilizaciones pueden aportar materiales a una obra ya iniciada. Solo se habilitan relaciones y migración cuando el puente se termina realmente. El visor muestra tablones parciales y luego barandillas.
- El diálogo real se presenta en una sección **Puente y primeras conversaciones**. Solo registra el campo `message` que la IA decidió enviar; el motor NO inventa un saludo, una respuesta ni un acuerdo. Un texto enviado después del contacto se hace visible al otro pueblo en el turno siguiente. Guardar silencio también es posible.
- Cada gobierno recibe en su JSON información pública del puente y mensajes realmente emitidos, pero no datos privados del otro pueblo antes del contacto.
- Las partidas anteriores a la actualización que ya estaban en contacto (día 21 o posterior) mantienen ese vínculo; las que todavía estaban aisladas no sufrirán un contacto por calendario.
- Nueva opción rápida **+ Construir puente** en el editor manual. La decisión sigue siendo de la IA (o del usuario si decide ayudar a probarlo).

## Mensajes diplomáticos extensos y límite explícito
- El campo público `message` admite **1200 caracteres**, incluyendo espacios y signos (en lugar de 230). El nuevo límite se comunica a los dos gobernantes en los prompts manuales, en las instrucciones API y en `messageCharacterLimit` del JSON de turno.
- Las dos áreas de texto son más grandes y tienen un contador accesible en tiempo real. Si una respuesta manual supera 1200, se rechaza con una explicación: **no se trunca silenciosamente**.
- El motor y el historial de mensajes almacenan hasta 1200 caracteres y el proxy API amplió el presupuesto de respuesta para permitir mensajes diplomáticos más desarrollados. Una partida `version:2` anterior sigue siendo válida.

## Buzón privado del desarrollador · Preview
- Las dos IA pueden mandar una nota opcional por turno con `developerNote:{type,title,detail,proposal}`, antes o después del contacto. Categorías: `limitation`, `bug`, `improvement`, `question`. Límites: título 100, detalle 850, propuesta 650 caracteres.
- Cada nota queda en `state.developerInbox` con autor, día, hora y revisión. No es un mensaje diplomático ni una orden física, no cambia el mundo y nunca aparece en el resumen de la otra civilización. El autor puede ver el estado y una respuesta humana en `developerMailbox.reviewReceipts`.
- No se crean notas por una descripción libre de la IA o por la simulación automática por reglas; debe venir un campo estructurado y válido. Las partidas anteriores migran sin reiniciar.
- El usuario puede filtrar, revisar, dejar respuesta, descargar JSON y exportar el buzón para analizarlo fuera del simulador. Cambios de estado no implementan características automáticamente.


## Primera mejora nacida del buzón: priorizar construcciones
- La sugerencia de ChatGPT sobre granjas incompletas se convirtió en la orden `{type:"work_on",buildingId:3}`: los constructores pueden concentrarse durante un turno en una obra existente usando el ID exacto de `own.buildings` o del panel **Obras y proyectos**.
- `construct` continúa creando una obra **nueva** con gasto de madera y piedra; `work_on` **no crea ni vuelve a cobrar** materiales por una obra ya iniciada.
- Los incrementos del progreso de la construcción se guardan con cinco decimales. Antes, redondear a una décima podía eliminar el avance repartido entre varias obras.
- El editor manual permite seleccionar una obra del mismo pueblo y pulsar **+ Priorizar obra**, y la IA recibe los datos estructurados de cada obra con identificador y porcentaje. La simulación muestra a los constructores en el sitio correspondiente.
- No cambia `version:2`, las construcciones existentes, el guardado ni la partida. Al evaluar la mejora, marcá su nota `Implementada` desde el buzón, con respuesta explicativa para que la IA la lea en el próximo JSON.


## Etapa 1 — Gobierno laboral y especialización (Preview)
- Los gobiernos pueden enviar `laborPlan` con las seis claves `farmer,water,wood,stone,builder,explorer` y números enteros >= 0. Son proporciones deseadas del personal apto; se normalizan si cambia la población. Sin plan nuevo se mantiene el elegido antes; `laborPlan:null` vuelve al reparto automático heredado.
- **Sin mínimos impuestos** de comida y agua cuando el gobierno elige un reparto: retirar a todos los agricultores o recolectores afecta de verdad a los suministros, la salud y la confianza. Las personas pueden enfermar, negarse a trabajar o protestar.
- Cada ciudadano conserva experiencia `skills[role]` 0..100; solo aumenta cuando trabaja efectivamente en su oficio. La mejora productiva es gradual y limitada a +20%. Si se lo reasigna, mantiene su conocimiento anterior pero comienza el nuevo oficio sin especialización.
- El motor elige qué ciudadano pasa a cada trabajo procurando mantener los oficios actuales y aprovechar habilidades, sin inventar población. Las dos IA reciben `own.labor` con datos reales (aptos, cuotas aplicadas, experiencia, individuos). El panel de la aldea visualiza la distribución y la capacitación; el editor manual permite pegar el plan opcional.
- **Esta etapa NO implementa todavía robos, homicidios, tribunales, economía procesada ni comercio bilateral contractual**. Se abordarán por sistemas causales y trazables, no como escenas prediseñadas, y sin imponer un resultado a los gobiernos.
- Se conserva `civitas-save-v2` y la versión del guardado para partidas previas. No mergear a main sin aprobación.

## Medición del rendimiento por oficio (Preview)
- Cada turno registra `c.lastLaborReport` y hasta 32 puntos en `c.laborHistory`. Por oficio incluye personal disponible tras negativas a trabajar, producción física real del turno, producción por trabajador, bonificación de experiencia aplicada y experiencia ganada.
- Agricultura informa cosecha de granjas (forraje se distingue del cultivo); agua, madera y piedra incluyen producción habitual más recolecciones dirigidas. Construcción suma puntos porcentuales de obra, y exploración acumula progreso. Se excluyen del rendimiento laboral donaciones, intercambio, caza, consumo y reservas anteriores.
- La información llega a cada IA mediante `own.labor.lastProductivity` y un historial reciente para contrastar estrategias; no revela datos privados del vecino. El panel ofrece valores trazables, no supuestos.
