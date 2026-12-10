# Civitas Lab — criterios de primera release (candidato v0.1.0)

> Estado: **preparación, no lanzamiento aprobado**. Este documento no confirma que los requisitos estén completos ni que el programa de Anthropic acepte la candidatura. `package.json` declara `0.1.0`, pero eso **no prueba** que exista una release pública aprobada o etiquetada.

## Alcance propuesto

La primera entrega pública se centra en el **modo por turnos/manual**, que no necesita llamadas a proveedores ni API keys del mantenedor. El modo demostración permite explorar las reglas; la integración opcional por API **no se promocionará como servicio público abierto** hasta completar su seguridad operativa y controles de gastos.

## Dependencias y revisión de PR

- [ ] Revisar **PR #1** (`preview/flujo-pruebas` → `main`) y su amplio alcance antes de autorizar cualquier integración a producción.
- [ ] Revisar **PR #10**: documentación consolidada, MIT, contribuciones, seguridad y arquitectura.
- [ ] Revisar **PR #11**: protocolo experimental, auditoría preliminar y pruebas de exportación/importación; comprobar el CI del commit final.
- [ ] Revisar el PR de esta auditoría, basada en #11, para corregir afirmaciones del README y añadir este checklist.
- [ ] Revisar diferencias con **PR #2, #3, #4 y #8**, evitando fusiones duplicadas o destructivas. La validación manual ya forma parte de la rama preview; el PR #3 debe evaluarse por separado.
- [ ] Definir una estrategia de integración mínima, con autorización expresa antes de fusionar o cerrar PR. No cambiar `main` durante la preparación.

## Barreras técnicas de publicación

- [ ] Ejecutar `npm test` y registrar el commit exacto; no basta con el resultado de una rama anterior.
- [ ] Verificar smoke tests 3D y de importación en navegador, además de comprobar la sintaxis de módulos.
- [ ] Confirmar en interfaz el ciclo: copiar prompt, importar respuesta, guardar una decisión, exportar partida pendiente, reimportar, guardar la segunda, ejecutar turno.
- [ ] Verificar que un archivo corrupto o incompatible no reemplace la partida válida y que las opciones de recuperación se comporten como indica la interfaz.
- [ ] Reproducir desde un estado inicial exportado al menos un caso documentado; conservar prompts, JSON aceptados, decisiones y estado final.
- [ ] Revisar que el README no prometa funcionalidades no implementadas, como contacto automático por fecha fija, atribución verificable del proveedor en modo manual o habitantes controlados por LLM individuales.
- [ ] Verificar licencia de código, medios 3D, ilustraciones, fonts, librerías y otros recursos que se vayan a publicar; respetar atribuciones.
- [ ] Revisar el historial y el árbol completo para descartar API keys, PIN, tokens, archivos de configuración sensibles y datos personales.
- [ ] Comprobar configuración de GitHub (visibilidad, permisos, protección de rama y reporte privado de vulnerabilidades) y Netlify (variables, accesos, previews y despliegue).

## Riesgos del modo API (bloqueantes para acceso abierto)

- [ ] Autenticación individual y revocación, sin depender únicamente de PIN compartido.
- [ ] Límites globales y por usuario, alertas y corte efectivo de gasto.
- [ ] Validación y límite de tamaño real del cuerpo HTTP antes de aceptar cargas voluminosas.
- [ ] Pruebas de seguridad y revisión de registros, gestión de secretos y dependencias.
- [ ] Plan para incidentes, recuperación y rotación de credenciales.

**El modo manual no depende de que estos puntos del modo API estén terminados**. La evaluación debe decidir explícitamente si se inhabilita o restringe el endpoint API en un despliegue público.

## Entregables externos

- [ ] README breve y coherente, guía de instalación, CONTRIBUCIÓN, LICENSE MIT, SECURITY y arquitectura.
- [ ] Protocolo reproducible que indique semilla/estado, versión, modelos externos declarados y límites metodológicos.
- [ ] Demostración accesible, capturas con derechos verificados y un experimento de referencia reproducible.
- [ ] Changelog y notas de release con cambios reales, limitaciones y ejemplos de resultados.
- [ ] Revisar los criterios vigentes de **Claude for Open Source** y registrar evidencias de elegibilidad; no afirmar que una primera publicación cumple por sí sola los umbrales.

## Condición para etiquetar o publicar

Requerimos revisión final del commit candidato, checks exitosos y autorización expresa del mantenedor para fusionar, publicar y crear el tag de release. **No se creó ninguna release ni se aprobó la exposición del modo API**.
