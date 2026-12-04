import * as THREE from 'three';

export interface AudioSample {
  /** Niveau des graves (0..1) — pilote l'expansion radiale de la nuée et les ondes au sol */
  bass: number;
  /** Niveau des médiums (0..1) — pilote la vitesse de vol et la cohésion */
  mids: number;
  /** Niveau des aigus (0..1) — pilote la fréquence de battement d'ailes et l'éclat */
  highs: number;
  /** Énergie globale lissée (0..1) */
  energy: number;
  /** Impulsion transitoire sur un pic de basse (0..1), décroit rapidement */
  beatPulse: number;
  /** Vrai si l'AnalyserNode reçoit un signal audio actif */
  isLive: boolean;
}

/**
 * Lecteur audio sans allocation dans la boucle `useFrame` :
 * lit l'AnalyserNode partagé par AudioPlayer (basses/médiums/aigus + détection de pic)
 * et bascule en douceur vers une respiration autonome si la musique est en pause.
 */
export class AudioBandTracker {
  private bins: Uint8Array<ArrayBuffer> | null = null;
  private prevBass = 0;
  private beat = 0;

  readonly state: AudioSample = {
    bass: 0,
    mids: 0,
    highs: 0,
    energy: 0,
    beatPulse: 0,
    isLive: false,
  };

  update(analyser: AnalyserNode | null, elapsed: number, delta: number, reducedMotion: boolean): AudioSample {
    let rawBass = 0;
    let rawMids = 0;
    let rawHighs = 0;
    let signalSum = 0;

    if (analyser) {
      const count = analyser.frequencyBinCount;
      if (!this.bins || this.bins.length !== count) {
        this.bins = new Uint8Array(new ArrayBuffer(count));
      }
      analyser.getByteFrequencyData(this.bins);

      const bassEnd = Math.max(4, Math.floor(count * 0.12));
      const midEnd = Math.max(bassEnd + 4, Math.floor(count * 0.42));
      const highEnd = Math.max(midEnd + 4, Math.floor(count * 0.78));

      for (let i = 0; i < bassEnd; i += 1) rawBass += this.bins[i];
      for (let i = bassEnd; i < midEnd; i += 1) rawMids += this.bins[i];
      for (let i = midEnd; i < highEnd; i += 1) rawHighs += this.bins[i];

      signalSum = rawBass + rawMids + rawHighs;
      rawBass /= bassEnd * 255;
      rawMids /= (midEnd - bassEnd) * 255;
      rawHighs /= (highEnd - midEnd) * 255;
    }

    const live = signalSum > 12;
    this.state.isLive = live;

    // Mode autonome poétique quand aucune musique n'est lancée
    if (!live) {
      if (reducedMotion) {
        rawBass = 0.08;
        rawMids = 0.12;
        rawHighs = 0.08;
      } else {
        rawBass = 0.16 + 0.14 * Math.max(0, Math.sin(elapsed * 0.9));
        rawMids = 0.22 + 0.14 * Math.sin(elapsed * 0.55 + 1.1);
        rawHighs = 0.14 + 0.12 * Math.sin(elapsed * 1.45 + 2.3);
      }
    }

    // Lissage exponentiel indépendant du framerate
    const smooth = 1 - Math.exp(-delta * (live ? 12 : 4));
    this.state.bass = THREE.MathUtils.lerp(this.state.bass, rawBass, smooth);
    this.state.mids = THREE.MathUtils.lerp(this.state.mids, rawMids, smooth);
    this.state.highs = THREE.MathUtils.lerp(this.state.highs, rawHighs, smooth);
    this.state.energy = this.state.bass * 0.48 + this.state.mids * 0.34 + this.state.highs * 0.18;

    // Détection simple de transitoire sur les graves (front montant)
    const bassJump = rawBass - this.prevBass;
    this.prevBass = THREE.MathUtils.lerp(this.prevBass, rawBass, 1 - Math.exp(-delta * 6));
    if (live && bassJump > 0.11 && rawBass > 0.38) {
      this.beat = Math.min(1, this.beat + bassJump * 2.4);
    }
    this.beat = Math.max(0, this.beat - delta * 2.8);
    this.state.beatPulse = this.beat;

    return this.state;
  }
}
