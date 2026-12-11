# Civitas Lab v0.1.0 — controles de publicación

Este documento registra los controles de la primera versión. El artefacto oficial se identifica por la etiqueta GitHub `v0.1.0`; su commit puede ser diferente del de cualquier Deploy Preview anterior.

## Comprobaciones previas al lanzamiento

- [x] Código integrado a `main` mediante [PR #1](https://github.com/ChapaxxD/civilizaciones-ia/pull/1), con gobiernos personalizables y modo manual por turnos.
- [x] [PR #24](https://github.com/ChapaxxD/civilizaciones-ia/pull/24): experimento reproducible con semilla 34791, dos decisiones de prueba, generador de estados y plantilla de registro.
- [x] `npm test`: **193 pruebas Node aprobadas**, además de smoke tests Chrome en [Actions #48800224562](https://github.com/ChapaxxD/civilizaciones-ia/actions/runs/48800224562).
- [x] `npm run demo:generate` produce la partida inicial, dos prompts, decisión pendiente, estado posterior y manifiesto; comprobado en la misma ejecución.
- [x] Historial Git revisado mediante Gitleaks: [PR #21](https://github.com/ChapaxxD/civilizaciones-ia/pull/21), escaneo de 218 commits sin hallazgos en el primer control. Los controles posteriores continúan automáticamente.
- [x] Acceso HTTP sin autenticación a la producción pública: [PR #22](https://github.com/ChapaxxD/civilizaciones-ia/pull/22). Esta prueba confirma HTML y JavaScript públicos; no garantiza compatibilidad de todos los navegadores.
- [x] `netlify/functions/decide.mjs` requiere `SIM_ENABLE_API=true` para habilitar el endpoint facturable. La configuración del sitio Netlify consultada no incluía esa variable.
- [x] Licencia MIT e inventario preliminar de Three.js (MIT) incluidos. El mantenedor declaró contar con derechos sobre el código y recursos del proyecto.
- [x] Notas de versión, changelog y guía de reproducción disponibles públicamente.

## Publicación automática de la versión

El workflow `publish-v0.1.0.yml` solo crea la release desde `main` cuando el mensaje del commit empieza por `release: publish Civitas Lab v0.1.0`. Antes exige:
- Pruebas Node de regresión completas.
- Generación real de los archivos del ejemplo.
- Tres escenarios de Chrome.
- Comprobación de la protección de API deshabilitada por defecto.
- Que el tag `v0.1.0` no exista ya; si existe, no lo reemplaza.

Los adjuntos oficiales incluyen los JSON de estado y decisiones de ejemplo, los prompts y el manifiesto con SHA-256.

## Revisión posterior al despliegue

Comprobar al visualizar la release y el sitio público:

- [ ] Confirmar en GitHub que `v0.1.0` apunta al commit exacto del workflow de publicación y que los adjuntos pueden descargarse.
- [ ] Abrir https://civilizaciones-ia.netlify.app/ en una sesión anónima, verificar selección de modelos, modo manual y ejecución del primer turno.
- [ ] Importar el estado de ejemplo y exportar una nueva partida sin errores.
- [ ] Registrar incidencias reales como issues, con navegador y versión.
- [ ] Revisar nuevamente controles de la rama principal y sus reglas de aprobación para futuras contribuciones.

**Alcance y precauciones:** la release inicial es un experimento de simulación, no una clasificación científica de modelos. Las decisiones de ejemplo se redactaron como pruebas por humanos. El modo API público no está incluido. Los controles automatizados reducen riesgos, pero no equivalen a pentest ni a auditoría legal exhaustiva.

Referencias: [notas de versión](RELEASE_NOTES_v0.1.0.md), [informe histórico de preparación](RELEASE_READINESS_REPORT.md), [protocolo de experimentos](EXPERIMENT_PROTOCOL.md), [avisos de terceros](THIRD_PARTY_NOTICES.md).
