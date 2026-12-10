# Civitas Lab — preparación de candidatura Claude for Open Source

Revisión del programa: 10 de diciembre de 2026.
Fuente primaria: https://claude.com/contact-sales/claude-for-oss

> Este documento es una guía de preparación, **no una certificación de elegibilidad ni una candidatura enviada**. La aprobación depende exclusivamente de Anthropic. Los requisitos pueden cambiar: verificar la fuente oficial inmediatamente antes de postular.

## Qué ofrece la convocatoria

La página oficial anuncia seis meses de Claude Ultra para solicitantes seleccionados que mantienen o contribuyen a proyectos open source.

## Vías de elegibilidad publicadas

Según la convocatoria oficial consultada:

1. **Mantenedores y autores de bibliotecas:** paquetes de los que dependan al menos 500 repositorios, al menos 100 paquetes o al menos 200.000 descargas mensuales combinadas en registros.
2. **Contribuyentes principales:** committer o maintainer reconocido de proyectos de fundaciones o lenguajes importantes (ejemplos: CPython, Rust, Node.js, Apache, CNCF, Kubernetes, Linux, Django o Rails).
3. **Contribuyentes activos:** autoría de al menos 100 PR fusionados durante los últimos 12 meses en repositorios ajenos.
4. **Constructores de comunidades:** uno de los repositorios con al menos 20 contribuyentes externos únicos y PR fusionados durante los últimos 12 meses.
5. **Infraestructura crítica:** algún repositorio mantenido con OpenSSF criticality score igual o superior a 0,4.

El formulario oficial también invita a postular si el proyecto sostiene silenciosamente una parte importante del ecosistema, aun cuando no coincida plenamente con estos umbrales. Esa invitación **no implica aprobación automática**.

## Estado que sí podemos demostrar de Civitas Lab

- [x] Repositorio accesible públicamente: `https://github.com/ChapaxxD/civilizaciones-ia`.
- [x] Existe un motor funcional con modo manual de decisiones externas sin API.
- [x] Pruebas de motor y reproducibilidad; mantener el enlace a la última ejecución exitosa de CI.
- [x] Documentación de instalación, contribución, arquitectura y seguridad propuesta en PRs.
- [ ] **Integración revisada en la rama pública principal:** gran parte del trabajo continúa en ramas y PRs abiertos.
- [ ] **Primera release oficial:** no se ha confirmado una etiqueta v0.1.0 publicada y aprobada.
- [ ] **Uso externo real:** documentar usuarios, instalaciones, incidencias, dependencias o demostraciones reproducidas por terceros; no inventar cifras.
- [ ] **Contribuciones externas reales:** invitar aportaciones y registrar PRs aceptados, sin fabricar actividad o generar PRs solo para alcanzar un contador.
- [ ] **Vía de elegibilidad que corresponda al perfil del solicitante:** confirmar con métricas públicas y trazables.

## Posicionamiento honesto

No describir Civitas Lab como una biblioteca crítica con cientos de dependientes, ni afirmar adopción científica, uso institucional o comunidad externa si aún no tenemos evidencias.

**Descripción provisional:**

> Civitas Lab is an open-source experimental simulator where different AI models can govern two evolving human civilizations under the same physical simulation rules. Its provider-independent, turn-based mode lets researchers and hobbyists bring their own model conversations without paid API access. The engine, not the models, determines which actions are physically possible, and the project provides tests, save-state validation, and a reproducibility protocol.

Esta descripción representa el objetivo del proyecto y debe revisarse a la luz de las capacidades efectivamente integradas en `main` al momento de postular.

## Acciones para generar impacto genuino

- [ ] Publicar la primera release probada, con licencia y demostración verificadas.
- [ ] Añadir una guía de experimento reproducible con archivos de ejemplo que no contengan secretos.
- [ ] Crear issues etiquetados y de alcance razonable para colaborar en pruebas, documentación, accesibilidad y reproducibilidad.
- [ ] Invitar a investigadores, docentes y desarrolladores interesados en simulación multiagente o comportamientos emergentes para obtener comentarios reales.
- [ ] Registrar incidencias externas, PRs recibidos y mejoras implementadas. Medir únicamente resultados reales.
- [ ] Preparar una candidatura explicando la utilidad para la comunidad, la evolución, las limitaciones y el uso previsto de Claude; no garantizar el beneficio.

## Nota de alcance

La selección por parte de Anthropic no está garantizada. Publicar un proyecto con documentación o actividad concentrada en unos días no equivale por sí solo a cumplir los umbrales establecidos. La mejor estrategia es crear utilidad real para terceros, evidenciarla con datos trazables y presentar el proyecto con honestidad.

Fuente: página oficial de Claude for Open Source, consultada en la fecha indicada.
