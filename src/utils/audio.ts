/**
 * Immersive Web Audio API sound generator for Backrooms: Strategic Survival.
 * Synthesizes all sound effects, ambient drone, walkie-talkie static,
 * and retro synthetic survivor voices dynamically in the browser.
 */

class SoundManager {
  private ctx: AudioContext | null = null;
  private ambientOsc: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;
  private staticGain: GainNode | null = null;
  private staticOsc: AudioWorkletNode | ScriptProcessorNode | null = null;
  private isMuted: boolean = false;

  constructor() {
    // AudioContext will be initialized on first user interaction
  }

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.startAmbientDrone();
    } catch (e) {
      console.warn("Failed to initialize AudioContext:", e);
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.ctx) {
      if (this.isMuted) {
        this.ctx.suspend();
      } else {
        this.ctx.resume();
      }
    }
    return this.isMuted;
  }

  getMuted() {
    return this.isMuted;
  }

  private startAmbientDrone() {
    if (!this.ctx || this.isMuted) return;

    // Famous hum of fluorescent lights
    // Floor 0 hum: 60Hz hum + 120Hz harmonics
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gainNode = this.ctx.createGain();

    osc1.type = "sawtooth";
    osc1.frequency.value = 60; // 60 Hz hum

    osc2.type = "sine";
    osc2.frequency.value = 120; // 120 Hz harmonic

    filter.type = "lowpass";
    filter.frequency.value = 180; // filter out high buzz

    gainNode.gain.value = 0.04; // low, background humming

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc1.start();
    osc2.start();

    this.ambientOsc = osc1;
    this.ambientGain = gainNode;
  }

  // Set drone flickering based on visual hum levels
  setHumFlicker(intensity: number) {
    if (!this.ambientGain || !this.ctx || this.isMuted) return;
    // fluctuate the gain depending on flicker intensity (0 to 1)
    const baseGain = 0.04;
    this.ambientGain.gain.setValueAtTime(
      baseGain * (1 - intensity * 0.8),
      this.ctx.currentTime
    );
  }

  setHumPitch(pitch: number) {
    if (!this.ambientOsc || !this.ctx || this.isMuted) return;
    this.ambientOsc.frequency.setValueAtTime(pitch, this.ctx.currentTime);
  }

  playClick() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(1000, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.05);

    gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.05);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.05);
  }

  playFlashlightClick() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(1500, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(800, this.ctx.currentTime + 0.03);

    gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.03);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.03);
  }

  playPickup() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(300, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(800, this.ctx.currentTime + 0.2);

    osc2.type = "sine";
    osc2.frequency.setValueAtTime(450, this.ctx.currentTime);
    osc2.frequency.exponentialRampToValueAtTime(1200, this.ctx.currentTime + 0.2);

    gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.25);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc2.start();
    osc.stop(this.ctx.currentTime + 0.25);
    osc2.stop(this.ctx.currentTime + 0.25);
  }

  playHeal() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(261.63, this.ctx.currentTime); // C4
    osc.frequency.setValueAtTime(329.63, this.ctx.currentTime + 0.08); // E4
    osc.frequency.setValueAtTime(392.00, this.ctx.currentTime + 0.16); // G4
    osc.frequency.setValueAtTime(523.25, this.ctx.currentTime + 0.24); // C5

    gain.gain.setValueAtTime(0.0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.1, this.ctx.currentTime + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.5);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.5);
  }

  playHurt() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(120, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(40, this.ctx.currentTime + 0.3);

    gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.3);
  }

  playSanityDrop() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(80, this.ctx.currentTime);
    // eerie wobbly sweep
    for (let i = 0; i < 6; i++) {
      osc.frequency.linearRampToValueAtTime(80 + (i % 2 === 0 ? 15 : -15), this.ctx.currentTime + i * 0.1);
    }
    osc.frequency.exponentialRampToValueAtTime(30, this.ctx.currentTime + 0.6);

    gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.6);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.6);
  }

  playWeaponSound(soundType: string, distanceRatio: number = 1) {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const vol = Math.max(0, 1 - distanceRatio);
    if (vol <= 0) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, this.ctx.currentTime);

    switch (soundType) {
      case "punch": {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(120, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(30, this.ctx.currentTime + 0.08);

        gain.gain.linearRampToValueAtTime(0.15 * vol, this.ctx.currentTime + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.1);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.1);
        break;
      }
      case "swing": {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(150, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(50, this.ctx.currentTime + 0.15);

        gain.gain.linearRampToValueAtTime(0.1 * vol, this.ctx.currentTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.2);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.2);
        break;
      }
      case "pistol": {
        // High frequency transient + noise burst
        const bufferSize = this.ctx.sampleRate * 0.15;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const noiseNode = this.ctx.createBufferSource();
        noiseNode.buffer = buffer;

        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = "bandpass";
        noiseFilter.frequency.value = 1000;

        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(400, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(40, this.ctx.currentTime + 0.12);

        const oscGain = this.ctx.createGain();
        oscGain.gain.setValueAtTime(0.25 * vol, this.ctx.currentTime);
        oscGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.12);

        gain.gain.setValueAtTime(0.3 * vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

        osc.connect(oscGain);
        oscGain.connect(this.ctx.destination);

        noiseNode.connect(noiseFilter);
        noiseFilter.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.12);
        noiseNode.start();
        noiseNode.stop(this.ctx.currentTime + 0.15);
        break;
      }
      case "shotgun": {
        // Double gunshot noise blast
        const bufferSize = this.ctx.sampleRate * 0.3;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const noiseNode = this.ctx.createBufferSource();
        noiseNode.buffer = buffer;

        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = "lowpass";
        noiseFilter.frequency.value = 800;

        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(250, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(30, this.ctx.currentTime + 0.25);

        const oscGain = this.ctx.createGain();
        oscGain.gain.setValueAtTime(0.4 * vol, this.ctx.currentTime);
        oscGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.25);

        gain.gain.setValueAtTime(0.5 * vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.3);

        osc.connect(oscGain);
        oscGain.connect(this.ctx.destination);

        noiseNode.connect(noiseFilter);
        noiseFilter.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.25);
        noiseNode.start();
        noiseNode.stop(this.ctx.currentTime + 0.3);
        break;
      }
      case "smg": {
        // Fast sharp snap
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(500, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.08);

        gain.gain.setValueAtTime(0.2 * vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.08);
        break;
      }
      case "taser": {
        // High frequency electrical hum + sparks
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(250, this.ctx.currentTime);
        // vibrate frequency
        for (let i = 0; i < 8; i++) {
          osc.frequency.setValueAtTime(250 + (i % 2 === 0 ? 300 : -100), this.ctx.currentTime + i * 0.02);
        }

        gain.gain.setValueAtTime(0.18 * vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.18);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.18);
        break;
      }
      case "splash": {
        osc.type = "sine";
        osc.frequency.setValueAtTime(600, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(150, this.ctx.currentTime + 0.2);

        gain.gain.setValueAtTime(0.15 * vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.2);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.2);
        break;
      }
      case "flare": {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(800, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(300, this.ctx.currentTime + 0.4);

        gain.gain.setValueAtTime(0.15 * vol, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.2 * vol, this.ctx.currentTime + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.4);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.4);
        break;
      }
    }
  }

  playRadioBeep() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    // Standard walkie talkie double chirp
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(880, this.ctx.currentTime);
    osc.frequency.setValueAtTime(1760, this.ctx.currentTime + 0.06);

    gain.gain.setValueAtTime(0.03, this.ctx.currentTime);
    gain.gain.setValueAtTime(0.0, this.ctx.currentTime + 0.05);
    gain.gain.setValueAtTime(0.03, this.ctx.currentTime + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }

  playRadioStatic(durationMs: number, signalStrength: number) {
    this.init();
    if (!this.ctx || this.isMuted) return;

    // generate a burst of bandpassed white noise to represent static
    const strengthRatio = Math.max(0, Math.min(100, signalStrength)) / 100;
    const staticVolume = 0.08 * (1.2 - strengthRatio); // weaker signal = louder static

    const duration = durationMs / 1000;
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseNode = this.ctx.createBufferSource();
    noiseNode.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1200;
    filter.Q.value = 1.0;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(staticVolume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    noiseNode.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    noiseNode.start();
    noiseNode.stop(this.ctx.currentTime + duration);
  }

  /**
   * Synthesizes retro-cyber voice radio communication.
   * Modulates square and sine waves sequentially to read out the message text
   * like procedural radio transmissions, adjusted by signalStrength and survivor pitch!
   */
  speakPhrase(text: string, voicePitch: number, signalStrength: number) {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const strengthRatio = Math.max(0, Math.min(100, signalStrength)) / 100;
    if (strengthRatio <= 0.05) {
      // Too weak to speak, just static
      this.playRadioStatic(600, 0);
      return;
    }

    this.playRadioStatic(200, signalStrength);

    // Filter text to speak short modular sounds
    const words = text.split(/\s+/);
    const timePerSyllable = 0.08;
    let delay = 0.1;

    // Restrict syllables to prevent AudioContext congestion
    const maxSyllables = Math.min(15, words.length * 2);
    let syllablesPlayed = 0;

    for (let i = 0; i < words.length && syllablesPlayed < maxSyllables; i++) {
      const word = words[i].toLowerCase();
      // break word into 1-2 chunks
      const syllableCount = word.length > 5 ? 2 : 1;

      for (let s = 0; s < syllableCount; s++) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = s % 2 === 0 ? "triangle" : "square";
        
        // modulation frequency based on letters
        const baseFreq = voicePitch * (110 + (word.charCodeAt(s % word.length) || 120) * 0.8);
        osc.frequency.setValueAtTime(baseFreq, this.ctx.currentTime + delay);
        osc.frequency.linearRampToValueAtTime(baseFreq * 0.9, this.ctx.currentTime + delay + timePerSyllable);

        filter.type = "bandpass";
        filter.frequency.setValueAtTime(1000 + (s * 200), this.ctx.currentTime + delay);

        // adjust volume based on signal strength
        const syllableVol = 0.05 * strengthRatio;
        gain.gain.setValueAtTime(0, this.ctx.currentTime + delay);
        gain.gain.linearRampToValueAtTime(syllableVol, this.ctx.currentTime + delay + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + delay + timePerSyllable);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(this.ctx.currentTime + delay);
        osc.stop(this.ctx.currentTime + delay + timePerSyllable);

        delay += timePerSyllable + 0.02;
        syllablesPlayed++;
      }
    }

    setTimeout(() => {
      this.playRadioBeep();
    }, (delay + 0.1) * 1000);
  }

  playEnemyScream(type: string, distanceRatio: number = 1) {
    this.init();
    if (!this.ctx || this.isMuted) return;

    const vol = Math.max(0, 1 - distanceRatio);
    if (vol <= 0.05) return;

    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    switch (type) {
      case "smiler": {
        // creepy static whistle
        osc.type = "sine";
        osc.frequency.setValueAtTime(2000, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(8000, this.ctx.currentTime + 0.4);

        gain.gain.setValueAtTime(0.08 * vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.45);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.45);
        break;
      }
      case "hound": {
        // low growl and rapid bark
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(110, this.ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(70, this.ctx.currentTime + 0.2);

        gain.gain.setValueAtTime(0.2 * vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.2);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.2);
        break;
      }
      default: {
        // generic horrific sweep
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(150, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1200, this.ctx.currentTime + 0.3);

        osc2.type = "square";
        osc2.frequency.setValueAtTime(250, this.ctx.currentTime);
        osc2.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.35);

        gain.gain.setValueAtTime(0.15 * vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.4);

        osc.connect(gain);
        osc2.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc2.start();
        osc.stop(this.ctx.currentTime + 0.4);
        osc2.stop(this.ctx.currentTime + 0.4);
        break;
      }
    }
  }

  playCreepyWhisper() {
    this.init();
    if (!this.ctx || this.isMuted) return;

    let pannerNode: StereoPannerNode | null = null;
    try {
      if (this.ctx.createStereoPanner) {
        pannerNode = this.ctx.createStereoPanner();
        // Randomly place whisper to the left or right (-1 to +1)
        pannerNode.pan.value = Math.random() * 1.6 - 0.8;
      }
    } catch (e) {
      console.warn("StereoPanner not supported:", e);
    }

    const duration = 1.8 + Math.random() * 1.4; // 1.8 to 3.2 seconds
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Simple lowpass filter to make it softer pink-ish whisper noise
      lastOut = 0.88 * lastOut + 0.12 * white;
      data[i] = lastOut;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 6;
    filter.frequency.setValueAtTime(400 + Math.random() * 300, this.ctx.currentTime);
    // Modulate bandpass frequency to simulate creepy whispering formants
    filter.frequency.exponentialRampToValueAtTime(1200 + Math.random() * 800, this.ctx.currentTime + duration * 0.4);
    filter.frequency.exponentialRampToValueAtTime(250 + Math.random() * 250, this.ctx.currentTime + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.06 + Math.random() * 0.05, this.ctx.currentTime + duration * 0.25); // faint whisper
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    // Eerie low-frequency rumble sub oscillator
    const subOsc = this.ctx.createOscillator();
    subOsc.type = "sine";
    subOsc.frequency.setValueAtTime(55 + Math.random() * 15, this.ctx.currentTime);
    subOsc.frequency.linearRampToValueAtTime(32, this.ctx.currentTime + duration);
    
    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0, this.ctx.currentTime);
    subGain.gain.linearRampToValueAtTime(0.02, this.ctx.currentTime + duration * 0.3);
    subGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    subOsc.connect(subGain);

    if (pannerNode) {
      gain.connect(pannerNode);
      subGain.connect(pannerNode);
      pannerNode.connect(this.ctx.destination);
    } else {
      gain.connect(this.ctx.destination);
      subGain.connect(this.ctx.destination);
    }

    noise.start();
    subOsc.start();

    noise.stop(this.ctx.currentTime + duration);
    subOsc.stop(this.ctx.currentTime + duration);
  }
}

export const sound = new SoundManager();
