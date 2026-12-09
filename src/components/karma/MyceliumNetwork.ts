import * as THREE from 'three';
import type { GrowthChunk, TraceInput, WorkerRequest, WorkerResponse } from './growth/constants';
import { CORE_RADIUS } from './growth/constants';

/** Durée de « déroulement » d'un segment (s) */
const GROW_DUR = 0.35;
const NEVER = 1e9;

/**
 * Le mycélium côté page : il envoie les traces au Web Worker, reçoit des segments et les écrit dans
 * des tampons de taille fixe envoyés une fois à la carte graphique.
 *
 * Tampon circulaire : quand il est plein, le segment n° N remplace le n° N − capacité. Les shaders
 * effacent les plus anciens juste avant (lifeOf) : le réseau se renouvelle sans fin, sans jamais
 * dépasser la mémoire prévue.
 */
export class MyceliumNetwork {
  readonly lines = new THREE.BufferGeometry();
  readonly spores = new THREE.BufferGeometry();
  readonly uniforms = {
    uHead: { value: 0 },
    uCapacity: { value: 1 },
    uGrowDur: { value: GROW_DUR },
  };
  /** Rayon actuel du réseau (la caméra s'en sert pour reculer) */
  radius = CORE_RADIUS;
  /** Traces (gestes) reçues : le cœur s'efface à mesure */
  traces = 0;

  private readonly worker: Worker;
  private readonly sporeCapacity: number;
  private sporeHead = 0;
  private autoCounter = 0;
  /** Horloge de la simulation au moment où une demande part (la croissance démarre à la réception) */
  private readonly clock: () => number;

  constructor(private readonly capacity: number, clock: () => number) {
    this.clock = clock;
    this.uniforms.uCapacity.value = capacity;
    this.sporeCapacity = Math.floor(capacity / 2);

    const v = capacity * 2;
    const attr = (size: number, fill = 0) => {
      const a = new THREE.BufferAttribute(new Float32Array(v * size).fill(fill), size);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    this.lines.setAttribute('position', attr(3));
    this.lines.setAttribute('aFrom', attr(3));
    this.lines.setAttribute('aBirth', attr(1, NEVER));
    this.lines.setAttribute('aRoot', attr(1));
    this.lines.setAttribute('aWidth', attr(1));
    this.lines.setAttribute('aOwner', attr(1));
    this.lines.setAttribute('aSerial', attr(1));
    this.lines.setDrawRange(0, 0);
    this.lines.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);

    const s = this.sporeCapacity;
    const sattr = (size: number, fill = 0) => {
      const a = new THREE.BufferAttribute(new Float32Array(s * size).fill(fill), size);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    this.spores.setAttribute('position', sattr(3));
    this.spores.setAttribute('aBirth', sattr(1, NEVER));
    this.spores.setAttribute('aSize', sattr(1));
    this.spores.setAttribute('aOwner', sattr(1));
    this.spores.setAttribute('aSerial', sattr(1));
    this.spores.setAttribute('aRoot', sattr(1));
    this.spores.setAttribute('aKind', sattr(1));
    this.spores.setDrawRange(0, 0);
    this.spores.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);

    this.worker = new Worker(new URL('./growth/growth.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<WorkerResponse>) => this.write(e.data.chunk);
    this.post({ type: 'init', capacity });
  }

  private post(msg: WorkerRequest) {
    this.worker.postMessage(msg);
  }

  /**
   * Fait pousser des traces. `replay` > 0 : rejoue toute une histoire en `replay` secondes (arrivée sur
   * la page) ; sinon croissance « en direct », assez lente pour qu'on la voie se faire.
   */
  grow(traces: TraceInput[], replay = 0) {
    if (!traces.length) return;
    this.traces += traces.length;
    const step = replay > 0 ? Math.min(0.03, replay / 600) : 0.08;
    this.post({ type: 'grow', traces, pace: { start: 0, step }, span: replay });
  }

  /** Croissance autonome (l'univers continue d'évoluer seul) : lente, discrète, bleu profond */
  /** Part de la mémoire déjà utilisée (au-delà de 1, les plus anciens segments seraient remplacés) */
  get fill() {
    return this.uniforms.uHead.value / this.capacity;
  }

  auto() {
    this.post({ type: 'auto', counter: this.autoCounter++, pace: { start: 0, step: 0.12 } });
  }

  private write(chunk: GrowthChunk) {
    const now = this.clock();
    const cap = this.capacity;
    const a = this.lines.attributes;
    const pos = a.position.array as Float32Array;
    const from = a.aFrom.array as Float32Array;
    const birth = a.aBirth.array as Float32Array;
    const root = a.aRoot.array as Float32Array;
    const width = a.aWidth.array as Float32Array;
    const owner = a.aOwner.array as Float32Array;
    const serial = a.aSerial.array as Float32Array;

    for (let k = 0; k < chunk.count; k++) {
      const n = chunk.serialStart + k;
      const v0 = (n % cap) * 2;
      // Distance au cœur à CHAQUE extrémité (le départ est plus proche du cœur que l'arrivée) :
      // deux segments qui se touchent ondulent exactement de la même façon, sans cassure
      const segLen = Math.hypot(
        chunk.to[k * 3] - chunk.from[k * 3],
        chunk.to[k * 3 + 1] - chunk.from[k * 3 + 1],
        chunk.to[k * 3 + 2] - chunk.from[k * 3 + 2],
      );
      for (let v = v0; v < v0 + 2; v++) {
        const src = v === v0 ? chunk.from : chunk.to;
        pos[v * 3] = src[k * 3];
        pos[v * 3 + 1] = src[k * 3 + 1];
        pos[v * 3 + 2] = src[k * 3 + 2];
        from[v * 3] = chunk.from[k * 3];
        from[v * 3 + 1] = chunk.from[k * 3 + 1];
        from[v * 3 + 2] = chunk.from[k * 3 + 2];
        birth[v] = now + chunk.birth[k];
        root[v] = v === v0 ? Math.max(0, chunk.root[k] - segLen) : chunk.root[k];
        width[v] = chunk.width[k];
        owner[v] = chunk.owner[k];
        serial[v] = n;
      }
    }
    const end = chunk.serialStart + chunk.count;
    this.markRange(this.lines, chunk.serialStart % cap, chunk.count, cap, 2);
    this.lines.setDrawRange(0, Math.min(end, cap) * 2);
    this.uniforms.uHead.value = end;

    const s = chunk.spores;
    const sa = this.spores.attributes;
    const sCap = this.sporeCapacity;
    const startSpore = this.sporeHead;
    for (let k = 0; k < s.count; k++) {
      const i = this.sporeHead % sCap;
      (sa.position.array as Float32Array).set(s.position.subarray(k * 3, k * 3 + 3), i * 3);
      (sa.aBirth.array as Float32Array)[i] = now + s.birth[k];
      (sa.aSize.array as Float32Array)[i] = s.size[k];
      (sa.aOwner.array as Float32Array)[i] = s.owner[k];
      (sa.aSerial.array as Float32Array)[i] = s.serial[k];
      (sa.aRoot.array as Float32Array)[i] = s.root[k];
      (sa.aKind.array as Float32Array)[i] = s.kind[k];
      this.sporeHead++;
    }
    this.markRange(this.spores, startSpore % sCap, s.count, sCap, 1);
    this.spores.setDrawRange(0, Math.min(this.sporeHead, sCap));

    this.radius = chunk.radius;
  }

  /** N'envoie à la carte graphique que la partie modifiée des tampons (tout, si on a fait le tour). */
  private markRange(geometry: THREE.BufferGeometry, startSlot: number, count: number, cap: number, verticesPerItem: number) {
    if (!count) return;
    const wraps = startSlot + count > cap;
    for (const attribute of Object.values(geometry.attributes) as THREE.BufferAttribute[]) {
      attribute.clearUpdateRanges();
      if (!wraps) attribute.addUpdateRange(startSlot * verticesPerItem * attribute.itemSize, count * verticesPerItem * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  dispose() {
    this.worker.terminate();
    this.lines.dispose();
    this.spores.dispose();
  }
}
