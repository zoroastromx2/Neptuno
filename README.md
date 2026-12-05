<div align="center">

# ♆ Neptune WebGPU Simulation

**Simulación planetaria 3D de Neptuno, sus arcos del Anillo Adams, Tritón y el sobrevuelo histórico de Voyager 2 (1989) — renderizada con Three.js WebGPU + TSL, físicas Rapier y audio 100% sintetizado.**

**Interactive 3D simulation of Neptune, its Adams Ring arcs, retrograde moon Triton, and the historical 1989 Voyager 2 flyby — powered by Three.js WebGPU + TSL, Rapier physics, and 100% procedural Web Audio synthesis.**

[![Deploy to GitHub Pages](https://github.com/zoroastromx2/neptune/actions/workflows/deploy.yml/badge.svg)](https://github.com/zoroastromx2/neptune/actions/workflows/deploy.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-0ea5e9?style=flat&logo=githubpages)](https://zoroastromx2.github.io/neptune/)
[![Three.js WebGPU + TSL](https://img.shields.io/badge/Three.js-WebGPU%20%2B%20TSL-111827?style=flat&logo=threedotjs)](https://threejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-Static%20Export-000000?style=flat&logo=nextdotjs)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat&logo=typescript)](https://www.typescriptlang.org/)
[![Rapier Physics](https://img.shields.io/badge/Physics-Rapier%20WASM-f97316?style=flat)](https://rapier.rs/)
[![Web Audio API](https://img.shields.io/badge/Audio-100%25%20Synthesized-8b5cf6?style=flat)](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)

### 🚀 [Abrir Simulación en Vivo / Launch Live Demo](https://zoroastromx2.github.io/neptune/)

**[🇪🇸 Español](#español)** · **[🇬🇧 English](#english)**

</div>

---

## Español

### Descripción General

Este proyecto es un laboratorio interactivo de visualización planetaria y mecánicas orbitales construido sobre **Next.js (App Router)**, **React**, **TypeScript** y **React Three Fiber**. Todos los materiales planetarios, anillos, auroras magnéticas y filtros ópticos están escritos íntegramente en **TSL (Three Shading Language)** para ejecutarse de forma nativa en `THREE.WebGPURenderer` (con respaldo automático a WebGL 2 sin duplicar shaders).

La experiencia integra un entorno de gravedad cero en **Rapier (`@react-three/rapier`)** con gravedad newtoniana central en tiempo real y un motor sonoro construido exclusivamente con la **Web Audio API** — sin un solo archivo `.mp3`, `.wav` u `.ogg` externo.

---

### Características Técnicas y Astrofísicas

* **Atmósfera y Geodesia de Neptuno (TSL + WebGPU):**
  * Esferoide oblato real (achatamiento `0.0171`), inclinación axial de `28.32°` y vientos zonales supersónicos procedurales (~2,100 km/h).
  * **Gran Mancha Oscura** anticiclónica y nubes cirros de hielo de metano (*Scooter*) con sombras proyectadas sobre capas nubosas inferiores.
  * Selector de paleta en tiempo real: **Color Real Calibrado (2024)** (aguamarina-cian pálido) frente a **Contraste Voyager 2 (1989)** (cobalto profundo).
  * **Auroras Magnéticas HDR Desplazadas:** Modelado del dipolo magnético real de Neptuno inclinado **`47°`** y desplazado **`0.55 R_N`** desde el centro geométrico, generando cortinas aurorales asimétricas en latitudes medias acopladas al `BloomNode` del `RenderPipeline`.
* **Sistema de Anillos y Arcos del Anillo Adams (TSL):**
  * Perfiles radiales procedurales para los anillos **Galle, Le Verrier, Lassell, Arago y Adams**.
  * Cuatro arcos resonantes acimutales (**Fraternité, Égalité, Liberté y Courage**) con envoltura angular continua sin costuras en $\pm\pi$.
  * Dispersión frontal de Mie (**Henyey-Greenstein**, $g = 0.80$) para polvo silicato a contraluz y sombra oblata analítica proyectada por Neptuno.
* **Tritón (Órbita Retrógrada):**
  * Inclinación retrógrada real (`156.885°`), casquete polar rosado de hielo de nitrógeno, terreno celular tipo *cantaloupe* procedural, sombra de tránsito sobre Neptuno y luz rebotada (*Neptune-shine*).
* **Físicas Orbitales en Rapier (`gravity = [0, 0, 0]`):**
  * **180 bloques de hielo instanciados (`InstancedRigidBodies`)** sembrados en los 4 arcos del Anillo Adams con velocidad kepleriana exacta $v = \sqrt{\mu / r}$ bajo gravedad central newtoniana aplicada en `useBeforePhysicsStep`.
  * **Sonda de Reconocimiento 6-DOF pilotable:** Impulsores RCS completos, atracción gravitacional de Neptuno y colisiones físicas reales contra los fragmentos de hielo.
* **Sobrevuelo Histórico Voyager 2 (25 de agosto de 1989):**
  * Trayectoria 3D polar sobre el Polo Norte de Neptuno (`4,950 km` en periapsis) con encuentro sincronizado en Tritón (`39,800 km`).
  * 5 hitos interactivos, tubo orbital luminoso TSL, modelo 3D de Voyager 2 y **Vista de Cámara Óptica ISS** con lentes **WAC (`32°`) / NAC (`10°`)** y filtro **Vidicon 1989** (cruces de calibración *reseau* en TSL sobre `RenderPipeline`).
* **Motor de Audio 100% Sintetizado (Web Audio API):**
  * **Viento supersónico de metano:** Ruido rosa procedural (algoritmo de Paul Kellet) con filtros resonantes modulados por LFOs y altitud en tiempo real.
  * **Ondas de plasma magnetosféricas (estilo Voyager 2):** Síntesis