# Changelog

Este archivo registra cambios observables del proyecto. Las versiones se anuncian aquí solo cuando se aprueban y publican efectivamente.

El formato sigue, de forma aproximada, [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). El número `0.1.0` declarado en `package.json` no implica por sí solo que exista un tag o release publicado.

## [Unreleased]

### Preparado para v0.1.0 en la rama de pruebas

- Simulación 3D de dos civilizaciones, con recursos, ecología, fauna, construcción y evolución social.
- Nombres de gobierno configurables: selección de cualquier IA externa en el primer acceso, edición durante la partida y persistencia de nombres en JSON sin cambiar identificadores internos (PR #19).
- Turnos manuales de seis horas con decisiones independientes, validación de JSON, guardado de decisiones pendientes, exportación e importación.
- Especialización de oficios, productividad, experiencia, fatiga y descanso.
- Contacto entre pueblos condicionado a la construcción física del puente y comunicación posterior.
- Informes de seguimiento, estados guardados validados y pruebas automatizadas de reproducibilidad.
- Mejoras de seguridad: el proxy opcional de IA requiere `SIM_ENABLE_API=true` para permitir solicitudes facturables; por defecto queda deshabilitado.
- Documentación MIT, contribuciones, arquitectura, protocolo experimental, revisión de seguridad, dependencias y preparación de publicación.

**Estado de estas entradas:** contenido integrado en `preview/flujo-pruebas`, **todavía no aprobado para `main` o release**.

Véase [borrador de notas v0.1.0](docs/RELEASE_NOTES_v0.1.0.md) para alcance, limitaciones y evidencia de pruebas. La versión etiquetada deberá reflejar exactamente el commit que se publique.
