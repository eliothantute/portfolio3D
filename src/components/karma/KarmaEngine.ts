import * as THREE from 'three';
import { InteractionEngine } from './InteractionEngine';
import { ParticleMemory } from './ParticleMemory';
import { CORE_RADIUS, MAX_FLARES, MAX_PULSES, MAX_RIPPLES, colorUniforms } from './karmaConfig';
import type { AudioLevels } from './KarmaAudio';

/** Les quatre états du handover. Ils se succèdent d'eux-mêmes ; aucun n'est une « fin ». */
export type KarmaState = 'equilibrium' | 'disturbance' | 'propagation' | 'return';

/** Vitesse de l'onde dans les shaders (unités monde / seconde) : à garder identique à RIPPLE_SPEED en GLSL. */
export const RIPPLE_SPEED = 1.25;
/** Durée de vie d'une onde (s) : au-delà, elle est trop faible pour être vue */
const RIPPLE_LIFE = 14;

type Ripple = { origin: THREE.Vector3; start: number; amp: number; deposited: boolean };

const randomUnit = (out: THREE.Vector3) => {
  const z = Math.random() * 2 - 1;
  const a = Math.random() * Math.PI * 2;
  const r = Math.sqrt(1 - z * z);
  return out.set(r * Math.cos(a), r * Math.sin(a), z);
};

/**
 * Horloge et état du monde.
 *
 * Toute l'animation des particules est calculée par la carte graphique (shaders). Le rôle du moteur est
 * seulement de tenir à jour quelques dizaines de valeurs partagées (`uniforms`) : temps, respiration,
 * pointeur, ondes en cours, traces. Les mêmes objets `uniforms` sont donnés à tous les matériaux :
 * une seule écriture par image suffit pour toute la scène.
 */
export class KarmaEngine {
  readonly interaction = new InteractionEngine();
  readonly memory = new ParticleMemory();
  time = 0;
  state: KarmaState = 'equilibrium';
  /** 0 = calme, ~1 = très perturbé : module la lumière globale */
  energy = 0;

  private readonly ripples: Ripple[] = Array.from({ length: MAX_RIPPLES }, () => ({
    origin: new THREE.Vector3(),
    start: -1e4,
    amp: 0,
    deposited: true,
  }));
  private nextRipple = 0;
  private nextAutonomous = 7;
  private brushTimer = 0;
  private nextPulse = 0;
  private nextFlareAt = 4;
  private nextHoverFlare = 0;
  private dragActive = false;
  private dragStill = 0;
  /** Secondes pendant lesquelles un clic récent a la priorité sur l'étirement au survol */
  private traceCalm = 0;
  private readonly dragVel = new THREE.Vector3();
  private readonly dragTarget = new THREE.Vector3();
  private readonly dwell = new THREE.Vector3();
  private readonly lastHover = new THREE.Vector3();
  private nextHeartbeat = 2.5;
  /** Nombre de traces dans le mycélium : le cœur s'efface à mesure */
  networkTraces = 0;
  /** Rayon du mycélium, lissé (la caméra recule quand il grandit) */
  networkRadius = CORE_RADIUS;
  targetRadius = CORE_RADIUS;
  /** Appelé pour chaque geste qui doit laisser une trace (clic / tap / clavier) */
  onGesture: ((position: THREE.Vector3, strength: number) => void) | null = null;
  /** Faux pendant le voyage d'arrivée : un clic accélère le voyage au lieu de laisser une trace */
  acceptGestures = false;
  private readonly tmp = new THREE.Vector3();
  private readonly tmp2 = new THREE.Vector3();

  readonly uniforms = {
    uTime: { value: 0 },
    uBreath: { value: 1 },
    uEnergy: { value: 0 },
    /** 1 = mouvement normal ; plus faible si l'utilisateur préfère réduire les animations */
    uMotion: { value: 1 },
    /** 1 = cœur bien visible ; il s'efface à mesure que le mycélium grandit */
    uCoreFade: { value: 1 },
    /** 0 pendant la citation d'ouverture (seuls quelques astres brillent), 1 ensuite : l'univers apparaît */
    uReveal: { value: 1 },
    /** Musique : x = basses, y = médiums, z = aigus, w = niveau global (0..1, lissés) */
    uAudio: { value: new THREE.Vector4() },
    /** Instants de départ des impulsions qui parcourent le mycélium depuis le cœur */
    uPulses: { value: new Array<number>(MAX_PULSES).fill(-1e4) },
    /** Éruptions : xyz = foyer, w = instant de départ ; uFlareAmp = violence ; uFlareDur = durée (s) */
    uFlares: { value: Array.from({ length: MAX_FLARES }, () => new THREE.Vector4(0, 0, 0, -1e4)) },
    uFlareAmp: { value: new Array<number>(MAX_FLARES).fill(0) },
    uFlareDur: { value: new Array<number>(MAX_FLARES).fill(1) },
    /** Direction dans laquelle chaque éruption projette les filaments */
    uFlareDir: { value: Array.from({ length: MAX_FLARES }, () => new THREE.Vector3(0, 1, 0)) },
    /** Cheveux tirés : point où la souris a « attrapé » les filaments, et étirement actuel */
    uDragAnchor: { value: new THREE.Vector3(0, 0, 1e4) },
    uDrag: { value: new THREE.Vector3() },
    /** Part des fils attrapés (0..1) : quelques-uns au passage, de plus en plus si l'on s'attarde */
    uGrab: { value: 0.12 },
    uPointer: { value: this.interaction.world },
    uAttract: { value: 0 },
    uRepel: { value: 0 },
    uGather: { value: 0 },
    /** xyz = origine de l'onde, w = instant de départ */
    uRipples: { value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, 0, -1e4)) },
    uRippleAmp: { value: new Array<number>(MAX_RIPPLES).fill(0) },
    uTraces: { value: this.memory.uniform },
    /** Axe de la vague d'énergie lente qui parcourt la sphère au repos */
    uWaveAxis: { value: new THREE.Vector3(0, 1, 0) },
    uPixelRatio: { value: 1 },
    /** Distance de la caméra : la taille apparente des particules reste la même sur tous les écrans */
    uCamDist: { value: 12 },
    ...colorUniforms(),
  };

  constructor(readonly reducedMotion: boolean) {
    this.uniforms.uMotion.value = reducedMotion ? 0.4 : 1;
  }

  /** Une perturbation : une onde part de `origin` et une trace durable y reste. */
  addRipple(origin: THREE.Vector3, amp: number) {
    const r = this.ripples[this.nextRipple];
    this.nextRipple = (this.nextRipple + 1) % MAX_RIPPLES;
    r.origin.copy(origin);
    r.start = this.time;
    r.amp = amp;
    r.deposited = false;
    this.memory.add(origin, 0.85 * Math.min(amp, 1.1), 20);
  }

  private audioBass = 0;
  private lastAudioPulse = 0;

  /**
   * Musique, une fois par image (avant update) : les niveaux vont aux shaders ; sur un temps fort,
   * une impulsion de lumière parcourt le mycélium (au plus une toutes les 1,6 s : subtil, pas stroboscopique).
   */
  setAudio(levels: AudioLevels, beat: boolean) {
    this.uniforms.uAudio.value.set(levels.bass, levels.mid, levels.high, levels.level);
    this.audioBass = levels.bass;
    if (beat && this.time - this.lastAudioPulse > 1.6) {
      this.lastAudioPulse = this.time;
      this.pulse();
    }
  }

  /** Une impulsion part du cœur et parcourt tout le réseau */
  /**
   * Déclenche une éruption dans une région du mycélium (au hasard si aucun foyer n'est donné).
   * `dir` : direction de projection (par défaut vers l'extérieur, inclinée au hasard).
   */
  flare(at?: THREE.Vector3, violence?: number, dir?: THREE.Vector3) {
    // On prend l'emplacement le plus avancé dans son éruption (ou libre) : pas de filament qui « saute »
    const u = this.uniforms;
    let i = 0;
    let best = -Infinity;
    for (let k = 0; k < u.uFlares.value.length; k++) {
      const progress = (this.time - u.uFlares.value[k].w) / u.uFlareDur.value[k];
      if (progress > best) {
        best = progress;
        i = k;
      }
    }
    const p = at?.clone() ?? new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.8, Math.random() - 0.5).normalize();
    if (!at) p.multiplyScalar(CORE_RADIUS * 1.4 + Math.random() * Math.max(1, this.networkRadius * 0.85 - CORE_RADIUS * 1.4));
    this.uniforms.uFlares.value[i].set(p.x, p.y, p.z, this.time);
    // Violence très inégale : la plupart modérées, quelques-unes spectaculaires
    this.uniforms.uFlareAmp.value[i] = violence ?? 0.5 + Math.pow(Math.random(), 2.5) * 1.8;
    // Les éruptions du survol sont plus brèves (elles s'enchaînent sous la souris)
    this.uniforms.uFlareDur.value[i] = dir ? 1.1 + Math.random() * 1.2 : 2.2 + Math.random() * 2.6;
    const d = this.uniforms.uFlareDir.value[i];
    if (dir) d.copy(dir);
    else d.copy(p).normalize().add(this.tmp2.randomDirection().multiplyScalar(0.6));
    if (d.lengthSq() < 1e-6) d.set(0, 1, 0);
    d.normalize();
  }

  pulse() {
    this.uniforms.uPulses.value[this.nextPulse] = this.time;
    this.nextPulse = (this.nextPulse + 1) % MAX_PULSES;
  }

  /**
   * L'onde a parcouru la sphère : elle dépose de petites traces là où elle est passée (état « retour »).
   * On les place sur la surface, à la distance parcourue par l'onde depuis son origine.
   */
  private deposit(r: Ripple, age: number) {
    const n = this.tmp.copy(r.origin).normalize();
    const angle = Math.min((age * RIPPLE_SPEED) / CORE_RADIUS, Math.PI * 0.9);
    for (let i = 0; i < 3; i++) {
      const t = randomUnit(this.tmp2);
      t.addScaledVector(n, -t.dot(n)).normalize();
      const p = new THREE.Vector3()
        .copy(n)
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(t, Math.sin(angle))
        .multiplyScalar(CORE_RADIUS * 1.02);
      this.memory.add(p, 0.32 * r.amp, 12 + Math.random() * 8);
    }
  }

  update(rawDelta: number, camera: THREE.Camera) {
    // Onglet en arrière-plan puis revenu : on ne rattrape pas des secondes d'un coup
    const delta = Math.min(rawDelta, 1 / 20);
    const motion = this.uniforms.uMotion.value;
    this.time += delta * motion;
    const u = this.uniforms;
    const io = this.interaction;
    const now = performance.now() / 1000;

    for (const gesture of io.update(delta, camera)) {
      if (!this.acceptGestures) continue;
      this.addRipple(gesture.position, gesture.strength);
      // La trace avant tout : le clic lâche les fils tenus et suspend un moment l'étirement
      this.dragActive = false;
      this.traceCalm = 3;
      this.onGesture?.(gesture.position, gesture.strength);
      this.pulse();
    }

    // Au survol, la souris attrape les ramifications qu'elle touche et les étire loin dans le sens du
    // geste, comme des cheveux qu'on tire. Quand elle s'arrête ou s'en va, elles reviennent comme un
    // élastique (ressort amorti : elles dépassent un peu, oscillent, puis se calment).
    {
      const drag = u.uDrag.value;
      const anchor = u.uDragAnchor.value;
      this.traceCalm = Math.max(0, this.traceCalm - delta);
      const hovering = this.acceptGestures && io.isActive && !io.blockClicks && this.traceCalm === 0 && io.flat.length() < this.networkRadius + 3;
      const grab = u.uGrab;
      if (hovering && io.speed > 0.02) {
        this.dragStill = 0;
        // On n'attrape de nouveaux filaments que lorsque les précédents sont presque revenus
        if (!this.dragActive && drag.length() < 0.35) {
          anchor.copy(io.flat);
          this.dwell.copy(io.flat);
          this.dragActive = true;
          // Au passage : seulement quelques fils
          grab.value = 0.12;
        }
      } else this.dragStill += delta;
      if (!hovering || this.dragStill > 2.5) this.dragActive = false;

      if (this.dragActive) {
        // Plus la souris s'attarde dans la même zone, plus elle attire de fils
        this.dwell.lerp(io.flat, 1 - Math.exp(-delta * 1.2));
        if (io.flat.distanceTo(this.dwell) < 0.9) grab.value = Math.min(1, grab.value + delta * 0.28);
        // Le geste est amplifié : un petit mouvement de souris tire les filaments très loin
        // Ne pousse pas, ne tire pas : un geste lent tire les fils avec lui, un geste vif les lâche
        // (et les repousse, voir hoverField) ; immobile, tout revient à l'équilibre
        const slow = 1 - THREE.MathUtils.smoothstep(io.speed, 1.0, 2.4);
        this.dragTarget.copy(io.flat).sub(anchor).multiplyScalar(9 * slow);
        const MAX_STRETCH = 40;
        if (this.dragTarget.length() > MAX_STRETCH) this.dragTarget.setLength(MAX_STRETCH);
      } else this.dragTarget.set(0, 0, 0);
      // Ressort vif quand on tire, rebond élastique quand on lâche
      const stiffness = this.dragActive ? 40 : 18;
      const damping = this.dragActive ? 9 : 3.5;
      this.dragVel.addScaledVector(this.tmp.copy(this.dragTarget).sub(drag), stiffness * delta);
      this.dragVel.multiplyScalar(Math.exp(-damping * delta));
      drag.addScaledVector(this.dragVel, delta);
    }

    // Au survol, la souris fait jaillir des éruptions là où elle passe : chacune d'une violence et
    // d'une direction différentes (en partie le sens du geste, en partie le hasard)
    if (this.acceptGestures && io.isActive && !io.blockClicks && this.traceCalm === 0 && this.time > this.nextHoverFlare && io.speed > 0.06) {
      const p = io.world;
      if (p.length() < this.networkRadius + 2) {
        const motion = this.tmp.copy(p).sub(this.lastHover);
        this.lastHover.copy(p);
        if (motion.lengthSq() > 0.002) {
          const dir = this.tmp2
            .randomDirection()
            .addScaledVector(motion.normalize(), 0.5 + Math.random() * 0.8)
            .addScaledVector(p.clone().normalize(), Math.random() * 0.7)
            .normalize();
          const violence = (0.35 + Math.pow(Math.random(), 1.8) * 1.4) * (0.8 + Math.min(io.speed, 3) * 0.2);
          this.flare(p, violence, dir.clone());
          this.nextHoverFlare = this.time + 0.5 + Math.random() * 0.9;
        }
      }
    }

    // Éruptions : de temps en temps, au hasard, une région du réseau s'emballe comme une éruption solaire
    if (this.time > this.nextFlareAt) {
      this.flare();
      // Parfois deux éruptions rapprochées, parfois un long calme
      this.nextFlareAt = this.time + (Math.random() < 0.25 ? 0.6 + Math.random() * 1.2 : 3 + Math.random() * 7);
    }

    // Battement de cœur : une impulsion lumineuse parcourt le mycélium à intervalles irréguliers
    if (this.time > this.nextHeartbeat) {
      this.pulse();
      this.nextHeartbeat = this.time + 6 + Math.random() * 5;
    }

    // Le cœur reste au centre de tout, mais disparaît peu à peu sous le réseau qu'il a fait naître
    const fade = 1 - 0.93 * Math.min(1, Math.max(0, (this.networkTraces - 2) / 45));
    this.uniforms.uCoreFade.value += (fade - this.uniforms.uCoreFade.value) * (1 - Math.exp(-delta * 0.6));
    this.networkRadius += (this.targetRadius - this.networkRadius) * (1 - Math.exp(-delta * 0.25));

    // Pinceau : un pointeur qui bouge laisse derrière lui une traînée de traces légères
    this.brushTimer -= delta;
    if (io.isActive && io.speed > 0.45 && this.brushTimer <= 0) {
      this.brushTimer = 0.09;
      this.memory.add(io.world, 0.16 + Math.min(io.speed / 3, 1) * 0.22, 5);
    }

    // Autonomie : sans geste depuis un moment, l'univers se perturbe lui-même, doucement
    if (this.time > this.nextAutonomous) {
      if (now - io.lastGesture > 6) {
        this.addRipple(randomUnit(this.tmp).multiplyScalar(CORE_RADIUS * 1.03), 0.3 + Math.random() * 0.15);
      }
      this.nextAutonomous = this.time + 8 + Math.random() * 9;
    }

    // Ondes en cours
    let wave = 0;
    let fresh = false;
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const r = this.ripples[i];
      const age = this.time - r.start;
      if (r.amp > 0 && age > RIPPLE_LIFE) r.amp = 0;
      if (r.amp > 0) {
        wave += Math.exp(-age * 0.35) * r.amp;
        if (age < 0.7) fresh = true;
        if (!r.deposited && age > 2.2) {
          r.deposited = true;
          this.deposit(r, age);
        }
      }
      u.uRipples.value[i].set(r.origin.x, r.origin.y, r.origin.z, r.start);
      u.uRippleAmp.value[i] = r.amp;
    }

    this.memory.update(delta * motion);

    // Respiration : deux sinusoïdes de périodes différentes, pour qu'elle ne soit jamais tout à fait régulière
    const t = this.time;
    u.uTime.value = t;
    // (+ un léger gonflement sur les basses de la musique)
    u.uBreath.value = 1 + 0.045 * Math.sin(t * 0.42) + 0.02 * Math.sin(t * 0.17 + 1.3) + this.audioBass * 0.025;
    u.uWaveAxis.value.set(Math.sin(t * 0.031), Math.cos(t * 0.023), Math.sin(t * 0.017 + 2)).normalize();
    u.uAttract.value = io.attract;
    u.uRepel.value = io.repel;
    u.uGather.value = io.gather;

    const target = Math.min(1, wave + io.gather * 0.6 + io.repel * 0.25);
    this.energy += (target - this.energy) * (1 - Math.exp(-delta * 3));
    u.uEnergy.value = this.energy;

    // États du handover, déduits de ce qui se passe réellement
    if (fresh || io.gather > 0.15 || io.repel > 0.4) this.state = 'disturbance';
    else if (wave > 0.22) this.state = 'propagation';
    else if (wave > 0.03 || this.memory.residue > 0.6) this.state = 'return';
    else this.state = 'equilibrium';
  }
}
