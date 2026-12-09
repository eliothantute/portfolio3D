import { curl3 } from './noise';
import { CORE_RADIUS, GrowthChunk, MAX_NETWORK_RADIUS, NODE_KIND, OWNER, Pace, TraceInput } from './constants';

/**
 * Croissance du mycélium.
 *
 * Chaque trace (un geste) envoie quelques « hyphes » (les filaments d'un champignon) depuis le point du
 * réseau le plus proche vers l'endroit touché. À chaque pas, un hyphe :
 *  - garde son élan, erre dans un champ de bruit (aspect organique), est tiré vers sa cible,
 *    et tourne un peu autour de l'axe du cœur (spirale) ;
 *  - peut se ramifier (un nouvel hyphe part de côté) ;
 *  - peut fusionner avec un filament voisin (anastomose, comme un vrai mycélium) : c'est ce qui
 *    transforme des branches isolées en RÉSEAU ;
 *  - quand il CROISE un filament né d'un autre geste (souvent d'un autre visiteur), le croisement
 *    s'illumine et donne naissance, tout seul, à de nouvelles ramifications : l'œuvre se génère
 *    d'elle-même à partir de ce que les visiteurs ont fait ensemble.
 *
 * Tout dépend d'un générateur pseudo-aléatoire initialisé par l'identifiant de la trace : avec la même
 * liste de traces, tous les visiteurs obtiennent exactement le même univers.
 *
 * Chaque trace tire aussi une « mutation » (vitesse, ramification, errance, spirale…). Plus l'univers a
 * reçu de traces, plus ces mutations peuvent être extrêmes : il se transforme à mesure qu'on le touche.
 */

const mulberry32 = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const hashString = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const CELL = 0.3;
/** Croisements qui peuvent donner naissance à des ramifications, au plus, pour une trace */
const MAX_CROSSINGS = 5;
/** Pas minimum entre deux croisements féconds d'un même hyphe */
const CROSS_COOLDOWN = 14;
/** Segments au plus pour une seule trace */
const MAX_PER_TRACE = 1400;
const cellOf = (v: number) => Math.floor(v / CELL);
const keyOf = (cx: number, cy: number, cz: number) => ((cx + 512) * 1024 + (cy + 512)) * 1024 + (cz + 512);

type Tip = {
  x: number; y: number; z: number;
  dx: number; dy: number; dz: number;
  energy: number; energy0: number; root: number; gen: number;
  /** Cible propre à l'hyphe (d'abord le point touché, puis un « pied » sur le cœur s'il forme une boucle) */
  gx: number; gy: number; gz: number;
  returning: boolean;
  /** Pas restants avant de pouvoir de nouveau être fécondé par un croisement */
  cooldown: number;
  /** Axe et vitesse d'enroulement : l'hyphe tourne autour de cet axe à chaque pas (hélice) */
  ax: number; ay: number; az: number; coil: number;
};

/** Rotation d'un vecteur autour d'un axe unitaire (formule de Rodrigues) */
const rotate = (v: number[], ax: number, ay: number, az: number, angle: number) => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const [x, y, z] = v;
  const dot = ax * x + ay * y + az * z;
  v[0] = x * c + (ay * z - az * y) * s + ax * dot * (1 - c);
  v[1] = y * c + (az * x - ax * z) * s + ay * dot * (1 - c);
  v[2] = z * c + (ax * y - ay * x) * s + az * dot * (1 - c);
  return v;
};

const randomAxis = (rng: () => number) => {
  const z = rng() * 2 - 1;
  const a = rng() * Math.PI * 2;
  const r = Math.sqrt(1 - z * z);
  return [r * Math.cos(a), r * Math.sin(a), z];
};

class ChunkBuilder {
  from: number[] = [];
  to: number[] = [];
  birth: number[] = [];
  root: number[] = [];
  width: number[] = [];
  owner: number[] = [];
  sp: number[] = [];
  spBirth: number[] = [];
  spSize: number[] = [];
  spOwner: number[] = [];
  spSerial: number[] = [];
  spRoot: number[] = [];
  spKind: number[] = [];
  constructor(readonly serialStart: number) {}

  build(radius: number): GrowthChunk {
    return {
      serialStart: this.serialStart,
      count: this.birth.length,
      from: new Float32Array(this.from),
      to: new Float32Array(this.to),
      birth: new Float32Array(this.birth),
      root: new Float32Array(this.root),
      width: new Float32Array(this.width),
      owner: new Float32Array(this.owner),
      spores: {
        count: this.spBirth.length,
        position: new Float32Array(this.sp),
        birth: new Float32Array(this.spBirth),
        size: new Float32Array(this.spSize),
        owner: new Float32Array(this.spOwner),
        serial: new Float32Array(this.spSerial),
        root: new Float32Array(this.spRoot),
        kind: new Float32Array(this.spKind),
      },
      radius,
    };
  }
}

export class Mycelium {
  private serial = 0;
  private readonly slotKey: Float64Array;
  private readonly nx: Float32Array;
  private readonly ny: Float32Array;
  private readonly nz: Float32Array;
  private readonly nroot: Float32Array;
  /** Lignée (geste d'origine) de chaque nœud : un croisement ne compte qu'entre lignées différentes */
  private readonly nline: Float64Array;
  private lineage = 0;
  private readonly grid = new Map<number, number[]>();
  private traceCount = 0;
  radius = CORE_RADIUS;
  private readonly c = [0, 0, 0];

  constructor(private readonly capacity: number) {
    this.slotKey = new Float64Array(capacity).fill(-1);
    this.nx = new Float32Array(capacity);
    this.ny = new Float32Array(capacity);
    this.nz = new Float32Array(capacity);
    this.nroot = new Float32Array(capacity);
    this.nline = new Float64Array(capacity);
  }

  /** Nœud du réseau le plus proche d'un point (recherche par anneaux de cases de grille). */
  private nearest(px: number, py: number, pz: number, maxDist: number, skip?: (slot: number) => boolean) {
    const cx = cellOf(px);
    const cy = cellOf(py);
    const cz = cellOf(pz);
    const rings = Math.ceil(maxDist / CELL);
    let best = -1;
    let bestD = maxDist;
    for (let r = 0; r <= rings; r++) {
      for (let dx = -r; dx <= r; dx++)
        for (let dy = -r; dy <= r; dy++)
          for (let dz = -r; dz <= r; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) !== r) continue;
            const list = this.grid.get(keyOf(cx + dx, cy + dy, cz + dz));
            if (!list) continue;
            for (const s of list) {
              if (skip?.(s)) continue;
              const d = Math.hypot(this.nx[s] - px, this.ny[s] - py, this.nz[s] - pz);
              if (d < bestD) {
                bestD = d;
                best = s;
              }
            }
          }
      // Plus rien de plus proche possible au-delà de cet anneau
      if (best >= 0 && bestD <= r * CELL) break;
    }
    return best;
  }

  /** Ajoute un segment ; son extrémité devient un nœud du réseau (sauf croissance autonome). */
  private emit(out: ChunkBuilder, ax: number, ay: number, az: number, bx: number, by: number, bz: number, birth: number, root: number, width: number, owner: number, hashed: boolean) {
    const slot = this.serial % this.capacity;
    // Le plus ancien segment est remplacé : on oublie aussi son nœud (cycle de la matière)
    const old = this.slotKey[slot];
    if (old >= 0) {
      const list = this.grid.get(old);
      if (list) {
        const i = list.indexOf(slot);
        if (i >= 0) list.splice(i, 1);
        if (!list.length) this.grid.delete(old);
      }
      this.slotKey[slot] = -1;
    }
    if (hashed) {
      const k = keyOf(cellOf(bx), cellOf(by), cellOf(bz));
      this.slotKey[slot] = k;
      const list = this.grid.get(k);
      if (list) list.push(slot);
      else this.grid.set(k, [slot]);
    }
    this.nx[slot] = bx;
    this.ny[slot] = by;
    this.nz[slot] = bz;
    this.nroot[slot] = root;
    this.nline[slot] = this.lineage;
    this.serial++;

    out.from.push(ax, ay, az);
    out.to.push(bx, by, bz);
    out.birth.push(birth);
    out.root.push(root);
    out.width.push(width);
    out.owner.push(owner);
    this.radius = Math.max(this.radius, Math.hypot(bx, by, bz));
  }

  private spore(out: ChunkBuilder, x: number, y: number, z: number, birth: number, size: number, owner: number, root: number, kind: number) {
    out.sp.push(x, y, z);
    out.spBirth.push(birth);
    out.spSize.push(size);
    out.spOwner.push(owner);
    out.spSerial.push(this.serial - 1);
    out.spRoot.push(root);
    out.spKind.push(kind);
  }

  /** Facteur d'extension : 1 au début, jusqu'à 2,4 quand l'univers a reçu des centaines de traces */
  private reach() {
    return Math.min(2.4, 1 + Math.sqrt(this.traceCount) * 0.075);
  }

  private growOne(out: ChunkBuilder, trace: TraceInput, pace: Pace, auto: boolean, budget = MAX_PER_TRACE) {
    // Plus l'univers a reçu de traces, plus il s'étend : les gestes portent de plus en plus loin
    const expand = auto ? 1 : this.reach();
    const maxRadius = MAX_NETWORK_RADIUS * this.reach();
    const lineage = hashString(trace.id);
    this.lineage = lineage;
    const rng = mulberry32(lineage);
    let crossings = auto ? MAX_CROSSINGS - 1 : 0;
    const wild = auto ? 0.2 : Math.min(1, this.traceCount / 150);
    if (!auto) this.traceCount++;

    // Mutation tirée au hasard pour cette trace
    let stepLen = 0.05 + rng() * 0.03;
    const branchProb = 0.025 + rng() * (0.05 + wild * 0.07);
    // Champ d'errance à basse fréquence : de longues courbes plutôt que des zigzags
    const wander = 0.5 + rng() * (0.6 + wild * 0.9);
    const freq = 0.3 + rng() * 0.6;
    // Enroulement (hélice) et part de boucles qui retombent vers le cœur, comme des arcs de plasma
    const coil = (0.04 + rng() * 0.1) * (1 + wild * 0.8);
    const loopProb = 0.35 + rng() * 0.5;
    const pull = 0.12 + rng() * 0.35;
    const spiral = (rng() * 2 - 1) * (0.2 + wild * 0.8);
    const fuseProb = 0.4 + rng() * 0.5;
    const offset = rng() * 100;
    const strength = Math.max(0.2, Math.min(trace.strength, 2));
    const tipCount = auto ? 1 : 2 + Math.floor(strength * 2.5 + rng() * 2);
    // Quand beaucoup de traces se partagent la mémoire, chacune devient une touffe plus petite
    const scale = Math.max(0.2, Math.sqrt(budget / MAX_PER_TRACE));
    // Moins de mémoire par trace : des segments plus longs, pour que chaque trace porte toujours aussi loin
    if (!auto) stepLen *= Math.min(3, 1 / scale);
    const energy = (auto ? 25 + rng() * 30 : 60 + strength * 110 + wild * 60) * (auto ? 1 : scale);
    const maxSegments = auto ? 90 : budget;
    const owner = trace.owner;
    const hashed = !auto;

    // Point de départ : le nœud le plus proche de la cible, ou la surface du cœur dans sa direction
    const tx = trace.x * expand;
    const ty = trace.y * expand;
    const tz = trace.z * expand;
    const tl = Math.hypot(tx, ty, tz) || 1;
    let sx = (tx / tl) * CORE_RADIUS * 1.02;
    let sy = (ty / tl) * CORE_RADIUS * 1.02;
    let sz = (tz / tl) * CORE_RADIUS * 1.02;
    let sroot = 0;
    const coreD = Math.hypot(tx - sx, ty - sy, tz - sz);
    const near = this.nearest(tx, ty, tz, Math.min(coreD, 4));
    if (near >= 0) {
      sx = this.nx[near];
      sy = this.ny[near];
      sz = this.nz[near];
      sroot = this.nroot[near];
    }

    const tips: Tip[] = [];
    for (let i = 0; i < tipCount; i++) {
      let dx = tx - sx + (rng() - 0.5) * 1.2;
      let dy = ty - sy + (rng() - 0.5) * 1.2;
      let dz = tz - sz + (rng() - 0.5) * 1.2;
      const l = Math.hypot(dx, dy, dz) || 1;
      dx /= l;
      dy /= l;
      dz /= l;
      const e = energy * (0.7 + rng() * 0.5);
      const [ax, ay, az] = randomAxis(rng);
      tips.push({
        x: sx, y: sy, z: sz, dx, dy, dz, energy: e, energy0: e, root: sroot, gen: 0,
        // Chaque hyphe vise un point légèrement différent : le faisceau s'ouvre en gerbe
        gx: tx + (rng() - 0.5) * 0.9, gy: ty + (rng() - 0.5) * 0.9, gz: tz + (rng() - 0.5) * 0.9,
        returning: false,
        cooldown: 0,
        ax, ay, az, coil: coil * (rng() < 0.5 ? -1 : 1),
      });
    }

    const c = this.c;
    let segments = 0;
    let gen = 0;
    let active = tips;
    while (active.length && segments < maxSegments) {
      const next: Tip[] = [];
      for (const tip of active) {
        const pl = Math.hypot(tip.x, tip.y, tip.z) || 1;
        const rx = tip.x / pl;
        const ry = tip.y / pl;
        const rz = tip.z / pl;
        curl3(tip.x * freq + offset, tip.y * freq, tip.z * freq, c);
        let ttx = tip.gx - tip.x;
        let tty = tip.gy - tip.y;
        let ttz = tip.gz - tip.z;
        let td = Math.hypot(ttx, tty, ttz) || 1;
        // Cible atteinte : soit l'hyphe forme une boucle et retombe vers un « pied » sur le cœur
        // (comme une protubérance solaire), soit il continue vers l'extérieur
        if (!tip.returning && td < 0.4 && rng() < loopProb) {
          tip.returning = true;
          const [ux, uy, uz] = randomAxis(rng);
          const foot = rotate([sx, sy, sz], ux, uy, uz, 0.5 + rng() * 0.8);
          const fl = Math.hypot(foot[0], foot[1], foot[2]) || 1;
          tip.gx = (foot[0] / fl) * CORE_RADIUS * 1.04;
          tip.gy = (foot[1] / fl) * CORE_RADIUS * 1.04;
          tip.gz = (foot[2] / fl) * CORE_RADIUS * 1.04;
          ttx = tip.gx - tip.x;
          tty = tip.gy - tip.y;
          ttz = tip.gz - tip.z;
          td = Math.hypot(ttx, tty, ttz) || 1;
        }
        const p = tip.returning ? pull * 1.4 + 0.08 : td > 0.3 ? pull : pull * 0.15;
        ttx /= td;
        tty /= td;
        ttz /= td;
        // Spirale : rotation autour de l'axe cœur → hyphe
        const sxv = ry * tip.dz - rz * tip.dy;
        const syv = rz * tip.dx - rx * tip.dz;
        const szv = rx * tip.dy - ry * tip.dx;
        // Plus d'élan (0.82) : les virages sont progressifs, les courbes amples
        let dx = tip.dx * 0.82 + c[0] * wander * 0.3 + ttx * p + sxv * spiral * 0.3;
        let dy = tip.dy * 0.82 + c[1] * wander * 0.3 + tty * p + syv * spiral * 0.3;
        let dz = tip.dz * 0.82 + c[2] * wander * 0.3 + ttz * p + szv * spiral * 0.3;
        if (pl < CORE_RADIUS * 1.05 && !tip.returning) {
          dx += rx * 0.8;
          dy += ry * 0.8;
          dz += rz * 0.8;
        }
        if (pl > maxRadius) {
          dx -= rx * 0.6;
          dy -= ry * 0.6;
          dz -= rz * 0.6;
        }
        const dl = Math.hypot(dx, dy, dz) || 1;
        // Enroulement : la direction tourne un peu autour de l'axe propre de l'hyphe (hélice)
        const v = rotate([dx / dl, dy / dl, dz / dl], tip.ax, tip.ay, tip.az, tip.coil);
        dx = v[0];
        dy = v[1];
        dz = v[2];

        const nx = tip.x + dx * stepLen;
        const ny = tip.y + dy * stepLen;
        const nz = tip.z + dz * stepLen;
        const root = tip.root + stepLen;
        const birth = pace.start + gen * pace.step;
        const width = tip.energy / tip.energy0;
        this.emit(out, tip.x, tip.y, tip.z, nx, ny, nz, birth, root, width, owner, hashed);
        segments++;

        // Anastomose : fusion avec un filament voisin qui n'est pas sa propre lignée
        if (tip.gen > 8 && rng() < fuseProb * 0.25) {
          const other = this.nearest(nx, ny, nz, stepLen * 1.6, (s) => Math.abs(this.nroot[s] - root) < stepLen * 8);
          if (other >= 0) {
            this.emit(out, nx, ny, nz, this.nx[other], this.ny[other], this.nz[other], birth + pace.step, root, width, owner, false);
            this.spore(out, this.nx[other], this.ny[other], this.nz[other], birth + pace.step, 0.6, owner, root, NODE_KIND.fusion);
            segments++;
            continue;
          }
        }

        // Croisement avec un filament né d'un autre geste : il s'illumine et fait naître de nouvelles ramifications
        if (tip.cooldown > 0) tip.cooldown--;
        else if (crossings < MAX_CROSSINGS && tip.gen > 6 && segments % 2 === 0) {
          const other = this.nearest(nx, ny, nz, stepLen * 2.2, (s) => this.nline[s] === lineage || this.nline[s] === 0);
          if (other >= 0) {
            crossings++;
            tip.cooldown = CROSS_COOLDOWN;
            this.spore(out, nx, ny, nz, birth, 1.5, owner, root, NODE_KIND.fusion);
            const ox = this.nx[other];
            const oy = this.ny[other];
            const oz = this.nz[other];
            const ol = Math.hypot(ox, oy, oz) || 1;
            const children = 1 + (rng() < 0.55 ? 1 : 0);
            for (let k = 0; k < children; k++) {
              // Direction : de biais par rapport aux deux filaments, plutôt vers l'extérieur
              const [qx, qy, qz] = randomAxis(rng);
              let bx = (ox / ol) * 0.9 + qx * 0.9 + (dy * qz - dz * qy) * 0.6;
              let by = (oy / ol) * 0.9 + qy * 0.9 + (dz * qx - dx * qz) * 0.6;
              let bz = (oz / ol) * 0.9 + qz * 0.9 + (dx * qy - dy * qx) * 0.6;
              const bl = Math.hypot(bx, by, bz) || 1;
              bx /= bl;
              by /= bl;
              bz /= bl;
              const reach = Math.min(maxRadius, ol + 1.2 + rng() * 2.2);
              const e = tip.energy0 * (0.28 + rng() * 0.25);
              const [cax, cay, caz] = randomAxis(rng);
              next.push({
                x: nx, y: ny, z: nz, dx: bx, dy: by, dz: bz, energy: e, energy0: e, root, gen: 0,
                gx: (ox / ol) * reach + bx * 1.5, gy: (oy / ol) * reach + by * 1.5, gz: (oz / ol) * reach + bz * 1.5,
                returning: false,
                cooldown: CROSS_COOLDOWN * 2,
                ax: cax, ay: cay, az: caz, coil: (rng() < 0.5 ? -1 : 1) * Math.abs(tip.coil) * (0.8 + rng() * 0.6),
              });
            }
          }
        }

        tip.x = nx;
        tip.y = ny;
        tip.z = nz;
        tip.dx = dx;
        tip.dy = dy;
        tip.dz = dz;
        tip.root = root;
        tip.gen++;
        tip.energy -= 1;
        if (tip.returning && Math.hypot(nx, ny, nz) < CORE_RADIUS * 1.12) {
          // La boucle retombe sur le cœur : un nœud relié (il clignote)
          this.spore(out, nx, ny, nz, birth, 0.7, owner, root, NODE_KIND.fusion);
          if (tip.energy < tip.energy0 * 0.3) continue;
          // Il reste de l'énergie : l'hyphe rebondit en un nouvel arc, plus loin (protubérances en chaîne)
          tip.returning = false;
          const [ox, oy, oz] = randomAxis(rng);
          const out2 = rotate([tx, ty, tz], ox, oy, oz, 0.4 + rng() * 0.9);
          const grow = 1.1 + rng() * 0.6;
          tip.gx = out2[0] * grow;
          tip.gy = out2[1] * grow;
          tip.gz = out2[2] * grow;
        }
        if (tip.energy <= 0) {
          // Fin de l'hyphe : une spore lumineuse
          this.spore(out, nx, ny, nz, birth, 1 + rng() * 0.8, owner, root, NODE_KIND.tip);
          continue;
        }
        next.push(tip);

        if (rng() < branchProb && tip.energy > 8) {
          let bx = dx + (rng() - 0.5) * 1.8;
          let by = dy + (rng() - 0.5) * 1.8;
          let bz = dz + (rng() - 0.5) * 1.8;
          const bl = Math.hypot(bx, by, bz) || 1;
          bx /= bl;
          by /= bl;
          bz /= bl;
          const e = tip.energy * (0.45 + rng() * 0.35);
          const [cax, cay, caz] = randomAxis(rng);
          next.push({
            x: nx, y: ny, z: nz, dx: bx, dy: by, dz: bz, energy: e, energy0: tip.energy0, root, gen: tip.gen,
            gx: tip.gx + (rng() - 0.5) * 1.2, gy: tip.gy + (rng() - 0.5) * 1.2, gz: tip.gz + (rng() - 0.5) * 1.2,
            returning: tip.returning,
            cooldown: tip.cooldown,
            ax: cax, ay: cay, az: caz, coil: -tip.coil * (0.6 + rng() * 0.8),
          });
          this.spore(out, nx, ny, nz, birth, 0.45, owner, root, NODE_KIND.branch);
        }
      }
      active = next;
      gen++;
    }
    return gen;
  }

  /**
   * Fait pousser une liste de traces. `span` > 0 : rejoue l'histoire (au chargement), les traces
   * démarrent les unes après les autres sur `span` secondes.
   */
  grow(traces: TraceInput[], pace: Pace, span = 0): GrowthChunk {
    const out = new ChunkBuilder(this.serial);
    // Rejeu d'une histoire : la mémoire (capacity) est partagée entre toutes les traces
    // Rejeu : 60 % de la mémoire pour toute l'histoire, le reste pour ce qui poussera pendant la visite
    const budget = span > 0 ? Math.max(40, Math.min(MAX_PER_TRACE, Math.floor((this.capacity * 0.6) / Math.max(1, traces.length)))) : MAX_PER_TRACE;
    traces.forEach((trace, i) => {
      const start = pace.start + (span > 0 ? (i / Math.max(1, traces.length)) * span : 0);
      this.growOne(out, trace, { start, step: pace.step }, false, budget);
    });
    return out.build(this.radius);
  }

  /** Croissance autonome : un petit hyphe part d'un nœud existant vers l'extérieur. */
  auto(counter: number, pace: Pace): GrowthChunk {
    const out = new ChunkBuilder(this.serial);
    const rng = mulberry32(counter * 7919 + 13);
    let x = 0;
    let y = 0;
    let z = 0;
    const filled = Math.min(this.serial, this.capacity);
    for (let tries = 0; tries < 12 && filled > 0; tries++) {
      const s = Math.floor(rng() * filled);
      if (this.slotKey[s] >= 0) {
        x = this.nx[s];
        y = this.ny[s];
        z = this.nz[s];
        break;
      }
    }
    if (x === 0 && y === 0 && z === 0) {
      x = rng() - 0.5;
      y = rng() - 0.5;
      z = rng() - 0.5;
    }
    const l = Math.hypot(x, y, z) || 1;
    const reach = Math.max(l, CORE_RADIUS) + 0.6 + rng() * 1.2;
    const trace: TraceInput = {
      id: `auto-${counter}`,
      x: (x / l) * reach + (rng() - 0.5) * 0.8,
      y: (y / l) * reach + (rng() - 0.5) * 0.8,
      z: (z / l) * reach + (rng() - 0.5) * 0.8,
      strength: 0.3,
      owner: OWNER.auto,
    };
    this.growOne(out, trace, pace, true);
    return out.build(this.radius);
  }
}
