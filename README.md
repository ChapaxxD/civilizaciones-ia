# Civitas Lab — simulación experimental de civilizaciones e IA

Civitas Lab es un entorno experimental de simulación de **dos civilizaciones humanas**. Sus territorios comienzan aislados y el puente que permite el contacto se habilita en el día 21. El motor modela supervivencia, recursos, ecología y relaciones; no existe un desenlace predeterminado.

El proyecto permite explorar dos modalidades: una demostración basada en reglas y otra en la que dos modelos de IA toman decisiones a nivel de gobierno. No pretende demostrar por sí solo que un modelo sea superior a otro: los resultados dependen de las reglas, el estado inicial, los eventos aleatorios y las respuestas de los modelos.

## Características

- Escenario isométrico **3D** interactivo con Three.js, dos territorios, río, puente, vegetación, viviendas, cultivos y habitantes animados.
- Habitantes con sed, hambre, salud, felicidad, envejecimiento, trabajos, nacimientos, mortalidad y construcción gradual.
- Recursos por civilización: alimentos, agua, madera y piedra; seis edificios y distintos puestos de trabajo.
- **Seis biomas por territorio**, descubrimiento mediante exploración, reservas naturales limitadas, regeneración de bosques y fuentes de agua, piedra no renovable y pérdida de fertilidad.
- Sequías persistentes, tormentas y encuentros aleatorios con fauna peligrosa.
- Decisiones registradas y validadas, evolución día por día, velocidad ajustable, pausa, exportación e importación JSON.
- Persistencia local en el navegador y gráfico histórico de población.

## Modos de simulación

1. **Demostración:** decisiones mediante lógica basada en reglas. No utiliza APIs ni representa personalidades o comportamientos reales de modelos.
2. **IA real:** OpenAI y Gemini toman una decisión por día a nivel de gobierno mediante Netlify Functions. Ambos reciben el mismo estado previo al turno y no observan la decisión del otro antes de responder.

Los habitantes son entidades calculadas por el motor de simulación; **no son agentes LLM individuales**. Esta distinción es importante al interpretar los resultados.

## Requisitos

- Node.js 20 o superior para ejecutar las pruebas.
- Navegador moderno.
- Conexión a Internet para cargar Three.js desde jsDelivr.
- Python 3, opcional, para iniciar el servidor estático local.

## Ejecutar localmente

Clonar el repositorio e instalar Node.js 20 o superior. No hay un paso de instalación de dependencias npm para la versión actual.

Ejecutar las pruebas:

```bash
npm test
```

Iniciar el servidor local:

```bash
npm run serve
```

Abrir [http://localhost:8000](http://localhost:8000). La demostración local funciona sin claves de proveedor.

## Configurar el modo IA real en Netlify

1. Importar `ChapaxxD/civilizaciones-ia` como proyecto desde GitHub.
2. Publicar la carpeta `public`; la configuración está definida en `netlify.toml`.
3. En el panel de Netlify, configurar estas variables de entorno con alcance para Functions:
   - `OPENAI_API_KEY`: clave privada de OpenAI.
   - `GEMINI_API_KEY`: clave privada de Gemini.
   - `SIM_ACCESS_PIN`: PIN de acceso largo y no reutilizado.
   - `OPENAI_MODEL`: opcional; predeterminado `gpt-6-luna`.
   - `GEMINI_MODEL`: opcional; predeterminado `gemini-2.5-flash`.
4. Volver a desplegar el sitio. En la aplicación, seleccionar **Conectar IA** e ingresar el PIN. Nunca ingresar las claves API en el navegador.

**Costos y seguridad:** las solicitudes a proveedores pueden generar cargos. Las claves deben permanecer en variables de entorno del servidor. El PIN compartido y el límite por IP son controles básicos, no autenticación robusta ni protección completa contra abuso o costos inesperados. Para un despliegue público se necesitan controles adicionales, como autenticación individual, cuotas globales, monitoreo y límites de gasto.

Las partidas se guardan en el `localStorage` del navegador. No existe persistencia centralizada y la simulación no continúa cuando la aplicación está cerrada.

## Arquitectura

| Archivo | Responsabilidad |
| --- | --- |
| `public/engine.js` | Estado del mundo y reglas de simulación |
| `public/world.js` | Escena y representación visual Three.js |
| `public/main.js` | Interfaz, flujo de simulación y partidas locales |
| `netlify/functions/decide.mjs` | Solicitudes server-side a proveedores de IA |
| `tests/` | Pruebas automatizadas |

Más detalles: [documentación de arquitectura](docs/architecture.md).

## Pruebas

Ejecutar `npm test` para correr la suite automatizada del motor. Las pruebas actuales cubren aislamiento, supervivencia, exploración, agotamiento de recursos, sequías, fauna y diplomacia. La cantidad de pruebas puede evolucionar a medida que se amplíe la cobertura.

## Contribuir

Las contribuciones son bienvenidas. Antes de trabajar en cambios grandes, abrir un issue para conversar el alcance. Consultar [CONTRIBUTING.md](CONTRIBUTING.md) para preparar el entorno, ejecutar pruebas y enviar un pull request.

Para reportar vulnerabilidades, seguir la [política de seguridad](SECURITY.md); no publicar detalles sensibles en issues públicos.

## Licencia

Este proyecto se distribuye bajo la licencia [MIT](LICENSE).
