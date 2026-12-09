# Civitas Lab architecture

## Overview

Civitas Lab is an experimental environment for observing how two model-assisted governments make decisions and how those decisions affect two evolving simulated societies.

The simulation has two distinct modes:

- **Demo mode:** government decisions are produced by the simulation's rule-based demonstration logic. Differences can arise from random events; this mode does not represent model personalities or real model behavior.
- **Real-AI mode:** OpenAI and Gemini each receive the same pre-turn state and return a government-level decision through a Netlify Function. Neither side receives the other side's current decision before submitting its own.

## Main components

| Component | Responsibility |
| --- | --- |
| `public/engine.js` | Simulation state, survival rules, resources, events, and decision validation |
| `public/world.js` | Three.js scene and visual representation of the world |
| `public/main.js` | Browser interface, simulation flow, and local save/import/export |
| `netlify/functions/decide.mjs` | Server-side provider requests for real-AI mode |
| `tests/` | Automated tests for simulation and decision behavior |

## Simulation boundaries

- Inhabitants are entities calculated by the simulation engine, not individual language-model agents.
- Language models make decisions at the government level in real-AI mode.
- The two civilizations begin isolated; contact becomes available after the bridge opens on day 21.
- The browser stores local game state in that browser's local storage. The project does not currently provide centralized multi-user persistence.
- The demo mode is useful for exploring mechanics, but it is not evidence of differences between AI providers.

## External services and operational requirements

- Three.js is loaded by the browser from jsDelivr.
- Real-AI mode uses Netlify Functions and server-side environment variables.
- Provider API usage may incur costs. A shared access PIN and per-IP rate limiting are basic controls, not a substitute for user authentication, global quotas, or budget limits.
- Do not expose provider credentials in client-side code, committed files, logs, or issue reports.

## Reproducibility

For meaningful comparisons, record at least the project revision, mode, model/provider identifiers, simulation configuration, and exported starting state. Randomness and model responses can affect outcomes. Unless a run is controlled and repeatable, treat observations as exploratory rather than scientific conclusions.
