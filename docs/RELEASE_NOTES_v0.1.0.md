# Civitas Lab v0.1.0 — notas de publicación (borrador)

> **Release candidata, todavía no publicada.** Estas notas describen el contenido de `preview/flujo-pruebas` en el commit `ac317ace269caed7a1e68a36c38d4b86a1613504`. No existe aprobación de integrar a `main`, crear el tag `v0.1.0` o anunciar disponibilidad pública. Actualizar el commit y los resultados de pruebas si cambia el candidato.

## Qué es Civitas Lab

Civitas Lab es un simulador abierto de dos civilizaciones que evolucionan bajo reglas físicas compartidas. El usuario puede pedir decisiones a modelos de IA externos y trasladarlas manualmente mediante JSON, sin contratar API ni transferir el control de cada habitante a una IA. El motor decide qué acciones son posibles y calcula sus consecuencias.

**English summary:** Civitas Lab is an experimental open-source civilization simulator. In its turn-based manual mode, external AI models can propose government decisions for two distinct societies under shared simulation rules. The engine validates and applies those decisions, while preserving separate government contexts. No paid model API is required for the manual workflow.

## Funcionalidades incluidas en el candidato

- **Gobierno por turnos de seis horas:** cada civilización recibe su propio contexto; las decisiones se guardan por separado y solo se ejecutan al completar las respuestas requeridas.
- **Reglas y autonomía ciudadana:** habitantes con necesidades, salud, felicidad, relaciones sociales, posibilidades de protesta o negativa al trabajo y evolución del asentamiento. Los habitantes no son agentes LLM individuales.
- **Recursos, producción y trabajo:** alimentos, agua, madera y piedra; especialización por oficios, distribución laboral, experiencia, productividad, cansancio, descanso y proyectos de construcción.
- **Exploración y ecología:** territorios con distintos biomas, recursos naturales, fauna y condiciones ambientales que afectan las decisiones.
- **Contacto físico:** las sociedades permanecen aisladas hasta completar la construcción del puente. El contacto **no** ocurre automáticamente al alcanzar un día fijo.
- **Diplomacia y registro:** mensajes posteriores al contacto, historial de eventos, informes y observaciones para comparar lo que el modelo pidió con lo que el motor ejecutó.
- **Visualización 3D:** mundo interactivo con Three.js.
- **Persistencia local:** exportación e importación de partidas JSON, validación de estados y preservación de decisiones manuales pendientes.

La etiqueta ChatGPT/Gemini de cada civilización identifica un bando en la interfaz; **no certifica qué modelo redactó una decisión pegada manualmente**. Se puede utilizar un modelo externo diferente, documentando esa asignación.

## Inicio rápido

Requisitos de desarrollo: Node.js 20 o superior, Python 3 e Internet para cargar Three.js desde el CDN.

```bash
git clone https://github.com/ChapaxxD/civilizaciones-ia.git
cd civilizaciones-ia
npm test
npm run serve
```

Abrí `http://localhost:8000`, seleccioná **Modo por turnos**, copiá la situación de cada civilización a chats externos independientes, importá sus respuestas JSON y guardá cada decisión. Después de completar las decisiones solicitadas, ejecutá el turno de seis horas. Exportá el JSON para conservar o trasladar la partida.

**Importante:** estos pasos deben ejecutarse sobre la futura release/tag una vez aprobada, no asumir que la rama `main` ya contiene las funcionalidades del candidato.

## Seguridad y alcance de las API

- El **modo manual** no requiere claves de OpenAI ni Gemini.
- El servidor de decisiones por API está **deshabilitado por defecto** y responde 503 a las solicitudes POST si no tiene `SIM_ENABLE_API=true` configurado expresamente.
- Activar esa variable no constituye por sí solo un despliegue seguro para uso público. El PIN compartido y los límites por IP no sustituyen autenticación individual, cuotas globales, alertas y corte efectivo de gasto.
- El código de la función opcional sigue incluido en el repositorio; el bloqueo es una barrera de configuración de servidor, no eliminación del endpoint.

## Pruebas de esta candidata

Evidencia del commit de referencia:

- **187/187 pruebas Node aprobadas**.
- Smoke tests en Chrome: inicialización del mundo 3D, carga de partida guardada y flujo de recuperación de una decisión manual/importación/ejecución de turno.
- GitHub Actions: [run #48769363447](https://github.com/ChapaxxD/civilizaciones-ia/actions/runs/48769363447) — **success**.
- Netlify Deploy Preview: [preview #1](https://deploy-preview-1--civilizaciones-ia.netlify.app/) del commit indicado — estado **ready**. La visibilidad para usuarios externos todavía debe verificarse.

Las pruebas comprueban los escenarios definidos; no constituyen una auditoría integral, una garantía de compatibilidad universal ni una validación científica del comportamiento de modelos.

## Limitaciones conocidas

- La visualización depende del CDN jsDelivr para cargar Three.js; sin esa conexión el modo gráfico puede fallar.
- Los guardados quedan en el navegador local o en el archivo exportado: no existe sincronización automática entre dispositivos ni un backend multiusuario.
- El registro del experimento no exporta íntegramente las conversaciones con modelos externos: prompts, respuestas y cambios manuales deben conservarse por separado.
- Un experimento exploratorio no permite afirmar que un proveedor de IA sea superior.
- La modalidad API comercial queda fuera del alcance del lanzamiento abierto inicial hasta completar las barreras de seguridad y costos.
- La atribución de Three.js está documentada, pero la revisión exhaustiva de derechos y del historial de secretos todavía está pendiente.

## Publicación pendiente

Antes de anunciar `v0.1.0` faltan, como mínimo: aprobación de integración a `main`, revisión humana de licencias/historial y secretos, confirmación de acceso público de la demo Netlify (el sitio registra SSO de equipo), prueba manual final desde un navegador externo y autorización explícita de publicación.

Ver [informe de preparación](RELEASE_READINESS_REPORT.md), [criterios de release](RELEASE_CHECKLIST.md), [protocolo experimental](EXPERIMENT_PROTOCOL.md) y [avisos de terceros](THIRD_PARTY_NOTICES.md).

**Estado:** borrador de notas; no crear tag o release hasta cerrar los bloqueantes.
