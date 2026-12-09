import * as THREE from 'three';
import { CORE_RADIUS } from './karmaConfig';

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Un geste terminé, prêt à devenir une onde : position monde + force. */
export type Pulse = { position: THREE.Vector3; strength: number };

/**
 * Traduit la souris / le doigt en forces lisibles par les shaders.
 *
 * - Survol lent : les particules sont doucement ATTIRÉES vers le pointeur.
 * - Mouvement rapide : elles sont REPOUSSÉES (le geste « souffle » sur la matière).
 * - Appui maintenu : l'univers se RASSEMBLE autour du point (on charge de l'énergie).
 * - Relâchement sans glisser (clic / tap) : une perturbation, d'autant plus forte que l'appui a duré.
 *
 * Le pointeur est un point 2D (écran) : on le projette en 3D en lançant un rayon depuis la caméra.
 * S'il touche la sphère, on prend ce point de sa surface ; sinon, un plan qui passe par le centre,
 * face à la caméra. Les deux se rejoignent au bord de la sphère, donc il n'y a pas de saut.
 */
export class InteractionEngine {
  /** Sorties, lues par KarmaEngine puis copiées dans les uniforms */
  readonly world = new THREE.Vector3(0, 0, 50);
  /** Pointeur projeté sur le plan qui passe par le cœur, face à la caméra : suit fidèlement la souris
   *  sur tout l'écran (sert à étirer les filaments) */
  readonly flat = new THREE.Vector3(0, 0, 50);
  attract = 0;
  repel = 0;
  /** Vrai quand le pointeur est sur un nom : un clic sert à le lire, il ne laisse pas de trace */
  blockClicks = false;
  gather = 0;
  /** Vitesse lissée du pointeur (unités écran normalisées / s) */
  speed = 0;
  /** Horodatage (s, horloge de la page) du dernier geste : l'univers reprend son autonomie après un temps calme */
  lastGesture = -Infinity;
  /** Position du pointeur à l'écran (-1..1), utilisée aussi pour la parallaxe de la caméra */
  readonly ndc = new THREE.Vector2();

  private inside = false;
  private pressed = false;
  private pressAt = 0;
  private downX = 0;
  private downY = 0;
  private moved = 0;
  private presence = 0;
  private readonly prevNdc = new THREE.Vector2();
  private readonly pending: { ndc: THREE.Vector2; strength: number }[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly sphere = new THREE.Sphere(new THREE.Vector3(), CORE_RADIUS * 1.08);
  private readonly plane = new THREE.Plane();
  private readonly target = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();

  attach(el: HTMLElement) {
    const toNdc = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    };
    const now = () => performance.now() / 1000;

    const onMove = (e: PointerEvent) => {
      toNdc(e);
      this.inside = true;
      if (this.pressed) this.moved = Math.max(this.moved, Math.hypot(e.clientX - this.downX, e.clientY - this.downY));
      this.lastGesture = now();
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      toNdc(e);
      // Pas de saut de vitesse au premier contact d'un doigt
      if (!this.inside) this.prevNdc.copy(this.ndc);
      this.inside = true;
      this.pressed = true;
      this.pressAt = now();
      this.downX = e.clientX;
      this.downY = e.clientY;
      this.moved = 0;
      this.lastGesture = this.pressAt;
    };
    const onUp = (e: PointerEvent) => {
      if (!this.pressed) return;
      this.pressed = false;
      const hold = now() - this.pressAt;
      // Un glisser est un geste de « pinceau » (il laisse des traces), pas une perturbation
      if (this.moved < 14 && !this.blockClicks) this.pending.push({ ndc: this.ndc.clone(), strength: 0.55 + Math.min(hold, 1.6) * 0.34 });
      if (e.pointerType !== 'mouse') this.inside = false;
      this.lastGesture = now();
    };
    const onLeave = () => {
      this.inside = false;
      this.pressed = false;
    };

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onLeave);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onLeave);
      el.removeEventListener('pointerleave', onLeave);
    };
  }

  /** Le clic vient d'ouvrir une étoile : il ne laisse pas de trace dans le mycélium */
  cancelPending() {
    this.pending.length = 0;
  }

  /** Perturbation déclenchée sans pointeur (clavier) */
  pulseAt(ndc: THREE.Vector2, strength: number) {
    this.pending.push({ ndc: ndc.clone(), strength });
    this.lastGesture = performance.now() / 1000;
  }

  get isActive() {
    return this.presence > 0.02;
  }

  /** Point 3D sous une position écran */
  private project(ndc: THREE.Vector2, camera: THREE.Camera, out: THREE.Vector3) {
    this.raycaster.setFromCamera(ndc, camera);
    const ray = this.raycaster.ray;
    if (ray.intersectSphere(this.sphere, out)) return out;
    camera.getWorldDirection(this.camDir);
    this.plane.setFromNormalAndCoplanarPoint(this.camDir, this.sphere.center);
    return ray.intersectPlane(this.plane, out) ?? out.set(0, 0, 50);
  }

  /** Une fois par image : met à jour les forces et renvoie les perturbations à créer. */
  update(delta: number, camera: THREE.Camera): Pulse[] {
    const dt = Math.max(delta, 1e-4);
    const k = (rate: number) => 1 - Math.exp(-dt * rate);

    const instant = this.ndc.distanceTo(this.prevNdc) / dt;
    this.prevNdc.copy(this.ndc);
    this.speed += (Math.min(instant, 8) - this.speed) * k(7);

    const wasPresent = this.presence > 0.02;
    this.presence += ((this.inside ? 1 : 0) - this.presence) * k(this.inside ? 6 : 2.5);

    this.project(this.ndc, camera, this.target);
    this.raycaster.setFromCamera(this.ndc, camera);
    camera.getWorldDirection(this.camDir);
    this.plane.setFromNormalAndCoplanarPoint(this.camDir, this.sphere.center);
    if (!this.raycaster.ray.intersectPlane(this.plane, this.flat)) this.flat.set(0, 0, 50);
    // Le point suit le pointeur avec un léger retard (mouvement organique) ; il apparaît sans glisser
    if (!wasPresent) this.world.copy(this.target);
    else this.world.lerp(this.target, k(10));

    const fast = smoothstep(0.35, 2.4, this.speed);
    this.attract = this.presence * (1 - fast);
    this.repel = this.presence * fast;
    // Seul un appui immobile rassemble la matière (un glisser reste un geste de pinceau)
    const hold = this.pressed && this.moved < 14 ? Math.min((performance.now() / 1000 - this.pressAt) / 1.4, 1) : 0;
    this.gather += (hold - this.gather) * k(this.pressed ? 3 : 6);

    return this.pending.splice(0).map((p) => ({
      position: this.project(p.ndc, camera, new THREE.Vector3()),
      strength: p.strength,
    }));
  }
}
