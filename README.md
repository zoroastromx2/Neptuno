<div align="center">

# ♆ Neptuno WebGPU Simulation

**Simulación planetaria 3D de Neptuno, sus arcos del Anillo Adams, Tritón y el sobrevuelo histórico de Voyager 2 (1989) — renderizada con Three.js WebGPU + TSL, físicas Rapier y audio 100% sintetizado.**

**Interactive 3D simulation of Neptune, its Adams Ring arcs, retrograde moon Triton, and the historical 1989 Voyager 2 flyby — powered by Three.js WebGPU + TSL, Rapier physics, and 100% procedural Web Audio synthesis.**

[![Deploy to GitHub Pages](https://github.com/zoroastromx2/Neptuno/actions/workflows/deploy.yml/badge.svg)](https://github.com/zoroastromx2/Neptuno/actions/workflows/deploy.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-0ea5e9?style=flat&logo=githubpages)](https://zoroastromx2.github.io/Neptuno/)

### 🚀 [Abrir Simulación en Vivo / Launch Live Demo](https://zoroastromx2.github.io/Neptuno/)

**[🇪🇸 Español](#español)** · **[🇬🇧 English](#english)**

</div>

---

## Español

### Descripción general

Este proyecto es un laboratorio interactivo de visualización planetaria y mecánicas orbitales construido sobre **Next.js (App Router)**, **React**, **TypeScript** y **React Three Fiber**. Los materiales planetarios, anillos, auroras magnéticas y filtros ópticos están escritos en **TSL (Three Shading Language)** para ejecutarse en `THREE.WebGPURenderer` (con respaldo automático a WebGL 2).

La experiencia integra un entorno de gravedad cero en **Rapier (`@react-three/rapier`)** con una sonda pilotable, bloques de hielo en los arcos del Anillo Adams y un motor sonoro construido con la **Web Audio API**, sin archivos de audio externos.

### Características

* **Neptuno (TSL + WebGPU):** esferoide oblato real, inclinación axial de `28.32°`, vientos zonales procedurales, Gran Mancha Oscura, nubes cirros de metano con sombras, paletas de color real calibrada y contraste Voyager 2, y auroras magnéticas con dipolo inclinado `47°` y desplazado `0.55 R_N`.
* **Anillos y arcos del Anillo Adams:** perfiles radiales para Galle, Le Verrier, Lassell, Arago y Adams; cuatro arcos resonantes (Fraternité, Égalité, Liberté y Courage); dispersión frontal de Mie y sombra oblata de Neptuno. Los bloques de hielo siguen el mismo reloj de resonancia que los arcos y colisionan con la sonda mediante Rapier.
* **Tritón:** órbita retrógrada con inclinación real `156.885°`, radio orbital real (`354,759 km`), casquete polar de nitrógeno, terreno procedural, sombra de tránsito y luz rebotada de Neptuno.
* **Sonda de reconocimiento 6-DOF:** impulsores RCS, estabilizador orbital (SAS), gravedad central, colisiones y telemetría en km/s coherente con el reloj de simulación; el pilotaje usa una escala temporal declarada de ×513.
* **Sobrevuelo Voyager 2 (25 de agosto de 1989):** trayectoria polar 3D con periapsis a `4,950 km`, encuentro con Tritón a `39,800 km`, cinco hitos interactivos, modelo 3D de Voyager 2 y vista de cámara ISS con lentes WAC/NAC y filtro Vidicon.
* **Audio sintetizado:** viento supersónico de metano, ondas de plasma magnetosféricas, propulsores RCS, impactos de hielo y señales de interfaz.
* **Navegación celeste y HUD:** constelaciones, Star Tracker con estrellas guía, cuadrículas eclíptica/galáctica, catálogo de lunas, control de tiempo y panel de eventos y efemérides.

### Requisitos

* Node.js 20.9 o superior (el CI usa Node.js 22).
* npm.

### Inicio rápido

```bash
npm install
npm run dev
```

Abre `http://localhost:3000`.

### Build local y producción

```bash
npm run build
npm start
```

`npm run build` genera la exportación estática en `out/`. `npm start` sirve esa carpeta con un servidor Node sin dependencias en `http://localhost:3000`. No uses `next start` con `output: "export"`.

Cambiar el puerto en PowerShell:

```powershell
$env:PORT = "4173"
npm start
```

En bash:

```bash
PORT=4173 npm start
```

Para probar el mismo `basePath` de GitHub Pages en local, en PowerShell:

```powershell
$env:NEXT_PUBLIC_BASE_PATH = "/Neptuno"
npm run build
npm start
```

En bash:

```bash
NEXT_PUBLIC_BASE_PATH=/Neptuno npm run build
NEXT_PUBLIC_BASE_PATH=/Neptuno npm start
```

### Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Inicia el servidor de desarrollo de Next.js. |
| `npm run build` | Genera la exportación estática en `out/`. |
| `npm start` | Sirve `out/` localmente con Node.js. |
| `npm run typecheck` | Ejecuta `tsc --noEmit`. |
| `npm test` | Compila y ejecuta las pruebas de matemáticas, eventos, tienda, sonda y servidor estático con el runner de Node.js. |

### Pruebas

```bash
npm test
```

Las pruebas compilan con TypeScript a `.test-dist/` y se ejecutan con `node --test`. Cubren el solver de Kepler, las estaciones de Neptuno, el radio y las duraciones reales de eventos de Tritón, el reloj de resonancia, los botones de eventos anterior/siguiente, la coherencia de velocidad de la sonda, el apuntado a estrellas guía, la sincronización de Voyager, la pausa al entrar en Voyager, el bloqueo de velocidad en el modo piloto y el servidor estático local.

### Despliegue

El flujo `.github/workflows/deploy.yml` instala dependencias con `npm ci`, ejecuta typecheck y pruebas, construye la exportación estática y publica `out/` en GitHub Pages en cada push a `main`.

### Estructura

* `src/app`: entrada de la aplicación Next.js.
* `src/components/scene`, `src/components/hud`, `src/components/physics`: escena 3D, interfaz y físicas.
* `src/math`: constantes orbitales, Kepler, estaciones, efemérides y relojes.
* `src/data`: catálogos de lunas, estrellas, constelaciones y misión Voyager.
* `src/audio`, `src/shaders/tsl`, `src/store`: motor de audio, materiales TSL y estado compartido.
* `tests`: pruebas de regresión y configuración del runner.

Los modelos 3D incluidos en `public/models` conservan sus comentarios de atribución en el código fuente.

---

## English

### Overview

This is an interactive 3D Neptune visualization and orbital mechanics lab built with **Next.js (App Router)**, **React**, **TypeScript**, and **React Three Fiber**. Planet materials, rings, auroras, and optical filters are written in **TSL (Three Shading Language)** and render with `THREE.WebGPURenderer` (with automatic WebGL 2 fallback).

It includes a zero-gravity **Rapier (`@react-three/rapier`)** scene with a pilotable probe, ice blocks in the Adams Ring arcs, and a **Web Audio API** synthesized soundtrack with no external audio files.

### Features

* **Neptune (TSL + WebGPU):** real oblate spheroid, `28.32°` axial tilt, procedural zonal winds, Great Dark Spot, methane cirrus clouds with shadows, calibrated true-color and Voyager 2 palettes, and magnetic auroras from a `47°` tilted, `0.55 R_N` offset dipole.
* **Adams Ring and arcs:** radial profiles for Galle, Le Verrier, Lassell, Arago, and Adams; four resonant arcs (Fraternité, Égalité, Liberté, and Courage); Mie forward scattering and Neptune's oblate shadow. Ice blocks follow the same resonance clock as the drawn arcs and collide with the probe through Rapier.
* **Triton:** retrograde orbit with real `156.885°` inclination and real orbital radius (`354,759 km`), nitrogen polar cap, procedural terrain, transit shadow, and Neptune-shine.
* **6-DOF recon probe:** RCS thrusters, orbital stabilizer (SAS), central gravity, collisions, and km/s telemetry consistent with the simulation clock; piloting uses a declared ×513 time scale.
* **Voyager 2 flyby (August 25, 1989):** polar 3D trajectory with a `4,950 km` periapsis, Triton encounter at `39,800 km`, five interactive milestones, Voyager 2 3D model, and ISS camera view with WAC/NAC lenses and a Vidicon filter.
* **Synthesized audio:** supersonic methane wind, magnetospheric plasma waves, RCS thrusters, ice impacts, and UI cues.
* **Celestial navigation and HUD:** constellations, Star Tracker guide stars, ecliptic/galactic grids, moon catalog, time controls, and events/ephemeris panel.

### Requirements

* Node.js 20.9 or newer (CI uses Node.js 22).
* npm.

### Quick start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Local build and production preview

```bash
npm run build
npm start
```

`npm run build` creates the static export in `out/`. `npm start` serves it with a dependency-free Node.js server at `http://localhost:3000`. Do not use `next start` with `output: "export"`.

Change the port in PowerShell:

```powershell
$env:PORT = "4173"
npm start
```

In bash:

```bash
PORT=4173 npm start
```

To preview the GitHub Pages `basePath` locally, in PowerShell:

```powershell
$env:NEXT_PUBLIC_BASE_PATH = "/Neptuno"
npm run build
npm start
```

In bash:

```bash
NEXT_PUBLIC_BASE_PATH=/Neptuno npm run build
NEXT_PUBLIC_BASE_PATH=/Neptuno npm start
```

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the Next.js development server. |
| `npm run build` | Creates the static export in `out/`. |
| `npm start` | Serves `out/` locally with Node.js. |
| `npm run typecheck` | Runs `tsc --noEmit`. |
| `npm test` | Compiles and runs the math, event, store, probe, and static-server tests with Node's test runner. |

### Tests

```bash
npm test
```

Tests compile with TypeScript into `.test-dist/` and run with `node --test`. They cover the Kepler solver, Neptune seasons, real Triton radius and event durations, the resonance clock, previous/next event buttons, probe speed consistency, guide-star aiming, Voyager progress sync, pausing when entering Voyager mode, locked time rate in pilot mode, and the local static preview server.

### Deployment

`.github/workflows/deploy.yml` installs dependencies with `npm ci`, runs typecheck and tests, builds the static export, and publishes `out/` to GitHub Pages on every push to `main`.

### Structure

* `src/app`: Next.js application entry.
* `src/components/scene`, `src/components/hud`, `src/components/physics`: 3D scene, UI, and physics.
* `src/math`: orbital constants, Kepler solver, seasons, ephemerides, and clocks.
* `src/data`: moon, star, constellation, and Voyager mission data.
* `src/audio`, `src/shaders/tsl`, `src/store`: audio engine, TSL materials, and shared state.
* `tests`: regression tests and test runner configuration.

3D models in `public/models` keep their attribution comments in the source code.
