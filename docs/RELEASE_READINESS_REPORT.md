# Civitas Lab — revisión de preparación para v0.1.0

**Fecha de corte:** 11 de diciembre de 2026  
**Estado:** **NO-GO para anunciar release pública en este momento**. Lista de verificación parcial, no una auditoría externa.  
**Código candidato de referencia:** `preview/flujo-pruebas`, commit `04d2af21b453787482bab025e68b7ead162d0622`; el commit final deberá volver a superar los controles.  
**Ruta propuesta de integración:** PR [#1](https://github.com/ChapaxxD/civilizaciones-ia/pull/1) hacia `main`; sigue abierto y en borrador.

## Verificaciones cerradas con evidencia

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Pruebas Node del candidato | **Aprobadas: 192/192** | [GitHub Actions #48781735797](https://github.com/ChapaxxD/civilizaciones-ia/actions/runs/48781735797) |
| Smoke test gráfico 3D | **Aprobado** | Misma ejecución CI |
| Smoke test de partida guardada importada | **Aprobado** | Misma ejecución CI |
| Smoke test Chrome del flujo manual | **Aprobado** | Misma ejecución CI; recupera decisión pendiente y ejecuta turno |
| Selección y edición de modelos externos | **Implementada y probada** | [PR #19](https://github.com/ChapaxxD/civilizaciones-ia/pull/19), etiquetas dinámicas, IDs persistentes y pruebas de Chrome |
| Protección del endpoint opcional de IA | **Implementada y probada** | [PR #17](https://github.com/ChapaxxD/civilizaciones-ia/pull/17), fusionado en preview; `SIM_ENABLE_API=true` necesario |
| Integración de documentación y pruebas | **Realizada en preview** | [PR #16](https://github.com/ChapaxxD/civilizaciones-ia/pull/16) |
| Deploy Preview del candidato | **Ready** | [Deploy Preview integrado](https://6b1beb01cb8ee72cc2a2fd85--civilizaciones-ia.netlify.app/); deploy `6b1beb01cb8ee72cc2a2fd85`; coincide con SHA del candidato |
| Escaneo de secretos del despliegue | **Sin coincidencias en 57 archivos analizados** | Reporte del deploy de Netlify; **no** acredita el historial completo de Git |
| Escaneo de historial Gitleaks | **218 commits analizados sin hallazgos** | [Actions #48788985504](https://github.com/ChapaxxD/civilizaciones-ia/actions/runs/48788985504) y [PR #21](https://github.com/ChapaxxD/civilizaciones-ia/pull/21); no prueba ausencia absoluta de secretos |
| Comprobación HTTP anónima de producción | **Aprobada** | [Actions #48789227589](https://github.com/ChapaxxD/civilizaciones-ia/actions/runs/48789227589) y [PR #22](https://github.com/ChapaxxD/civilizaciones-ia/pull/22): HTML y JS públicos sin login; no prueba interacción completa |
| Licencia del proyecto e inventario preliminar | **Documentados en preview** | `LICENSE` MIT y `docs/THIRD_PARTY_NOTICES.md`, referencia a Three.js 0.170.0 |

## Bloqueos antes de anunciar un enlace público o etiquetar

1. **Acceso y recorrido completo:** el usuario hizo público el sitio; Netlify limita SSO a `non_production` y CI confirmó HTTP 200 para HTML y JS sin credenciales en la producción actual. **Sigue pendiente** validar la experiencia final de v0.1 con un navegador limpio tras el despliegue.
2. **Titularidad y terceros:** el mantenedor ya declaró ser titular del código y contar con derechos sobre los recursos. Existe inventario preliminar de Three.js MIT; falta revisión final de todos los archivos y avisos incorporados a la versión que se etiquetará.
3. **Secretos y configuración real:** Gitleaks examinó 218 commits del historial con cero hallazgos y Netlify no detectó secretos en los 57 archivos del despliegue anterior. Falta confirmar que la configuración efectiva del entorno de producción **no** tenga `SIM_ENABLE_API=true`; no publicar los valores de variables ni asumir que el escaneo es una garantía absoluta.
4. **Prueba humana externa final:** confirmar con navegador limpio el flujo de descarga/importación, los textos, la accesibilidad de los controles y que el modo manual funciona sin PIN ni consumo de API. Los smoke tests automáticos no sustituyen esta revisión.
5. **Aprobación explícita de release:** confirmar el commit final de `main`, controles de acceso, notas definitivas, tag `v0.1.0` y estrategia de reversión antes de publicar. No hacer cambios a `main` ni crear tags antes de ello.
6. **Modalidad API pública:** **fuera del alcance inicial**. No activar `SIM_ENABLE_API=true` para el público sin autenticación individual, cuotas globales, alertas, presupuesto/corte y pruebas del límite de cuerpo y esquema.

## Pendientes deseables no bloqueantes para publicar el modo manual

- Añadir una muestra externa documentada del protocolo experimental que archive prompts/respuestas y estado inicial con permiso de difusión.
- Reducir o reorganizar el README para que los apartados históricos de preview no parezcan anuncio de funcionalidades en `main`.
- Confirmar los controles GitHub de protección de rama y reporte privado de vulnerabilidades.
- Crear instrucciones para personas colaboradoras y recibir incidencias externas antes de evaluar impacto y candidatura a Anthropic.
- Alinear el comportamiento de la interfaz de modo API con el nuevo opt-in: el botón puede abrir el cuadro de conexión, pero la respuesta del servidor será 503 mientras esté desactivado.

## Condición de cierre

Solo considerar **GO** cuando estén cerrados los cinco primeros bloqueos, la modalidad API permanezca deshabilitada para visitantes o cuente con sus controles específicos, el CI pase sobre el commit que se vaya a publicar y el mantenedor autorice formalmente la integración/release.

**Distinciones importantes:**
- Repositorio GitHub visible públicamente ≠ release oficial publicada.
- Netlify con deploy `ready` o sin SSO de producción ≠ prueba completa de experiencia anónima funcional.
- Pruebas aprobadas ≠ auditoría de seguridad integral.
- Documentación de licencia MIT ≠ derechos verificados de cada recurso.
- Preparación de candidato ≠ elegibilidad confirmada para Claude for Open Source.

Documentos relacionados: [notas de versión](RELEASE_NOTES_v0.1.0.md), [checklist](RELEASE_CHECKLIST.md), [seguridad](RELEASE_SECURITY_REVIEW.md) y [dependencias](THIRD_PARTY_NOTICES.md).
