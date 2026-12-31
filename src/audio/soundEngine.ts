export type SoundMode = 'tick' | 'beep' | 'both';

class CountdownSoundEngine {
  private audioCtx: AudioContext | null = null;
  private inputNode: AudioNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public async init(): Promise<void> {
    if (!this.audioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(4, ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      compressor.release.setValueAtTime(0.18, ctx.currentTime);

      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.85;

      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      this.audioCtx = ctx;
      this.inputNode = compressor;

      const bufferSize = Math.floor(ctx.sampleRate * 1.5);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }
  }

  public isReady(): boolean {
    return Boolean(this.audioCtx && this.audioCtx.state === 'running' && this.inputNode);
  }

  public playCountdownCue(secondsLeft: number, mode: SoundMode): void {
    if (!this.isReady()) return;

    if (mode === 'tick' || mode === 'both') {
      this.playClockTick(secondsLeft, mode === 'both' ? 0.9 : 1.0);
    }
    if (mode === 'beep' || mode === 'both') {
      this.playBeep(secondsLeft, mode === 'both' ? 0.45 : 1.0);
    }
  }

  /**
   * Realistic mechanical clock tick-tock with alternating pitch/timbre
   * and stronger escapement tension during the final 3 seconds.
   */
  public playClockTick(secondsLeft: number, volumeScale = 1.0): void {
    if (!this.audioCtx || !this.inputNode || !this.noiseBuffer) return;

    const ctx = this.audioCtx;
    const now = ctx.currentTime;
    const isTik = secondsLeft % 2 === 0;
    const isCritical = secondsLeft <= 3;
    const urgencyBoost = isCritical ? 1.25 : 1.0;

    // 1. Primary escapement impulse (bandpass filtered short noise burst)
    const burst = ctx.createBufferSource();
    burst.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      isTik ? (isCritical ? 2950 : 2500) : isCritical ? 2250 : 1900,
      now
    );
    filter.Q.setValueAtTime(7.5, now);

    const burstGain = ctx.createGain();
    burstGain.gain.setValueAtTime(0.001, now);
    burstGain.gain.exponentialRampToValueAtTime(0.46 * volumeScale * urgencyBoost, now + 0.002);
    burstGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

    burst.connect(filter);
    filter.connect(burstGain);
    burstGain.connect(this.inputNode);
    burst.start(now, Math.random() * 0.6, 0.04);

    // 2. Crisp metallic latch transient click
    const click = ctx.createBufferSource();
    click.buffer = this.noiseBuffer;

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(isTik ? 5200 : 4200, now);

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.001, now);
    clickGain.gain.exponentialRampToValueAtTime(0.24 * volumeScale * urgencyBoost, now + 0.001);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.009);

    click.connect(highpass);
    highpass.connect(clickGain);
    clickGain.connect(this.inputNode);
    click.start(now, Math.random() * 0.6, 0.015);

    // 3. Resonant wooden clock-case body ping
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    const startFreq = isTik ? (isCritical ? 1120 : 960) : isCritical ? 880 : 760;
    bodyOsc.frequency.setValueAtTime(startFreq, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(startFreq * 0.58, now + 0.036);

    bodyGain.gain.setValueAtTime(0.001, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.22 * volumeScale * urgencyBoost, now + 0.002);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(this.inputNode);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.05);

    // 4. Subtle tension low pulse / escapement resonance on final 5 seconds
    if (secondsLeft <= 5) {
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(isCritical ? 118 : 96, now);
      subOsc.frequency.exponentialRampToValueAtTime(42, now + 0.14);

      const subPeak = (isCritical ? 0.3 : 0.16) * volumeScale;
      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.exponentialRampToValueAtTime(subPeak, now + 0.008);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      subOsc.connect(subGain);
      subGain.connect(this.inputNode);
      subOsc.start(now);
      subOsc.stop(now + 0.18);
    }

    // 5. Tiny escapement double-tick echo (makes it sound authentically mechanical)
    const echoTime = now + 0.052;
    const echo = ctx.createBufferSource();
    echo.buffer = this.noiseBuffer;

    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'bandpass';
    echoFilter.frequency.setValueAtTime(isTik ? 3600 : 2900, echoTime);
    echoFilter.Q.setValueAtTime(5, echoTime);

    const echoGain = ctx.createGain();
    echoGain.gain.setValueAtTime(0.001, echoTime);
    echoGain.gain.exponentialRampToValueAtTime(0.08 * volumeScale, echoTime + 0.0015);
    echoGain.gain.exponentialRampToValueAtTime(0.001, echoTime + 0.012);

    echo.connect(echoFilter);
    echoFilter.connect(echoGain);
    echoGain.connect(this.inputNode);
    echo.start(echoTime, Math.random() * 0.6, 0.02);
  }

  public playBeep(secondsLeft: number, volumeScale = 1.0): void {
    if (!this.audioCtx || !this.inputNode) return;

    const ctx = this.audioCtx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const frequency = secondsLeft <= 3 ? 880 : 660;
    const duration = secondsLeft <= 3 ? 0.18 : 0.13;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.24 * volumeScale, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.inputNode);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playCelebration(short = false): void {
    if (!this.audioCtx || !this.inputNode) return;

    const ctx = this.audioCtx;
    const now = ctx.currentTime;
    const notes = short ? [523.25, 783.99] : [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.2, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + (short ? 0.35 : 0.95));

      osc.connect(gain);
      gain.connect(this.inputNode!);

      osc.start(start);
      osc.stop(start + (short ? 0.4 : 1.0));
    });
  }

  public playFirework(panValue = 0): void {
    if (!this.audioCtx || !this.inputNode || !this.noiseBuffer) return;

    const ctx = this.audioCtx;
    const now = ctx.currentTime;
    let dest: AudioNode = this.inputNode;

    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.9, Math.min(0.9, panValue));
      panner.connect(this.inputNode);
      dest = panner;
    }

    const boomOsc = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boomOsc.type = 'sine';
    boomOsc.frequency.setValueAtTime(140, now);
    boomOsc.frequency.exponentialRampToValueAtTime(32, now + 0.35);

    boomGain.gain.setValueAtTime(0.001, now);
    boomGain.gain.exponentialRampToValueAtTime(0.42, now + 0.015);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    boomOsc.connect(boomGain);
    boomGain.connect(dest);
    boomOsc.start(now);
    boomOsc.stop(now + 0.45);

    const burstSrc = ctx.createBufferSource();
    burstSrc.buffer = this.noiseBuffer;
    const burstFilter = ctx.createBiquadFilter();
    burstFilter.type = 'lowpass';
    burstFilter.frequency.setValueAtTime(2200, now);
    burstFilter.frequency.exponentialRampToValueAtTime(260, now + 0.5);

    const burstGain = ctx.createGain();
    burstGain.gain.setValueAtTime(0.001, now);
    burstGain.gain.exponentialRampToValueAtTime(0.3, now + 0.02);
    burstGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    burstSrc.connect(burstFilter);
    burstFilter.connect(burstGain);
    burstGain.connect(dest);
    burstSrc.start(now, 0, 0.6);

    for (let i = 0; i < 4; i++) {
      const t = now + 0.14 + Math.random() * 0.35;
      const crackleSrc = ctx.createBufferSource();
      crackleSrc.buffer = this.noiseBuffer;

      const crackleFilter = ctx.createBiquadFilter();
      crackleFilter.type = 'highpass';
      crackleFilter.frequency.setValueAtTime(2600 + Math.random() * 1500, t);

      const crackleGain = ctx.createGain();
      crackleGain.gain.setValueAtTime(0.001, t);
      crackleGain.gain.exponentialRampToValueAtTime(0.13, t + 0.008);
      crackleGain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

      crackleSrc.connect(crackleFilter);
      crackleFilter.connect(crackleGain);
      crackleGain.connect(dest);
      crackleSrc.start(t, Math.random() * 0.5, 0.06);
    }
  }
}

export const soundEngine = new CountdownSoundEngine();
