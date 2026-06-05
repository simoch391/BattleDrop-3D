// Self-contained Web Audio API powered retro sound effects synthesizer
// Avoids remote files and starts on user gesture gracefully.
class SoundEffects {
  private ctx: AudioContext | null = null;
  private masterVolume: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private isMusicPlaying: boolean = false;
  private synthLoopId: any = null;
  private mockFrequencyData: number[] = Array(32).fill(0).map(() => Math.random() * 80);

  private init() {
    if (this.ctx) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioContextClass();
      
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64; // Small fft for low frequency bins (perfect for custom visuals)

      this.masterVolume = this.ctx.createGain();
      this.masterVolume.gain.setValueAtTime(0.44, this.ctx.currentTime); // default comfortable volume

      // Route through analyser
      this.analyser.connect(this.masterVolume);
      this.masterVolume.connect(this.ctx.destination);

      // Start procedural beautiful background ambient music soundtrack loop
      this.startSynthwaveMusic();
    } catch (e) {
      console.warn("Web Audio API not supported", e);
    }
  }

  private resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public playMusic() {
    this.resume();
  }

  public stopMusic() {
    if (this.synthLoopId) {
      clearInterval(this.synthLoopId);
      this.synthLoopId = null;
    }
    this.isMusicPlaying = false;
  }

  /**
   * Safe getter for real-time sound audio frequency data stream.
   * Melds dynamic actual WebAudio FFT registers with a continuous sinusoidal carrier fallback,
   * guaranteeing gorgeous visual display movement even if browser audio contextual permission hasn't granted yet!
   */
  public getFrequencyData(): number[] {
    // Continuous dynamic wave carrier for organic micro-movement fallback
    const time = Date.now() * 0.0035;
    this.mockFrequencyData = this.mockFrequencyData.map((val, idx) => {
      const carrier = 15 + Math.sin(time + idx * 0.5) * 12 + Math.cos(time * 0.65 - idx * 0.3) * 10;
      return carrier;
    });

    if (!this.analyser || !this.ctx || this.ctx.state === 'suspended') {
      return this.mockFrequencyData;
    }

    const bufferLength = this.analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    this.analyser.getByteFrequencyData(dataArray);

    // Convert Uint8Array to normal number array
    const result: number[] = [];
    for (let i = 0; i < bufferLength; i++) {
      // Blend 60% real analyzer output + 40% organic fallback wave so it always surges beautifully
      const realVal = dataArray[i];
      const fallback = this.mockFrequencyData[i] || 0;
      result.push(realVal > 0 ? (realVal * 0.7 + fallback * 0.3) : fallback);
    }
    return result;
  }

  private startSynthwaveMusic() {
    if (this.isMusicPlaying) return;
    this.isMusicPlaying = true;
    
    let step = 0;
    // Epic cyber sci-fi chord roots
    const roots = [55, 55, 43.65, 48.99]; // A1, A1, F1, G1 in Hz (Super deep sub-bass punch!)
    const scales = [
      [110, 130.81, 164.81, 196.00, 220.00], // Amin pentatonic
      [110, 130.81, 164.81, 196.00, 220.00], 
      [87.31, 110.00, 130.81, 146.83, 174.61], // Fmaj scale
      [97.99, 123.47, 146.83, 164.81, 196.00]  // G scale
    ];

    this.synthLoopId = setInterval(() => {
      if (!this.ctx || this.ctx.state === 'suspended') return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      
      const chordIndex = Math.floor(step / 16) % roots.length;
      const rootHz = roots[chordIndex];
      const scale = scales[chordIndex];

      // A. Heavy Analog Cyber Bass Kick - on step 0, 4, 8, 12, 16...
      if (step % 2 === 0) {
        const bassOsc = ctx.createOscillator();
        const bassGain = ctx.createGain();
        const lowpass = ctx.createBiquadFilter();

        bassOsc.type = 'sawtooth';
        // Alternating octaves for bouncing retro synth bassline
        const octMultiplier = (step % 4 === 0) ? 1.0 : 1.5;
        bassOsc.frequency.setValueAtTime(rootHz * octMultiplier, now);
        bassOsc.frequency.exponentialRampToValueAtTime(rootHz * 0.4 * octMultiplier, now + 0.16);

        lowpass.type = 'lowpass';
        lowpass.frequency.setValueAtTime(260, now);

        bassOsc.connect(lowpass);
        lowpass.connect(bassGain);
        
        // Connect to analyser for mapping
        bassGain.connect(this.analyser!);

        // Play bass slightly quieter for perfect backdrop breathing room
        bassGain.gain.setValueAtTime(0.18, now);
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        
        bassOsc.start(now);
        bassOsc.stop(now + 0.2);
      }

      // B. Space Grooves / Melodic Arpeggios notes triggers
      if (step % 2 === 1 || Math.random() < 0.35) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const bandpass = ctx.createBiquadFilter();

        // Select scale tones based on current chord root
        const noteFreq = scale[Math.floor(Math.random() * scale.length)] * 2.0; // transpose up an octave for clarity
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(noteFreq, now);

        // Analog resonant sweep
        bandpass.type = 'bandpass';
        bandpass.Q.value = 6.0;
        bandpass.frequency.setValueAtTime(900, now);
        bandpass.frequency.exponentialRampToValueAtTime(220, now + 0.15);

        osc.connect(bandpass);
        bandpass.connect(gain);
        gain.connect(this.analyser!);

        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

        osc.start(now);
        osc.stop(now + 0.16);
      }

      // C. Accent Electro-drums Snare Snaps on 4th beats
      if (step % 8 === 4) {
        const snareOsc = ctx.createOscillator();
        const snareGain = ctx.createGain();
        
        snareOsc.type = 'triangle';
        snareOsc.frequency.setValueAtTime(140, now);
        snareOsc.frequency.exponentialRampToValueAtTime(40, now + 0.12);

        snareOsc.connect(snareGain);
        snareGain.connect(this.analyser!);

        snareGain.gain.setValueAtTime(0.16, now);
        snareGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

        snareOsc.start(now);
        snareOsc.stop(now + 0.15);

        // Add cyber high-hat sizzle
        const hatOsc = ctx.createOscillator();
        const hatGain = ctx.createGain();
        const hiFilter = ctx.createBiquadFilter();

        hatOsc.type = 'sawtooth';
        hatOsc.frequency.setValueAtTime(10000, now);

        hiFilter.type = 'highpass';
        hiFilter.frequency.setValueAtTime(7000, now);

        hatOsc.connect(hiFilter);
        hiFilter.connect(hatGain);
        hatGain.connect(this.analyser!);

        hatGain.gain.setValueAtTime(0.03, now);
        hatGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

        hatOsc.start(now);
        hatOsc.stop(now + 0.06);
      }

      step = (step + 1) % 64;
    }, 140);
  }

  public playShootSound(isPlayer: boolean, type: 'AR' | 'Gold' | 'Sniper' = 'AR') {
    this.resume();
    const ctx = this.ctx;
    if (!ctx || !this.masterVolume) return;

    if (isPlayer) {
      if (type === 'Sniper') {
        // Heavy sniper gunshot
        const osc = ctx.createOscillator();
        const noise = this.createNoiseBuffer();
        const noiseNode = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(10, ctx.currentTime + 0.35);

        if (noise) {
          noiseNode.buffer = noise;
          noiseNode.connect(filter);
          noiseNode.start();
        }

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1000, ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(10, ctx.currentTime + 0.3);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterVolume);

        gain.gain.setValueAtTime(0.8, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);

        osc.start();
        osc.stop(ctx.currentTime + 0.45);
      } else if (type === 'Gold') {
        // Futuristic sci-fi golden pulse
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(880, ctx.currentTime);
        osc1.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.12);

        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(440, ctx.currentTime);
        osc2.frequency.linearRampToValueAtTime(110, ctx.currentTime + 0.12);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(this.masterVolume);

        gain.gain.setValueAtTime(0.5, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.14);

        osc1.start();
        osc2.start();
        osc1.stop(ctx.currentTime + 0.15);
        osc2.stop(ctx.currentTime + 0.15);
      } else {
        // Standard Assault Rifle shot
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(240, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.15);

        osc.connect(gain);
        gain.connect(this.masterVolume);

        gain.gain.setValueAtTime(0.4, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.16);

        osc.start();
        osc.stop(ctx.currentTime + 0.17);
      }
    } else {
      // Enemy bots high-speed laser zaps
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(1200, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.18);

      osc.connect(gain);
      gain.connect(this.masterVolume);

      gain.gain.setValueAtTime(0.18, ctx.currentTime); // keep bot volume comfortable since there are 100 bots
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.19);

      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    }
  }

  public playDamageSound() {
    this.resume();
    const ctx = this.ctx;
    if (!ctx || !this.masterVolume) return;

    // A low-frequency organic hit/crunch sound
    const osc = ctx.createOscillator();
    const noise = this.createNoiseBuffer();
    const noiseNode = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(30, ctx.currentTime + 0.2);

    if (noise) {
      noiseNode.buffer = noise;
      noiseNode.connect(filter);
      noiseNode.start();
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(300, ctx.currentTime);
    filter.frequency.linearRampToValueAtTime(50, ctx.currentTime + 0.25);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterVolume);

    gain.gain.setValueAtTime(0.8, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.28);

    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  }

  public playJumpSound() {
    this.resume();
    const ctx = this.ctx;
    if (!ctx || !this.masterVolume) return;

    // Pitch sweep up for jumping: retro spring bounce!
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(450, ctx.currentTime + 0.15);

    osc.connect(gain);
    gain.connect(this.masterVolume);

    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.16);

    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  }

  public playKillSound() {
    this.resume();
    const ctx = this.ctx;
    if (!ctx || !this.masterVolume) return;

    // Double-ringing major chord metallic click (headshot indicator ring!)
    const now = ctx.currentTime;
    const notes = [987.77, 1318.51]; // B5 and E6
    
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.04);
      osc.connect(gain);
      gain.connect(this.masterVolume!);

      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.35, now + idx * 0.04 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.2);

      osc.start(now + idx * 0.04);
      osc.stop(now + idx * 0.04 + 0.22);
    });
  }

  public playDeathSound() {
    this.resume();
    const ctx = this.ctx;
    if (!ctx || !this.masterVolume) return;

    // Sad descending low pitch drop synth
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(20, ctx.currentTime + 0.8);

    osc.connect(gain);
    gain.connect(this.masterVolume);

    gain.gain.setValueAtTime(0.65, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.85);

    osc.start();
    osc.stop(ctx.currentTime + 0.9);
  }

  public playWinSound() {
    this.resume();
    const ctx = this.ctx;
    if (!ctx || !this.masterVolume) return;

    // Epic triumphal polyphonic major chord arpeggio sweep ("BOOYAH!")
    const now = ctx.currentTime;
    const tempo = 0.09;
    const root = 196.00; // G3
    const majorArpeggio = [1, 1.25, 1.5, 2.0, 2.5, 3.0, 4.0]; // G3, B3, D4, G4, B4, D5, G5

    majorArpeggio.forEach((mult, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const delayTime = index * tempo;

      // Sparkly square synthesiser wave
      osc.type = index % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(root * mult, now + delayTime);

      // Add cool vibrato LFO
      const vibrato = ctx.createOscillator();
      const vibratoGain = ctx.createGain();
      vibrato.frequency.value = 8; // 8Hz
      vibratoGain.gain.value = root * mult * 0.02; // tiny pitch shift
      vibrato.connect(vibratoGain);
      vibratoGain.connect(osc.frequency);
      vibrato.start(now + delayTime);

      osc.connect(gain);
      gain.connect(this.masterVolume!);

      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.4, now + delayTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delayTime + 0.7);

      osc.start(now + delayTime);
      vibrato.stop(now + delayTime + 0.72);
      osc.stop(now + delayTime + 0.72);
    });
  }

  private createNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    try {
      const bufferSize = this.ctx.sampleRate * 0.5; // half second buffer
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    } catch {
      return null;
    }
  }
}

export const soundEffects = new SoundEffects();
