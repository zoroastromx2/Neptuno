export type UiClickType = "select" | "toggle" | "alert";

export class NeptuneAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;

  // Buffers procedurales reutilizables (0 bytes externos)
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;

  // Voz 1: Viento supersónico de metano
  private windLowFilter: BiquadFilterNode | null = null;
  private windBandFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  // Voz 2: Ondas de plasma magnetosféricas (FM estilo Voyager 2)
  private plasmaCarrier: OscillatorNode | null = null;
  private plasmaMod: OscillatorNode | null = null;
  private plasmaModGain: GainNode | null = null;
  private plasmaFilter: BiquadFilterNode | null = null;
  private plasmaGain: GainNode | null = null;

  // Voz 3: Propulsores RCS de gas frío
  private rcsFilter: BiquadFilterNode | null = null;
  private rcsGain: GainNode | null = null;

  // Estado y control de polifonía para colisiones Rapier
  private enabled = false;
  private masterVolume = 0.7;
  private lastImpactMs = 0;
  private lastDustBurstMs = 0;
  private activeImpactVoices = 0;
  private readonly maxImpactVoices = 6;
  private autoUnlockCleanup: (() => void) | null = null;

  /**
   * Inicializa el grafo de audio tras el primer gesto del usuario (click o tecla).
   */
  public async init(): Promise<void> {
    if (typeof window === "undefined") return;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (
          window as unknown as {
            webkitAudioContext: typeof AudioContext;
          }
        ).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Bus maestro con compresor suave para evitar clipping al colisionar varios bloques
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.18;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.82;

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.masterGain.connect(this.analyser);

      this.pinkNoiseBuffer = this.createPinkNoiseBuffer(this.ctx, 4.0);
      this.whiteNoiseBuffer = this.createWhiteNoiseBuffer(this.ctx, 2.0);

      this.setupMethaneWind(this.ctx);
      this.setupMagnetospherePlasma(this.ctx);
      this.setupRcsThrusters(this.ctx);
    }

    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }
  }

  public bindAutoUnlock(): () => void {
    if (typeof window === "undefined") {
      return () => undefined;
    }
    if (this.autoUnlockCleanup) {
      return this.autoUnlockCleanup;
    }

    const unlock = () => {
      if (this.enabled) {
        void this.init();
      }
      cleanup();
    };
    const cleanup = () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      if (this.autoUnlockCleanup === cleanup) {
        this.autoUnlockCleanup = null;
      }
    };

    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock);
    this.autoUnlockCleanup = cleanup;
    return cleanup;
  }

  public async setEnabled(enable: boolean): Promise<void> {
    this.enabled = enable;
    if (enable) {
      await this.init();
    }
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const target = enable ? this.masterVolume : 0.0001;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.08);
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0.0001, Math.min(1.0, volume));
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    this.masterGain.gain.setTargetAtTime(
      this.masterVolume,
      this.ctx.currentTime,
      0.05,
    );
  }

  /**
   * Actualiza en cada frame la respuesta acústica según altitud y flujo magnético.
   * @param altitudeNorm 0 = rozando nubes superiores de Neptuno, 1 = espacio profundo
   * @param magneticFlux 0..1 calculado por computeMagneticFluxAtProbe()
   */
  public updateEnvironment(
    altitudeNorm: number,
    magneticFlux: number,
  ): void {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const alt = Math.max(0, Math.min(1, altitudeNorm));
    const flux = Math.max(0, Math.min(1, magneticFlux));

    // 1. Viento de metano: a menor altitud, más brillante y rugiente
    const proximity = 1.0 - alt;
    const proxCurve = proximity * proximity;

    if (this.windLowFilter && this.windBandFilter && this.windGain) {
      this.windLowFilter.frequency.setTargetAtTime(
        110 + proxCurve * 780,
        now,
        0.12,
      );
      this.windBandFilter.frequency.setTargetAtTime(
        240 + proxCurve * 1150,
        now,
        0.12,
      );
      this.windGain.gain.setTargetAtTime(
        0.05 + proxCurve * 0.34,
        now,
        0.12,
      );
    }

    // 2. Plasma magnetosférico (Voyager 2): sube al cruzar los óvalos aurorales desplazados 47°
    if (
      this.plasmaCarrier &&
      this.plasmaMod &&
      this.plasmaModGain &&
      this.plasmaFilter &&
      this.plasmaGain
    ) {
      const carrierHz = 58 + flux * 135;
      this.plasmaCarrier.frequency.setTargetAtTime(carrierHz, now, 0.15);
      // Relación inarmónica (2.718x) para timbre etéreo de ondas de radio espaciales
      this.plasmaMod.frequency.setTargetAtTime(
        carrierHz * 2.718,
        now,
        0.15,
      );
      this.plasmaModGain.gain.setTargetAtTime(
        18 + flux * 210,
        now,
        0.15,
      );
      this.plasmaFilter.frequency.setTargetAtTime(
        320 + flux * 1900,
        now,
        0.15,
      );
      this.plasmaGain.gain.setTargetAtTime(
        0.015 + flux * 0.16,
        now,
        0.15,
      );
    }
  }

  /**
   * Nivel de empuje RCS (0..1) cuando el usuario pilota la sonda 6-DOF.
   */
  public setThrustLevel(level: number): void {
    if (!this.ctx || !this.rcsGain || !this.rcsFilter || !this.enabled) {
      return;
    }
    const now = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, level));
    this.rcsGain.gain.setTargetAtTime(clamped * 0.24, now, 0.03);
    this.rcsFilter.frequency.setTargetAtTime(
      1250 + clamped * 1600,
      now,
      0.04,
    );
  }

  /**
   * Dispara un impacto cristalino procedural en colisiones Rapier contra bloques de hielo.
   */
  public triggerIceImpact(forceMagnitude: number): void {
    if (
      !this.ctx ||
      !this.compressor ||
      !this.whiteNoiseBuffer ||
      !this.enabled
    ) {
      return;
    }
    if (forceMagnitude < 0.18) return; // Ignora micro-contactos del solver

    const nowMs = performance.now();
    if (
      nowMs - this.lastImpactMs < 45 ||
      this.activeImpactVoices >= this.maxImpactVoices
    ) {
      return;
    }
    this.lastImpactMs = nowMs;
    this.activeImpactVoices++;

    const now = this.ctx.currentTime;
    // Normaliza la fuerza de Rapier con compresión logarítmica
    const intensity = Math.min(
      1.0,
      Math.log1p(forceMagnitude * 0.35) / 2.4,
    );

    // A) Crujido corto de hielo (ruido blanco filtrado 25ms)
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = this.whiteNoiseBuffer;
    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.value = 1800 + Math.random() * 2200;
    noiseFilter.Q.value = 2.8;

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.exponentialRampToValueAtTime(
      0.28 * intensity,
      now + 0.004,
    );
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.compressor);

    // B) Resonancia cristalina/metálica (dos senoidales desafinadas)
    const baseFreq = 720 + Math.random() * 1450 * (0.6 + 0.4 * intensity);
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = "sine";
    osc2.type = "triangle";
    osc1.frequency.setValueAtTime(baseFreq, now);
    osc2.frequency.setValueAtTime(
      baseFreq * (1.41 + Math.random() * 0.14),
      now,
    );
    // Pequeña caída de tono en el impacto
    osc1.frequency.exponentialRampToValueAtTime(
      baseFreq * 0.92,
      now + 0.19,
    );

    const chimeGain = this.ctx.createGain();
    chimeGain.gain.setValueAtTime(0.0001, now);
    chimeGain.gain.exponentialRampToValueAtTime(
      0.22 * intensity,
      now + 0.005,
    );
    chimeGain.gain.exponentialRampToValueAtTime(
      0.0001,
      now + 0.16 + intensity * 0.14,
    );

    osc1.connect(chimeGain);
    osc2.connect(chimeGain);
    chimeGain.connect(this.compressor);

    const stopTime = now + 0.34;
    noiseSrc.start(now, Math.random() * 1.2, 0.06);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(stopTime);
    osc2.stop(stopTime);

    osc1.onended = () => {
      noiseSrc.disconnect();
      noiseFilter.disconnect();
      noiseGain.disconnect();
      osc1.disconnect();
      osc2.disconnect();
      chimeGain.disconnect();
      this.activeImpactVoices = Math.max(0, this.activeImpactVoices - 1);
    };
  }

  /**
   * Reproduce el "hailstorm" de micropolvo de la PWS durante los cruces
   * del plano de anillos: micro-clics de ruido filtrado y estática de radio.
   */
  public triggerRingDustBurst(intensity: number): void {
    if (
      !this.ctx ||
      !this.compressor ||
      !this.whiteNoiseBuffer ||
      !this.enabled
    ) {
      return;
    }
    const nowMs = performance.now();
    if (nowMs - this.lastDustBurstMs < 40) {
      return;
    }
    this.lastDustBurstMs = nowMs;

    const strength = Math.max(0, Math.min(1, intensity));
    const now = this.ctx.currentTime;
    const clickCount = 10 + Math.floor(strength * 16);

    for (let index = 0; index < clickCount; index += 1) {
      const when = now + Math.random() * 0.11;
      const source = this.ctx.createBufferSource();
      source.buffer = this.whiteNoiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 2500 + Math.random() * 3500;
      filter.Q.value = 2.3 + Math.random() * 4;

      const gain = this.ctx.createGain();
      const peak = 0.012 + Math.random() * 0.05 * strength;
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(peak, when + 0.001);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.006);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor);
      source.start(when, Math.random() * 1.5, 0.006);
      source.onended = () => {
        source.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
    }

    const staticSource = this.ctx.createBufferSource();
    staticSource.buffer = this.whiteNoiseBuffer;
    const staticFilter = this.ctx.createBiquadFilter();
    staticFilter.type = "bandpass";
    staticFilter.frequency.value = 3200;
    staticFilter.Q.value = 0.7;
    const staticGain = this.ctx.createGain();
    staticGain.gain.setValueAtTime(0.0001, now);
    staticGain.gain.exponentialRampToValueAtTime(
      0.012 + strength * 0.022,
      now + 0.01,
    );
    staticGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    staticSource.connect(staticFilter);
    staticFilter.connect(staticGain);
    staticGain.connect(this.compressor);
    staticSource.start(now, Math.random() * 1.2, 0.14);
    staticSource.onended = () => {
      staticSource.disconnect();
      staticFilter.disconnect();
      staticGain.disconnect();
    };
  }

  /**
   * Pulsos de telemetría sintéticos para botones y selectores del HUD.
   */
  public playUiClick(type: UiClickType = "select"): void {
    if (!this.ctx || !this.compressor || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (type === "select") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(1320, now);
      osc.frequency.exponentialRampToValueAtTime(1760, now + 0.022);
    } else if (type === "toggle") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.028);
    } else {
      osc.type = "sine";
      osc.frequency.setValueAtTime(1980, now);
      osc.frequency.exponentialRampToValueAtTime(990, now + 0.06);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      now + (type === "alert" ? 0.07 : 0.032),
    );

    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.08);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  /**
   * Chirp de adquisición del Star Tracker de Voyager 2.
   */
  public playStarLockCue(isPrimary: boolean): void {
    if (!this.ctx || !this.compressor || !this.enabled) return;
    const ctx = this.ctx;
    const compressor = this.compressor;
    const frequencies = isPrimary ? [1560, 2080] : [1240, 1650];
    const now = ctx.currentTime;

    for (let index = 0; index < frequencies.length; index += 1) {
      const when = now + index * 0.038;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(frequencies[index], when);
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(0.055, when + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.018);
      osc.connect(gain);
      gain.connect(compressor);
      osc.start(when);
      osc.stop(when + 0.02);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    }
  }

  public playEphemerisCue(
    kind: "epoch" | "eclipse",
  ): void {
    if (!this.ctx || !this.compressor || !this.enabled) return;
    const ctx = this.ctx;
    const compressor = this.compressor;
    const now = ctx.currentTime;
    const frequencies =
      kind === "epoch" ? [523.25, 783.99] : [330, 495];

    for (
      let index = 0;
      index < frequencies.length;
      index += 1
    ) {
      const when =
        now +
        (kind === "epoch" ? index * 0.085 : index * 0.018);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === "epoch" ? "sine" : "triangle";
      osc.frequency.setValueAtTime(frequencies[index], when);
      if (kind === "eclipse") {
        osc.detune.value = index === 0 ? -5 : 6;
      }
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(
        kind === "epoch" ? 0.055 : 0.042,
        when + 0.012,
      );
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        when + (kind === "epoch" ? 0.22 : 0.34),
      );
      osc.connect(gain);
      gain.connect(compressor);
      osc.start(when);
      osc.stop(
        when + (kind === "epoch" ? 0.24 : 0.36),
      );
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    }
  }

  public playTimeWarpCue(
    rateSecPerSec: number,
    isPaused: boolean,
    liveSync = false,
  ): void {
    if (!this.ctx || !this.compressor || !this.enabled) return;
    const now = this.ctx.currentTime;

    if (isPaused || liveSync) {
      const ticks = [
        { offset: 0, frequency: 880 },
        { offset: 0.028, frequency: 620 },
      ];
      for (const tick of ticks) {
        const when = now + tick.offset;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(tick.frequency, when);
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.exponentialRampToValueAtTime(0.045, when + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.022);
        osc.connect(gain);
        gain.connect(this.compressor);
        osc.start(when);
        osc.stop(when + 0.03);
        osc.onended = () => {
          osc.disconnect();
          gain.disconnect();
        };
      }
      return;
    }

    const magnitude = Math.max(1, Math.abs(rateSecPerSec));
    const logarithmicPitch = Math.log10(1 + magnitude);
    const rising = rateSecPerSec >= 0;
    const startFrequency = 520;
    const endFrequency = rising
      ? Math.min(1_400, 520 + logarithmicPitch * 120)
      : Math.max(160, 520 - logarithmicPitch * 90);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = rising ? "sine" : "triangle";
    osc.frequency.setValueAtTime(startFrequency, now);
    osc.frequency.exponentialRampToValueAtTime(
      endFrequency,
      now + 0.06,
    );
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.07);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  public getFrequencyBinCount(): number {
    return this.analyser?.frequencyBinCount ?? 0;
  }

  public getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) {
      return false;
    }
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  public getDiagnostics(): {
    audioState: "uninitialized" | "suspended" | "running" | "closed";
    audioSampleRate: number;
    audioActiveVoices: number;
  } {
    const audioState = this.ctx
      ? this.ctx.state === "running"
        ? "running"
        : this.ctx.state === "closed"
          ? "closed"
          : "suspended"
      : "uninitialized";
    return {
      audioState,
      audioSampleRate: this.ctx ? this.ctx.sampleRate : 0,
      audioActiveVoices: this.activeImpactVoices,
    };
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.analyser = null;
    this.enabled = false;
  }

  // --- Constructores internos de voces continuas ---

  private setupMethaneWind(ctx: AudioContext): void {
    if (!this.pinkNoiseBuffer || !this.compressor) return;

    const src = ctx.createBufferSource();
    src.buffer = this.pinkNoiseBuffer;
    src.loop = true;

    this.windLowFilter = ctx.createBiquadFilter();
    this.windLowFilter.type = "lowpass";
    this.windLowFilter.frequency.value = 180;
    this.windLowFilter.Q.value = 1.4;

    this.windBandFilter = ctx.createBiquadFilter();
    this.windBandFilter.type = "bandpass";
    this.windBandFilter.frequency.value = 420;
    this.windBandFilter.Q.value = 3.2;

    // Dos LFOs lentos desincronizados para ráfagas orgánicas de viento supersónico
    const lfo1 = ctx.createOscillator();
    const lfo1Gain = ctx.createGain();
    lfo1.frequency.value = 0.09;
    lfo1Gain.gain.value = 75;
    lfo1.connect(lfo1Gain);
    lfo1Gain.connect(this.windLowFilter.frequency);

    const lfo2 = ctx.createOscillator();
    const lfo2Gain = ctx.createGain();
    lfo2.frequency.value = 0.17;
    lfo2Gain.gain.value = 140;
    lfo2.connect(lfo2Gain);
    lfo2Gain.connect(this.windBandFilter.frequency);

    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.08;

    src.connect(this.windLowFilter);
    src.connect(this.windBandFilter);
    this.windLowFilter.connect(this.windGain);
    this.windBandFilter.connect(this.windGain);
    this.windGain.connect(this.compressor);

    src.start();
    lfo1.start();
    lfo2.start();
  }

  private setupMagnetospherePlasma(ctx: AudioContext): void {
    if (!this.compressor) return;

    this.plasmaCarrier = ctx.createOscillator();
    this.plasmaCarrier.type = "sine";
    this.plasmaCarrier.frequency.value = 72;

    this.plasmaMod = ctx.createOscillator();
    this.plasmaMod.type = "sine";
    this.plasmaMod.frequency.value = 195.7;

    this.plasmaModGain = ctx.createGain();
    this.plasmaModGain.gain.value = 35;

    this.plasmaFilter = ctx.createBiquadFilter();
    this.plasmaFilter.type = "bandpass";
    this.plasmaFilter.frequency.value = 480;
    this.plasmaFilter.Q.value = 4.5;

    // Retardo espacial con retroalimentación suave (efecto shimmer magnetosférico)
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.29;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.38;

    this.plasmaGain = ctx.createGain();
    this.plasmaGain.gain.value = 0.02;

    this.plasmaMod.connect(this.plasmaModGain);
    this.plasmaModGain.connect(this.plasmaCarrier.frequency);
    this.plasmaCarrier.connect(this.plasmaFilter);

    this.plasmaFilter.connect(this.plasmaGain);
    this.plasmaFilter.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(this.plasmaGain);

    this.plasmaGain.connect(this.compressor);

    this.plasmaCarrier.start();
    this.plasmaMod.start();
  }

  private setupRcsThrusters(ctx: AudioContext): void {
    if (!this.whiteNoiseBuffer || !this.compressor) return;

    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuffer;
    src.loop = true;

    this.rcsFilter = ctx.createBiquadFilter();
    this.rcsFilter.type = "highpass";
    this.rcsFilter.frequency.value = 1400;
    this.rcsFilter.Q.value = 0.8;

    this.rcsGain = ctx.createGain();
    this.rcsGain.gain.value = 0.0001;

    src.connect(this.rcsFilter);
    this.rcsFilter.connect(this.rcsGain);
    this.rcsGain.connect(this.compressor);

    src.start();
  }

  /**
   * Ruido rosa filtrado matemáticamente (algoritmo de Paul Kellet).
   */
  private createPinkNoiseBuffer(
    ctx: AudioContext,
    seconds: number,
  ): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] =
        (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private createWhiteNoiseBuffer(
    ctx: AudioContext,
    seconds: number,
  ): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }
}

export const neptuneAudio = new NeptuneAudioEngine();
