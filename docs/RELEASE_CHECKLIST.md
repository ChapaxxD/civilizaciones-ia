# Civitas Lab — checklist para primera release v0.1.0

> **Candidato en preparación: NO publicar todavía.** Fuente detallada y evidencias: [revisión de preparación](RELEASE_READINESS_REPORT.md), corte del 11 de diciembre de 2026. El valor `0.1.0` de `package.json` no constituye un tag ni un anuncio oficial.

## Alcance acordado

Se propone lanzar primero el **modo demostración y el modo manual por turnos**, sin API comercial. El servidor requiere `SIM_ENABLE_API=true` para habilitar la modalidad API; **no habilitarla para visitantes** mientras no existan autenticación individual, cuotas globales, corte de gasto y revisión independiente de la seguridad.

## Verificaciones técnicas completadas sobre preview

- [x] Consolidar documentación y pruebas en la rama `preview/flujo-pruebas` (PR #16).
- [x] Incorporar y probar la protección de API deshabilitada por defecto (PR #17).
- [x] Integrar nombres configurables de los modelos externos sin modificar identificadores internos (PR #19); verificar persistencia, interfaz y prompts en Chrome.
- [x] Ejecutar las pruebas del commit `a84e0c790de6fd1de1745e0900aee7ceb1c59fdd`: **192/192**, [Actions #48781735797](https://github.com/ChapaxxD/civilizaciones-ia/actions/runs/48781735797).
- [x] Ejecutar smoke test 3D, partida importada y recuperación/ejecución manual en Chrome mediante CI.
- [x] Verificar que Netlify construyó el Deploy Preview correspondiente al mismo commit (`ready`).
- [x] Verificar escaneo del *artefacto de deploy anterior*: 57 archivos sin coincidencias de secretos, en el candidato anterior a PR #19. **No** incluye historial completo de Git ni certifica un nuevo deploy.
- [x] Preparar `LICENSE` MIT, `SECURITY.md`, `CONTRIBUTING.md`, arquitectura y protocolo experimental en la rama candidata.
- [x] Preparar borrador de notas de release y changelog sin afirmar que `v0.1.0` ya está publicada.

## Bloqueos de lanzamiento aún abiertos

- [ ] Revisar finalmente el amplio [PR #1](https://github.com/ChapaxxD/civilizaciones-ia/pull/1) para `main`; mantenerlo sin fusionar hasta aprobación expresa.
- [x] **Acceso HTTP anónimo de producción comprobado:** [Actions #48789227589](https://github.com/ChapaxxD/civilizaciones-ia/actions/runs/48789227589), página principal y JavaScript accesibles sin credenciales; Netlify exige SSO solo en `non_production`. **No equivale a una prueba completa del navegador.**
- [ ] Conservar la declaración previa del mantenedor sobre titularidad y derechos de recursos, y hacer una última comprobación del árbol publicado/avisos MIT de Three.js antes de etiquetar; no confundir la declaración con auditoría legal independiente.
- [x] **Historial Git revisado con Gitleaks:** [Actions #48788985504](https://github.com/ChapaxxD/civilizaciones-ia/actions/runs/48788985504), **218 commits**, sin coincidencias detectadas; escaneo automático sensible a patrones, no auditoría exhaustiva.
- [ ] Verificar configuración real de variables/secrets de producción y confirmar que `SIM_ENABLE_API` no está activado; no exponer sus valores.
- [ ] Completar una prueba manual externa en navegador limpio del flujo de gobierno, exportación, importación y recuperación, sin claves API.
- [ ] Revisar compatibilidad con partidas antiguas y cómo volver atrás ante un problema de despliegue.
- [ ] Verificar ajustes de seguridad del repositorio (protección de `main` y reporte privado de vulnerabilidades).
- [ ] Verificar que el modo API permanece **deshabilitado en el entorno que se haga público**; la prueba de código no demuestra el valor real de las variables de Netlify.
- [ ] Aprobar el commit final, fusionar a `main`, validar su CI/despliegue y solo entonces crear el tag/release `v0.1.0` y anunciarlo.

## Fuera de alcance de la release manual

- Autenticación por usuario y revocación para API.
- Cuotas globales, alertas y presupuestos con corte automático.
- Validación previa del tamaño real de solicitud en runtime y revisión de datos enviados a proveedores.
- Auditoría integral, pentest y monitoreo operacional de servicio público de IA.
- Clasificación científica de modelos y atribución verificable del proveedor de cada JSON manual.

Los puntos anteriores bloquean **habilitar un servicio API público**; no bloquean por sí mismos el modo manual si `SIM_ENABLE_API` permanece desactivado y las demás comprobaciones se cierran.

## Decisión

**NO-GO para etiqueta/release oficial** hasta completar prueba humana del flujo final, comprobación de variables de producción, revisión de recursos y aprobación expresa de integración a `main`. El acceso HTTP anónimo y la revisión automática de historial ya tienen evidencia positiva. El detalle de cada evidencia y bloqueo está en [RELEASE_READINESS_REPORT.md](RELEASE_READINESS_REPORT.md).
