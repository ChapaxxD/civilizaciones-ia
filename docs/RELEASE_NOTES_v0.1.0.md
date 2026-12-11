# Civitas Lab v0.1.0 — primera versión pública

**Civitas Lab** es un simulador open source de dos civilizaciones que evolucionan bajo el mismo conjunto de reglas de supervivencia, trabajo, construcción y relaciones sociales. Dos modelos externos pueden proponer decisiones de gobierno por turnos de seis horas; el motor valida las propuestas y calcula sus consecuencias sin guionizar resultados.

**English:** Civitas Lab is an open-source, turn-based civilization simulation. Two AI models of your choice can propose government decisions for distinct communities under a shared rules engine. The simulator validates the decisions and computes consequences. Its manual mode works without a paid AI API.

- **Demo pública:** https://civilizaciones-ia.netlify.app/
- **Código y documentación:** https://github.com/ChapaxxD/civilizaciones-ia
- **Licencia:** MIT, con atribución separada para Three.js.

## Qué incluye la versión 0.1.0

- **Gobiernos personalizables:** nombres elegidos por el usuario (Claude, ChatGPT, Gemini, DeepSeek, Grok u otro modelo) que se guardan con la partida. El nombre no certifica al proveedor que produjo una respuesta.
- **Modo manual por turnos de seis horas:** prompts separados para cada civilización, recepción de JSON, decisiones pendientes guardadas, recuperación de partidas y avance cuando están todas las decisiones necesarias.
- **Motor de simulación:** población, recursos, salud, bienestar, clima, biomas, fauna, labores, experiencia, productividad, descanso, fatiga, exploración y obras físicas.
- **Construcción del puente y diplomacia:** las sociedades comienzan sin conocimiento una de otra. El contacto requiere construir una conexión real; después pueden intercambiar mensajes y ayuda.
- **Visualización interactiva 3D:** mundo con cámara, habitantes, estructuras y territorios.
- **Partidas exportables e importables en JSON:** registro local del estado, validaciones y exportación para continuar o comparar ensayos.
- **Ejemplo reproducible de seis horas:** dos decisiones **redactadas por humanos para probar el motor**, estado inicial, prompts, estado con una decisión pendiente, estado resultante y hashes SHA-256. Se incluyen como archivos adjuntos y se regeneran con `npm run demo:generate`.
- **Pruebas y controles:** suite automatizada, pruebas de Chrome, escaneo del historial Git y comprobación de acceso público anónimo.

## Empezar sin contratar una API

1. Abrí https://civilizaciones-ia.netlify.app/ y seleccioná los nombres de ambos gobiernos.
2. Activá **Modo por turnos**.
3. Copiá la situación que corresponde a cada gobierno y consultá en conversaciones externas separadas a los modelos elegidos.
4. Importá la respuesta JSON de cada gobierno y guardá su decisión.
5. Cuando estén completas, ejecutá el turno. Podés exportar la partida para continuar después.

Si preferís partir del ejemplo técnico, descargá el adjunto `initial-state.json` de esta release y seguí la [guía de reproducción](https://github.com/ChapaxxD/civilizaciones-ia/blob/main/examples/reproducible-first-shift/README.md). También están incluidos `after-first-decision.json`, `after-first-shift.json` y `manifest.json`.

## Seguridad y límites

- El **modo manual no requiere PIN, claves API ni pagos a proveedores**. No presupone que el nombre visible coincida con un modelo real.
- El endpoint opcional de IA está **deshabilitado por defecto** y requiere explícitamente `SIM_ENABLE_API=true`. El backend, si se habilitara, solo admite OpenAI y Gemini; cambiar el nombre del gobierno no agrega integraciones API.
- No se debe habilitar una API con credenciales facturables para uso público sin autenticación individual, cuotas y límites de gasto.
- Los datos se guardan localmente en el navegador o archivos exportados; no hay sincronización automática entre dispositivos.
- La visualización 3D carga Three.js desde un CDN externo y requiere conexión.
- Las propuestas estratégicas que no correspondan a acciones implementadas son **ideas**, no eventos físicos ejecutados.
- El ensayo de ejemplo **no contiene salidas de Claude, ChatGPT ni Gemini**; sus decisiones fueron preparadas por humanos para controlar la reproducibilidad del motor.
- Un experimento aislado no constituye una prueba científica de superioridad entre modelos.

## Verificación técnica

La publicación exige que el workflow de release ejecute satisfactoriamente pruebas del motor, escenarios Chrome y generación del ejemplo sobre el commit etiquetado. Los checks de la rama `main` también incluyen escaneo de secretos en el historial Git y prueba de acceso anónimo al sitio.

Los resultados deben consultarse en la pestaña [Actions](https://github.com/ChapaxxD/civilizaciones-ia/actions). Un despliegue automatizado exitoso no sustituye una auditoría independiente ni una evaluación científica.

## Colaboración

El proyecto acepta informes de errores y propuestas mediante [GitHub Issues](https://github.com/ChapaxxD/civilizaciones-ia/issues). Consultá el [protocolo experimental](https://github.com/ChapaxxD/civilizaciones-ia/blob/main/docs/EXPERIMENT_PROTOCOL.md) para registrar prompts, resultados y modificaciones de manera trazable.
