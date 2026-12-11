# Civitas Lab — revisión preliminar de seguridad antes del lanzamiento público

**Alcance:** lectura del código de `preview/flujo-pruebas` el 10 de diciembre de 2026. No es una auditoría integral, no incluye un pentest y **no acredita la seguridad de producción**. Los puntos siguientes son controles observados y tareas de verificación, no vulnerabilidades explotadas.

## Actualización: 11 de diciembre de 2026

El [PR #17](https://github.com/ChapaxxD/civilizaciones-ia/pull/17) se fusionó en `preview/flujo-pruebas`. `netlify/functions/decide.mjs` ahora devuelve 503 ante solicitudes POST salvo que el administrador establezca explícitamente `SIM_ENABLE_API=true`. Tres pruebas de regresión adicionales ejercitan la denegación por defecto, la comparación estricta del flag y el rechazo de métodos no admitidos. El commit `a84e0c790de6fd1de1745e0900aee7ceb1c59fdd` completó [192 pruebas y smoke tests](https://github.com/ChapaxxD/civilizaciones-ia/actions/runs/48781735797).

**Alcance de la mejora:** el valor predeterminado del código reduce el riesgo de llamadas facturables accidentales. Sigue pendiente comprobar la configuración efectiva de variables en Netlify antes de exponer públicamente el sitio, y el modo API activo aún requeriría autenticación y límites de gasto suficientes. Netlify informa ahora SSO del equipo para entornos no productivos, no para producción. Todavía falta probar con un navegador anónimo la URL definitiva y el flujo completo de la demo. Ver [informe de preparación](RELEASE_READINESS_REPORT.md).

## Modelos personalizados

El [PR #19](https://github.com/ChapaxxD/civilizaciones-ia/pull/19) permite nombrar libremente a los dos gobiernos en modo manual. Esos textos son etiquetas de presentación, no acreditan el proveedor, ni alteran IDs internos o el backend de API. El enrutamiento opcional por API sigue siendo OpenAI/Gemini y requiere habilitación explícita. Los nombres son validados y se muestran como texto en la interfaz.

## Superficie de uso

| Ruta | Funcionamiento observado | Riesgo o requisito pendiente |
| --- | --- | --- |
| Modo manual | Prompts copiados por el usuario; `public/manual.js` analiza y valida las propuestas JSON sin usar el proxy API | Quien pega el texto debe revisar su contenido; el sistema no autentica al proveedor |
| Partidas locales | `public/save-validation.js` valida la estructura principal y las decisiones pendientes; `main.js` conserva copia de recuperación para ciertos guardados incompatibles | Comprobar límites y compatibilidad de versiones, especialmente con datos antiguos o maliciosos |
| API opcional | `netlify/functions/decide.mjs` pide PIN, variables de entorno, permite proveedores enumerados y aplica rate limit por IP | Un PIN compartido y límites por IP no bastan para abrir acceso público sin riesgo económico |

## Hallazgos que requieren verificación antes de publicar el modo API

1. **Control de gastos y uso abusivo:** la función declara un límite de 30 solicitudes por IP y minuto, pero no se observa aquí autenticación individual, cuota global por proyecto ni presupuesto/corte de gasto. Mantener el modo API restringido mientras se diseñan estos controles.
2. **Límite real de solicitud:** el código contrasta `Content-Length` con 65.536 y luego evalúa el tamaño de `JSON.stringify(state)`. Esta última evaluación ocurre *después* de analizar el cuerpo con `req.json()`. Revisar mecanismos de rechazo previo y límites de tamaño efectivos del runtime; no tratar el encabezado como garantía suficiente.
3. **Esquema recibido por el proxy:** se comprueban proveedor, `day`, tamaño serializado y un rango opcional de `own.people`. Es una validación más limitada que la del guardado local. Evaluar un esquema acotado del resumen permitido antes de enviar contenido a proveedores.
4. **Respuesta del modelo:** la función normaliza varios campos y los corta o ajusta a límites. Comparar esa conducta con `validateManualDecision` y las acciones ejecutables; definir cuándo conviene rechazar una salida mal formada en vez de corregirla sin aviso.
5. **Observabilidad de producción:** revisar errores, métricas, retención de registros y alertas sin registrar claves, PIN ni datos privados de la simulación.
6. **Secretos y despliegue:** verificar por separado configuración de Netlify, restricciones de acceso, exposición de variables, historial Git, dependencias externas y configuración de gastos. La revisión de código no demuestra que el entorno esté correctamente configurado.
7. **Pruebas de regresión:** cubrir solicitudes sobredimensionadas, datos erróneos, salidas inesperadas y ausencia de credenciales sin usar claves reales ni efectuar llamadas cobrables.

## Controles observados en código

- `public/manual.js` rechaza campos obligatorios inválidos, tipos erróneos en cantidades/booleanos y textos que superan límites.
- `public/save-validation.js` verifica `version: 2`, estructura del mundo, recursos, población y decisiones manuales pendientes.
- `public/main.js` evita reemplazar una partida activa hasta validar una importación y ofrece recuperación bajo condiciones específicas.
- `netlify/functions/decide.mjs` obtiene claves desde variables de entorno y responde con mensajes genéricos de error al cliente.
- `netlify.toml` establece cabeceras `X-Frame-Options`, `X-Content-Type-Options` y `Referrer-Policy`.

**Estos controles reducen riesgos, pero no sustituyen pruebas dinámicas ni revisión externa.**

## Criterio recomendado para v0.1.0

Lanzar y documentar primero la experiencia **manual sin API**. La publicación de la modalidad API requiere una decisión independiente, revisión de autenticación, cuotas, limitación de gasto, despliegue, pruebas y monitoreo. No prometer seguridad verificada ni disponibilidad pública de un servicio con claves financiadas por el mantenedor.

Referencia: issue #9 (preparación de release).
