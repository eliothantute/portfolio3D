import * as THREE from 'three';
import { MAX_TRACES } from './karmaConfig';

type Trace = { position: THREE.Vector3; intensity: number; /** secondes pour perdre ~63 % */ life: number };

/**
 * Mémoire de l'univers : chaque geste laisse une trace qui s'efface lentement.
 *
 * Une trace est un point de l'espace avec une intensité. Les shaders lisent toutes les traces et
 * éclairent (en or) les particules qui passent à proximité : c'est un « champ d'influence ».
 * Comme la sphère tourne et que les traces restent fixes, les particules traversent ces zones
 * et s'y rallument, comme un souvenir qui revient.
 *
 * On garde un tableau de taille fixe (MAX_TRACES) : une nouvelle trace remplace la plus faible.
 * Le tableau `uniform` est partagé avec les shaders : on le met à jour une fois par image.
 */
export class ParticleMemory {
  private traces: Trace[] = [];
  /** Lu par les shaders : xyz = position, w = intensité */
  readonly uniform: THREE.Vector4[] = Array.from({ length: MAX_TRACES }, () => new THREE.Vector4(0, 0, 0, 0));

  add(position: THREE.Vector3, intensity: number, life: number) {
    const trace = { position: position.clone(), intensity, life };
    if (this.traces.length < MAX_TRACES) {
      this.traces.push(trace);
      return;
    }
    let weakest = 0;
    for (let i = 1; i < this.traces.length; i++) {
      if (this.traces[i].intensity < this.traces[weakest].intensity) weakest = i;
    }
    this.traces[weakest] = trace;
  }

  /** Somme des intensités : sert à savoir si l'univers « se souvient » encore de quelque chose. */
  get residue() {
    let sum = 0;
    for (const t of this.traces) sum += t.intensity;
    return sum;
  }

  update(delta: number) {
    // Décroissance exponentielle : rapide au début, puis une lueur qui s'attarde
    this.traces = this.traces.filter((t) => {
      t.intensity *= Math.exp(-delta / t.life);
      return t.intensity > 0.01;
    });
    for (let i = 0; i < MAX_TRACES; i++) {
      const t = this.traces[i];
      if (t) this.uniform[i].set(t.position.x, t.position.y, t.position.z, t.intensity);
      else this.uniform[i].w = 0;
    }
  }
}
