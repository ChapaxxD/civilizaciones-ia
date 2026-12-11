# Civitas Lab — revisión de preparación para v0.1.0

**Fecha de corte:** 11 de diciembre de 2026  
**Estado:** **NO-GO para anunciar release pública en este momento**. Lista de verificación parcial, no una auditoría externa.  
**Código revisado:** `preview/flujo-pruebas`, commit `a84e0c790de6fd1de1745e0900aee7ceb1c59fdd`.  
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
| Licencia del proyecto e inventario preliminar | **Documentados en preview** | `LICENSE` MIT y `docs/THIRD_PARTY_NOTICES.md`, referencia a Three.js 0.170.0 |

## Bloqueos antes de anunciar un enlace público o etiquetar

1. **Acceso real de la demo:** el usuario configuró el sitio como público. Netlify informa ahora SSO de equipo solo para `non_production`, no para producción. Sigue pendiente confirmar mediante navegador anónimo que la URL definitiva es accesible y permite usar la simulación. No cambiar controles de acceso sin autorización.
2. **Inspección de titularidad y terceros:** el inventario de Three.js es preliminar; falta confirmar derechos de todos los archivos, medios y eventuales recursos externos, así como los avisos de redistribución.
3. **Secretos e historial completo:** Netlify no encontró coincidencias en el artefacto publicado, pero aún falta revisar commits anteriores y configuración de credenciales/variables sin exponer sus valores en registros o PRs.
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
